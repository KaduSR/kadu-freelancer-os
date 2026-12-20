# Kadu Freelancer OS

Workspace pessoal para prospecção, análise e gestão de oportunidades freelancer.

- Produção: https://freelancer.kadudev.com
- Repositório: https://github.com/KaduSR/kadu-freelancer-os
- Frontend: React + TypeScript + Vite
- API: Node.js + Express + Prisma
- Banco: PostgreSQL
- Proxy/TLS: Traefik + Let's Encrypt
- Agente: Hermes via MCP Streamable HTTP

## Funcionalidades operacionais

- Conta única do proprietário, criada pelo fluxo `/setup`.
- Login com senha Argon2id e sessão armazenada no PostgreSQL.
- Cookie de sessão HttpOnly, Secure e SameSite=Strict.
- Sem cadastro público ou senha padrão.
- Captura, consulta, atualização de status e remoção de oportunidades.
- Dados persistidos no PostgreSQL.
- Propostas e notificações por API.
- MCP protegido por token de serviço para integração com Hermes.
- O Hermes pode consultar oportunidades, criar rascunhos, atualizar pipeline e criar notificações. Não pode enviar propostas ou mensagens em marketplaces.

## Primeiro acesso

1. Configure os três segredos obrigatórios na implantação da VPS: `DB_PASSWORD`, `OWNER_SETUP_TOKEN` e `MCP_API_TOKEN`.
2. Acesse `https://freelancer.kadudev.com/setup`.
3. Informe o código de configuração, seu e-mail e uma senha com pelo menos 14 caracteres.
4. Depois da criação do proprietário, o endpoint de setup passa a recusar novos cadastros.
5. Entre em `/login`.

Não reutilize o código de configuração depois de criar a conta. Não coloque segredos no repositório ou no navegador.

## Variáveis de ambiente

Obrigatórias:
- `DB_PASSWORD`
- `OWNER_SETUP_TOKEN` — segredo de uso único para provisionar o primeiro usuário.
- `MCP_API_TOKEN` — token Bearer para o Hermes.

Geradas pela configuração Compose:
- `DATABASE_URL`
- `APP_ORIGIN`
- `COOKIE_SECURE`
- `SESSION_TTL_HOURS`

## Hermes Agent

Endpoint MCP Streamable HTTP:

`https://freelancer.kadudev.com/mcp`

Adicionar em `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  kadu_freelancer:
    url: "https://freelancer.kadudev.com/mcp"
    headers:
      Authorization: "Bearer ${MCP_API_TOKEN}"
    timeout: 120
    connect_timeout: 30
    tools:
      include:
        - list_opportunities
        - get_opportunity
        - create_proposal_draft
        - update_pipeline_status
        - notify_workspace
```

Armazene `MCP_API_TOKEN` em `~/.hermes/.env` e não diretamente no arquivo de configuração. Reinicie o Hermes ou use `/reload mcp`. A conexão precisa ser validada na instalação real do Hermes; não há agente identificado nesta VPS até agora.

Ferramentas MCP:
- `list_opportunities` (leitura)
- `get_opportunity` (leitura)
- `create_proposal_draft` (grava rascunho; não envia)
- `update_pipeline_status` (grava status interno)
- `notify_workspace` (notificação interna)

## Marketplaces

- Workana e 99Freelas: captura manual/importação até haver acesso oficial validado.
- Upwork: credenciais oficiais e OAuth 2.0 após aprovação.
- Fiverr: solicitar acesso à API; usa OAuth 2.0 com PKCE e escopos aprovados.

Nenhuma senha de marketplace deve ser armazenada. Envio automático de proposta ou mensagem permanece desativado.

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

Em produção, a imagem única compila o frontend, executa migrações Prisma e serve frontend + API + MCP na porta 3000. O PostgreSQL usa volume persistente independente.

## Segurança operacional

- Nunca commitar `.env`, tokens, senhas ou chaves.
- O endpoint MCP requer Bearer token e nunca usa a sessão do navegador.
- PostgreSQL não é publicado para a internet.
- Cookies de sessão são HttpOnly, Secure e SameSite=Strict.
- Não há fluxo de recuperação por e-mail ainda; altere a senha autenticado via `POST /api/auth/change-password`.
