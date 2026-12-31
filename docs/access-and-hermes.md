# Acesso privado, marketplaces e Hermes Agent

## Estado da implementação — 20/12/2026

- Frontend, API Express e esquema Prisma estão no repositório e a imagem full-stack foi compilada no GitHub Actions.
- A rota `/setup` cria um único proprietário; `/login` autentica; sessão é guardada no PostgreSQL e o cookie é HttpOnly, Secure e SameSite=Strict.
- A API inclui oportunidades, propostas, notificações, alteração de senha e MCP Streamable HTTP com Bearer token.
- **Hermes foi instalado na VPS Hostinger** como projeto Docker separado `hermes-agent`, imagem oficial `nousresearch/hermes-agent:stable`, volume persistente `hermes-agent-data`, conectado à rede `traefik-proxy`, sem portas publicadas.
- O gateway Hermes iniciou sob supervisão s6. Ainda não foi autenticado com um provedor de modelo nem conectado ao MCP do Kadu Freelancer OS.
- **O novo stack web (API + PostgreSQL + autenticação) ainda não foi aplicado à VPS.** O container do frontend que já estava publicado continua sendo a versão anterior. Não considerar o domínio privado até concluir a implantação com os segredos em hPanel.


## Firewall da VPS

O firewall Hostinger `Kadu Freelancer - Minimal Inbound` está vinculado à VPS e sincronizado. Regras de entrada:
- TCP 22 — SSH.
- TCP 80 — HTTP, necessário ao redirecionamento/validação ACME do Traefik.
- TCP 443 — HTTPS.
- Nenhuma porta do Hermes ou PostgreSQL é publicada.

O SSH permanece acessível de qualquer origem (source `any`) para não bloquear o acesso administrativo. Para endurecer depois, cadastrar uma chave pública SSH pessoal e restringir 22 ao IP/CIDR de administração. A lista de chaves SSH do servidor estava vazia quando o firewall foi aplicado; autenticação por chave ainda não foi provisionada.

## Acesso de usuário único

O backend implementa:
1. Um único usuário proprietário, sem cadastro público.
2. Senha Argon2id, mínimo de 14 caracteres.
3. Sessão persistida no PostgreSQL e cookie `HttpOnly`, `Secure`, `SameSite=Strict`.
4. Rate limit no login e no provisionamento.
5. Endpoint de setup de uso único, protegido por `OWNER_SETUP_TOKEN`.
6. Encerramento de todas as sessões após troca de senha.
7. Nenhum e-mail ou senha padrão.

O backend protege as rotas REST; o frontend redireciona para login quando a sessão não existe. O cadastro inicial é feito por `/setup`, após preencher `OWNER_SETUP_TOKEN` no ambiente do container.

**Pendências de hardening:** MFA TOTP, trilha de auditoria de eventos de login, recuperação de senha e segunda camada de acesso (por exemplo, Cloudflare Access). O sistema não deve ser declarado totalmente endurecido antes dessas medidas.

## Segredos do deploy

Definir no ambiente do projeto `kadu-freelancer-os` da VPS, nunca no GitHub:
- `DB_PASSWORD` — senha forte do PostgreSQL.
- `OWNER_SETUP_TOKEN` — código aleatório para criar o primeiro usuário.
- `MCP_API_TOKEN` — token Bearer dedicado à comunicação Hermes ↔ API.
- `MCP_API_TOKEN_SCOPES` — permissões desse token, separadas por vírgula. Padrão: `read`.
- `MCP_OPERATOR_TOKEN` e `MCP_OPERATOR_TOKEN_SCOPES` — segundo token, opcional, com permissões próprias. O token do Hermes deve continuar somente leitura até autorização do proprietário.

| Escopo | Ferramentas |
|---|---|
| `read` | `list_opportunities`, `list_opportunities_for_proposal`, `get_opportunity` |
| `analyze` | `analyze_opportunity_fit` (grava a pontuação) |
| `proposal:draft` | `create_proposal_draft` |
| `pipeline:write` | `update_pipeline_status` |
| `notify` | `notify_workspace` |

O servidor não registra ferramentas fora do escopo do token. Um escopo desconhecido ou dois tokens iguais impedem a API de iniciar. Os escopos só valem em imagem que contenha este código; a imagem `56644eb` os ignora.

