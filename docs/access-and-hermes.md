# Acesso privado, marketplaces e Hermes Agent

## Situação atual

A rota `/login` é somente uma prévia visual do formulário. O formulário não autentica ninguém, não envia credenciais e não protege as demais rotas. O Workspace continua público enquanto a camada de autenticação real não for ativada. Não inserir senhas reais na prévia.

## Acesso de usuário único

A aplicação deve ter um único usuário proprietário, sem cadastro público.

Proposta para produção:

1. Backend NestJS com um usuário proprietário provisionado por variável/secret ou comando administrativo.
2. Senha armazenada apenas como hash Argon2id; nunca em texto simples.
3. Sessão no servidor com cookie `HttpOnly`, `Secure`, `SameSite=Lax`, expiração e revogação.
4. Rate limit e atraso progressivo para tentativas; registro de auditoria de login.
5. MFA TOTP com códigos de recuperação como segunda etapa.
6. Sem rotas públicas de registro, sem senha default e sem credencial embutida no frontend.
7. Opcionalmente, Cloudflare Access com allowlist de um único e-mail como segunda camada de perímetro.

A autenticação precisa proteger todas as rotas da API e o conteúdo do Workspace, não apenas esconder componentes React. O backend deve validar a sessão em cada requisição. Nenhum token de marketplace ou segredo do Hermes pode ir ao bundle do navegador.

## Conectar os marketplaces

A tela Contas conectadas será a central de ligação. Cada integração será um adaptador independente no backend.

- Workana: usar captura manual/importação de arquivos até que haja um método oficial documentado e autorizado para o caso de uso. Não armazenar a senha da plataforma e não automatizar scraping.
- 99Freelas: mesma estratégia inicial de captura manual/importação. Não presumir a existência de API pública.
- Upwork: solicitar credenciais no Developer Space e, caso aprovado, implementar OAuth 2.0 com os menores escopos necessários. Client ID/secret e tokens ficam no backend.
- Fiverr: solicitar acesso à API pública. O acesso é aprovado pela Fiverr; após a aprovação, implementar OAuth 2.0 + PKCE conforme os escopos concedidos. Segredos e tokens ficam no backend.

Fluxo OAuth pretendido:

1. Clicar em Conectar no Workspace.
2. Backend cria state/PKCE e redireciona ao provedor.
3. O usuário autoriza no domínio oficial do marketplace.
4. Provedor retorna ao callback HTTPS do backend.
5. Backend valida state/PKCE, troca o código por tokens e armazena-os criptografados.
6. Workspace mostra conectado, escopos concedidos e data da última sincronização.
7. Desconectar revoga ou elimina tokens locais e interrompe sincronizações.

Não solicitar nem guardar senha do usuário de marketplace.

## Comunicação com Hermes Agent

O Hermes será um serviço separado no Docker, conectado somente à rede privada da aplicação. Não publicar a interface administrativa do Hermes na internet.

Arquitetura:

```text
Browser
  │ HTTPS + sessão do proprietário
  ▼
React Workspace
  │ REST / WebSocket
  ▼
NestJS API ───── PostgreSQL
  │
  ├── Redis / BullMQ (tarefas assíncronas)
  │
  ├── MCP privado: ferramentas do Kadu Workspace
  │
  ▼
Hermes Gateway / Agent
  │
  └── callback/webhook assinado (HMAC)
          ▼
       NestJS API
          ▼
       PostgreSQL + notificações no dashboard
```

O backend será o ponto de controle. Hermes não se conecta diretamente ao banco nem recebe as credenciais OAuth dos marketplaces. Ele acessa ferramentas MCP restritas publicadas pelo backend, por exemplo:

- `list_opportunities`: listar oportunidades autorizadas.
- `get_opportunity`: obter detalhes de uma oportunidade.
- `analyze_opportunity`: registrar análise e pontuação.
- `create_proposal_draft`: salvar um rascunho para revisão.
- `update_pipeline_status`: avançar o status comercial.
- `notify_workspace`: criar notificação interna.

Para iniciar uma análise, a API enfileira uma tarefa. O worker envia o contexto mínimo necessário ao Hermes. O agente usa as ferramentas MCP permitidas e devolve resultado pelo callback/webhook com autenticação HMAC. A API valida o evento, grava o resultado e atualiza o dashboard.

As permissões padrão do Hermes serão limitadas a leitura, análise e criação de rascunhos. Não terá permissão para enviar propostas, mensagens, aceitar contratos, alterar preços em marketplaces ou executar ações irreversíveis. O envio continuará manual após revisão explícita do proprietário.

Hermes também oferece configuração de servidores MCP, gateway, webhooks e canais; para exposição não local do dashboard, a instalação deve ter um provedor de autenticação configurado. A aplicação deve manter o gateway em rede privada e usar autenticação serviço-a-serviço.

## Fases de implementação

1. Aprovar telas de login, integrações e status do agente.
2. Implementar autenticação single-user e proteção de todas as rotas.
3. Criar backend, persistência e fila assíncrona.
4. Implementar adaptadores manuais/CSV e solicitar as aprovações de API.
5. Criar MCP privado do Workspace e conectar Hermes.
6. Testar callbacks, auditoria, limites de permissão e recuperação de tokens.
7. Só então habilitar sincronização real e uso de IA.

## Referências oficiais

- Upwork Developer Space: https://www.upwork.com/developer
- Upwork API OAuth 2.0: https://support.upwork.com/hc/en-us/articles/115015933448-API-authentication-and-security
- Fiverr Public API: https://www.fiverr.com/docs
- Fiverr API access: https://www.fiverr.com/docs/get-access
- Hermes Agent: https://github.com/NousResearch/hermes-agent
