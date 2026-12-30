# Kadu Freelancer OS

Workspace pessoal para prospecção, análise e gestão de oportunidades freelancer.

- Produção: https://freelancer.kadudev.com
- Repositório: https://github.com/KaduSR/kadu-freelancer-os
- Frontend: React + TypeScript + Vite
- API: Node.js + Express + Prisma
- Banco: PostgreSQL
- Proxy/TLS: Traefik + Let's Encrypt
- Agente: Hermes Agent oficial via MCP Streamable HTTP

## Kadu Radar — fundação

O Radar é um módulo de inteligência de prospecção integrado ao Kadu Freelancer OS. Reutiliza Opportunity, Proposal e Company; adiciona histórico de scoring/decisões, governança de fontes, projetos, faturas e pagamentos.

Documentação:
- [Arquitetura](docs/kadu-radar/architecture.md)
- [ADR de integração](docs/kadu-radar/adr-001-domain-and-integration.md)
- [Política de fontes](docs/kadu-radar/source-policy.md)
- [Contratos n8n](docs/kadu-radar/n8n-workflows.md)
- [Roadmap e aceite](docs/kadu-radar/roadmap-and-acceptance.md)
- [PRD 1.2 — dois trilhos e outreach F5](docs/kadu-radar/prd-1.2.md)
- [Política de outreach do Trilho B](docs/kadu-radar/outreach-policy.md)
- [Auditoria preliminar do CRM — F0](docs/kadu-radar/crm-audit.md)

A migration Prisma está preparada, mas ainda não foi aplicada em produção. Não ativar conectores externos sem autorização documentada e não habilitar workflows agendados antes da implementação/validação dos endpoints Radar v1.

## Estado do projeto

**Código full-stack e imagem Docker compilados.** O domínio ainda serve o container de frontend anterior, pois o stack PostgreSQL/API exige três segredos adicionados ao ambiente do projeto Hostinger antes do redeploy.

**Hermes foi instalado na VPS** em um projeto Docker independente:
- Container: `hermes-agent-hermes-1`
- Image: `nousresearch/hermes-agent:stable`
- Volume persistente: `hermes-agent-data`
- Rede: `traefik-proxy`
- Portas públicas: nenhuma.

O gateway inicia sob supervisão. A autenticação do provedor de IA e a conexão MCP ao Kadu OS ainda precisam ser configuradas após o deploy do backend.

## Funcionalidades implementadas no código

- Conta única do proprietário, criada pelo fluxo `/setup`.
- Login com senha Argon2id, mínimo de 14 caracteres e sessão persistida no PostgreSQL.
- Cookie de sessão HttpOnly, Secure e SameSite=Strict.
- Sem cadastro público ou senha padrão.
- Captura, consulta, atualização de status e remoção de oportunidades.
- Dados de oportunidades persistidos no PostgreSQL.
- Propostas e notificações por API.
- MCP Streamable HTTP protegido por token de serviço.
- Ferramentas Hermes: leitura de oportunidades, criação de rascunhos, atualização de pipeline e notificação interna.
- O Hermes não pode enviar propostas nem mensagens em marketplaces.

## Implantação e ativação na Hostinger

O Compose full-stack foi preparado e a imagem versionada foi publicada. O container de produção ainda precisa ser atualizado no Docker Manager, com os três segredos configurados. Procedimento completo: [docs/deploy-hostinger.md](docs/deploy-hostinger.md).

## Primeiro deploy full-stack

No projeto `kadu-freelancer-os` do Docker Manager da Hostinger, adicionar estas variáveis antes de aplicar `deploy/docker-compose.yml`:

- `DB_PASSWORD` — senha forte do PostgreSQL.
- `OWNER_SETUP_TOKEN` — código aleatório para criar o primeiro usuário.
- `MCP_API_TOKEN` — token Bearer dedicado ao Hermes.

Gerar três valores distintos com `openssl rand -hex 32` na VPS. Não commitar esses valores.

A Compose publica somente o serviço web atrás do Traefik. PostgreSQL fica em rede interna sem porta publicada. O volume `kadu-postgres-data` preserva os dados.

1. Aplique o Compose full-stack após definir os três valores.
2. Aguarde o banco ficar healthy e a migração Prisma concluir.
3. Acesse `https://freelancer.kadudev.com/setup`.
4. Informe token, e-mail e senha de 14 ou mais caracteres.
5. Entre em `/login`.

## Configurar o Hermes

A instalação está feita, mas o modelo e o MCP ainda não estão autenticados.

Via SSH na VPS:
```bash
docker exec -it hermes-agent-hermes-1 hermes setup
docker exec -it hermes-agent-hermes-1 hermes model
```

Para Gemini, o Hermes suporta `GOOGLE_API_KEY` ou `GEMINI_API_KEY` em `/opt/data/.env`. Também são suportados outros provedores; escolha o que será utilizado e guarde o segredo fora do GitHub.