A configuração Compose do repositório usa esses valores para gerar `DATABASE_URL`. O banco está numa rede interna sem porta publicada. O volume `kadu-postgres-data` persiste os dados.

Gerar valores no próprio terminal da VPS com:
```bash
openssl rand -hex 32
openssl rand -base64 36 | tr -d '\n'
openssl rand -hex 32
```
Usar um resultado diferente para cada variável. Guardar o valor de `OWNER_SETUP_TOKEN` até concluir a criação do proprietário e depois apagá-lo da variável de ambiente, sem deixar o código exposto.

## Primeiro acesso

1. Implantar a Compose full-stack com `DB_PASSWORD`, `OWNER_SETUP_TOKEN` e `MCP_API_TOKEN` configurados.
2. Aguardar `db` ficar healthy; o serviço `app` roda `prisma migrate deploy` na inicialização.
3. Abrir `https://freelancer.kadudev.com/setup`.
4. Inserir o código de setup, seu e-mail e uma senha forte (14+ caracteres).
5. Depois do cadastro, `/setup` passa a recusar novas contas mesmo que o token continue definido. Guarde o token em local seguro ou substitua-o por outro segredo aleatório após o provisionamento.
6. Usar `/login`.

## Hermes Agent — instalação e ativação

Instância atual na VPS:
- Docker project: `hermes-agent`
- Container: `hermes-agent-hermes-1`
- Image: `nousresearch/hermes-agent:stable`
- Volume: `hermes-agent-data:/opt/data`
- Network: `traefik-proxy`
- Public ports: nenhum

A instalação do gateway está concluída. Para autenticar o modelo, conectar o MCP e completar a configuração, entrar na VPS por SSH e executar:

```bash
docker exec -it hermes-agent-hermes-1 hermes setup
```

Para autenticar o modelo:
- **Google AI Ultra**: opção de login Google no fluxo do Hermes, quando sua assinatura for elegível.
- **Gemini API**: criar uma chave no Google AI Studio e gravar `GOOGLE_API_KEY` ou `GEMINI_API_KEY` em `/opt/data/.env`.
- Depois, executar `docker exec -it hermes-agent-hermes-1 hermes model` e selecionar o provedor/modelo Google.

Para uso frequente da API, a documentação oficial recomenda projeto com billing habilitado: sessões de agente fazem múltiplas chamadas ao modelo. As condições de dados diferem entre AI Ultra e Gemini API. Consulte o guia: https://github.com/NousResearch/hermes-agent/blob/main/website/docs/guides/google-gemini.md. Não colocar chaves no GitHub.

### MCP do Kadu Freelancer OS

Depois de implantar a API full-stack, colocar `MCP_API_TOKEN` em `/opt/data/.env` do Hermes e adicionar ao `/opt/data/config.yaml`:

```yaml
mcp_servers:
  kadu_freelancer:
    url: "http://app:3000/mcp"
    headers:
      Authorization: "Bearer ${MCP_API_TOKEN}"
    timeout: 180
    connect_timeout: 30
```

A URL interna `http://app:3000/mcp` depende do serviço `app` e do Hermes estarem ligados à mesma rede Docker `traefik-proxy`. Após alterar a configuração:
```bash
docker exec -it hermes-agent-hermes-1 hermes config show
docker exec -it hermes-agent-hermes-1 hermes chat
```
A conexão está validada quando o Hermes descobre apenas as ferramentas do escopo do seu token e executa uma chamada de leitura.

Ferramentas MCP planejadas/implementadas na API:
- `list_opportunities`: leitura.
- `list_opportunities_for_proposal`: lista oportunidades abertas sem proposta ativa, sem consultar marketplaces externos.
- `get_opportunity`: leitura.
- `analyze_opportunity_fit`: calcula e persiste pontuação determinística de aderência, com habilidades correspondentes e lacunas.
- `create_proposal_draft`: cria rascunho de origem HERMES em `Pendente de revisão`, evitando duplicar propostas ativas; nunca aprova nem envia ao marketplace.
- `update_pipeline_status`: altera status interno.
- `notify_workspace`: cria notificação interna.

Hermes não terá acesso direto ao PostgreSQL nem a tokens OAuth de marketplaces. Ele pode criar rascunhos, mas não possui ferramenta de aprovação ou registro de envio. A aprovação é uma rota REST exclusiva da sessão do proprietário; registrar o envio exige confirmação humana explícita. Não coletar, importar ou armazenar cookies de sessão de marketplaces.

Documentação oficial:
- Hermes Docker: https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/docker.md
- Hermes MCP: https://github.com/NousResearch/hermes-agent/blob/main/skills/autonomous-ai-agents/hermes-agent/references/native-mcp.md
- Gemini no Hermes: https://github.com/NousResearch/hermes-agent/blob/main/website/docs/guides/google-gemini.md

## Central de Propostas e revisão humana

Fluxo: `Oportunidade → Match Engine → rascunho Hermes → Pendente de revisão → Aprovada → Enviada manualmente`.

- O proprietário edita o texto e pode aprovar/rejeitar.
- Qualquer edição de conteúdo, título ou orçamento depois da aprovação invalida a aprovação e exige nova revisão.
- O botão de registro de envio só aparece depois da aprovação e apenas grava a confirmação de que o proprietário enviou pela plataforma.
- Nenhuma requisição de envio é feita para Workana, 99Freelas, Upwork ou Fiverr.
- Consulte [docs/proposal-approval-workflow.md](proposal-approval-workflow.md) para estados, endpoints, dados de auditoria e política de acesso.

## Marketplaces

- Workana e 99Freelas: captura manual/importação até haver um método oficial autorizado.
- Upwork: solicitar credenciais no Developer Space; integrar OAuth 2.0 apenas com escopos aprovados.
- Fiverr: solicitar acesso à API; integrar OAuth 2.0 + PKCE de acordo com o acesso aprovado.

Não armazenar senhas de marketplace. Não implementar scraping ou automação que contorne autenticação, paywall, CAPTCHA ou restrições dos termos de uso. Não automatizar o envio de proposta, mensagens ou aceite de contrato.

## Análise de projetos do GitHub de Felipe Aguiar

Relatório completo: [github-project-review.md](./github-project-review.md).

Resumo:
- Freela Radar: reaproveitar o conceito do match score por skills ponderadas e o fluxo PRD → arquitetura/ADR → pitch. O projeto é Electron/desktop, local-first, SQLite/Drizzle e Playwright; não migrar o aplicativo inteiro para a aplicação web. A licença do projeto é MIT, mas cada dependência mantém sua própria licença.
- My Agent Studio: aproveitar a modelagem visual de agentes, permissões por ferramenta (Pergunta antes / Usa sozinho / Só leitura), separação Soul/Knowledge/Memory e workflows com etapas e aprovações. Não copiar código: o repositório não expõe uma licença de software clara na página.
- Prompt Vault: é um scaffold genérico gerado pelo Lovable, com placeholder de projeto; não agrega valor funcional no estado analisado.
- My English Companion: app de desktop offline de estudo de inglês; é outro produto, não um módulo do Freelancer OS.

## Próximas fases do produto

1. Concluir deploy seguro do backend + PostgreSQL + autenticação.
2. Provisionar a conta proprietária e apagar o token de setup.
3. Configurar um provedor de modelo no Hermes e validar MCP.
4. Criar perfis de agentes específicos do fluxo comercial (Analista de Oportunidade, Arquiteto de Solução, Redator de Proposta).
5. Evoluir o Match Engine inicial (skills Node.js, TypeScript, React, PostgreSQL, APIs REST e LLM) com perfil editável, habilidades obrigatórias/preferenciais, anos de experiência, orçamento e senioridade.
6. Expandir o teste do Match Engine para cenários de qualidade, falsos positivos e versão do perfil.
7. Adicionar workflow PRD → arquitetura → pitch com aprovação humana entre etapas e registro de artefatos.
8. Evoluir adaptadores oficiais de marketplaces somente após aprovação; não habilitar scraping.

## Referências de API

- Upwork Developer Space: https://www.upwork.com/developer
- Upwork API OAuth 2.0: https://support.upwork.com/hc/en-us/articles/115015933448-API-authentication-and-security
- Fiverr Public API: https://www.fiverr.com/docs
- Fiverr API access: https://www.fiverr.com/docs/get-access