Após aplicar a API full-stack e definir `MCP_API_TOKEN` em `/opt/data/.env` do Hermes, configurar `/opt/data/config.yaml`:

```yaml
mcp_servers:
  kadu_freelancer:
    url: "http://app:3000/mcp"
    headers:
      Authorization: "Bearer ${MCP_API_TOKEN}"
    timeout: 180
    connect_timeout: 30
```

A URL é interna à rede `traefik-proxy`; não publicar o endpoint MCP nem o gateway Hermes diretamente na internet. Validar a descoberta das seis ferramentas MCP antes de considerar a integração ativa.

Documentação detalhada: [Acesso, segurança e Hermes](docs/access-and-hermes.md).

## Pesquisa de reutilização de projetos

Foi analisado o perfil [felipeAguiarCode](https://github.com/felipeAguiarCode?tab=repositories). A proposta não é migrar os aplicativos inteiros:
- Freela Radar: adaptar o conceito de match por pesos e pipeline PRD → arquitetura → pitch.
- My Agent Studio: adaptar a modelagem de agentes, guardrails e permissões por ferramenta.
- Prompt Vault: não priorizar; README no estado analisado é apenas boilerplate Lovable.
Relatório: [docs/github-project-review.md](docs/github-project-review.md).

## Central de Fontes

A Central de Fontes apresenta cadastro manual, importação CSV/JSON funcional, APIs oficiais pendentes e automação de navegador bloqueada por padrão. A importação valida o arquivo, apresenta prévia, identifica duplicidades e exige confirmação antes da persistência.

Especificação UX: [docs/central-de-fontes-ux.md](docs/central-de-fontes-ux.md).

## Marketplaces

- Workana e 99Freelas: captura manual/importação até haver método oficial autorizado.
- Upwork: credenciais oficiais e OAuth 2.0 após aprovação.
- Fiverr: solicitar acesso à API; usar OAuth 2.0 com PKCE e escopos aprovados.

Nenhuma senha de marketplace deve ser armazenada. Envio automático de propostas e mensagens permanece desativado.

## Roadmap e backlog

- [Backlog Playwright e ingestão de oportunidades](docs/playwright-and-opportunity-ingestion-backlog.md)
- [Central de Fontes — UX](docs/central-de-fontes-ux.md)
- [Formato de importação CSV/JSON](docs/opportunity-import-format.md)
- [Execução Playwright E2E](docs/playwright-e2e.md)

## Central de Propostas

O módulo centraliza propostas de Workana, 99Freelas, Upwork e Fiverr. O Hermes cria rascunhos em estado `Pendente de revisão`; o proprietário edita, aprova ou rejeita. Após aprovação, o proprietário envia pela própria conta e registra o envio manualmente no Workspace. Não existe envio automático ou armazenamento de cookies de sessão.

Fluxo, estados, endpoints, política de acesso às plataformas e critérios de aceite: [docs/proposal-approval-workflow.md](docs/proposal-approval-workflow.md).

## Match Engine

O Match Engine inicial calcula uma pontuação determinística com pesos explícitos para Node.js, TypeScript, React, PostgreSQL, APIs REST e Gemini/LLM. O resultado inclui competências encontradas, lacunas e versão do algoritmo. A análise pode ser executada no cartão da oportunidade e também pela ferramenta MCP `analyze_opportunity_fit`. O perfil de competências ainda é uma configuração inicial fixa no backend; sua edição pela interface está no roadmap.

## Importação de oportunidades

A Central de Fontes aceita CSV e JSON pelo navegador. O backend cria uma prévia, valida campos, detecta duplicidades e exige confirmação antes de persistir as oportunidades. Limites: 1,5 MB e 500 registros por arquivo; prévias expiram em 24 horas.

Formato, cabeçalhos reconhecidos e exemplos: [docs/opportunity-import-format.md](docs/opportunity-import-format.md).

## Desenvolvimento local

Frontend:
- `npm install`
- `npm run dev`
- `npm run build`

API:
- `cd backend`
- `npm install`
- `npx prisma generate`
- `npx prisma migrate deploy`
- `npm run build`

Em produção, uma imagem compila o frontend, executa migrações Prisma e serve frontend + API + MCP na porta 3000. PostgreSQL usa volume persistente independente.

## Firewall da VPS

O firewall Hostinger está sincronizado, permitindo somente TCP 22 (SSH), 80 (HTTP) e 443 (HTTPS). SSH ainda aceita conexão de qualquer origem; restringir ao IP administrativo depois de instalar uma chave pública SSH.

## Segurança operacional

- Nunca commitar `.env`, tokens, senhas ou chaves.
- O endpoint MCP requer Bearer token e nunca usa a sessão do navegador.
- PostgreSQL não é publicado para a internet.
- A autenticação ainda precisa ser implantada no domínio antes de considerar o Workspace protegido.
- MFA TOTP, recuperação de senha, trilha de auditoria detalhada e Cloudflare Access permanecem pendentes.
