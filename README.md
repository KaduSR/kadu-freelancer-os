# Kadu Freelancer OS

Workspace pessoal para prospecção, análise e gestão de oportunidades freelancer.

- Produção pretendida: https://freelancer.kadudev.com
- Repositório: https://github.com/KaduSR/kadu-freelancer-os
- Frontend: React + TypeScript + Vite
- API: Node.js + Express + Prisma
- Banco: PostgreSQL
- Proxy/TLS previsto: Traefik + Let's Encrypt
- Orquestração: n8n
- Agente: Hermes Agent via MCP Streamable HTTP

> **Nota operacional:** a URL de produção e o Compose versionado não comprovam que a versão full-stack esteja implantada. Consulte [deploy-hostinger.md](docs/deploy-hostinger.md) e a auditoria atualizada antes de qualquer operação.

## Produto e documentação

O Kadu Freelancer OS centraliza oportunidades, propostas e prospecção B2B. O Kadu Radar é um módulo de inteligência integrado ao produto, sem CRM paralelo.

Documentação principal:
- [PRD 1.2 — Kadu Radar](docs/kadu-radar/prd-1.2.md)
- [Plano de evolução](docs/kadu-radar/implementation-plan.md)
- [SDD — arquitetura](docs/kadu-radar/SDD.md)
- [TDD — estratégia de testes](docs/kadu-radar/TDD.md)
- [Arquitetura da fundação](docs/kadu-radar/architecture.md)
- [ADR-001 — integração](docs/kadu-radar/adr-001-domain-and-integration.md)
- [Política de fontes](docs/kadu-radar/source-policy.md)
- [Política de outreach](docs/kadu-radar/outreach-policy.md)
- [Contratos n8n](docs/kadu-radar/n8n-workflows.md)
- [Roadmap e critérios de aceite](docs/kadu-radar/roadmap-and-acceptance.md)
- [Auditoria de CRM e infraestrutura](docs/kadu-radar/crm-audit.md)
- [Plano de evolução](docs/kadu-radar/implementation-plan.md)
- [SDD — arquitetura](docs/kadu-radar/SDD.md)
- [TDD — testes](docs/kadu-radar/TDD.md)
- [Deploy Hostinger — procedimento e gates](docs/deploy-hostinger.md)

## Trilhos de oportunidades

- **Trilho A — PLATFORM:** oportunidades originadas em marketplaces. Captura manual/importação ou conector autorizado, scoring e triagem. Propostas e mensagens são enviadas manualmente pelo proprietário dentro da plataforma.
- **Trilho B — DIRECT/INBOUND:** prospecção B2B e inbound fora dos marketplaces. Outreach automatizado permanece desativado até F5 e aprovação legal, técnica e operacional.

Uma oportunidade de marketplace nunca pode ser copiada ou reclassificada como DIRECT/INBOUND para contatar o cliente fora da plataforma. Backend é a autoridade final para controles de segurança; UI e n8n não são fronteiras suficientes.

## Funcionalidades existentes no código

- Conta do proprietário via fluxo `/setup`.
- Login com senha Argon2id e sessão persistida no PostgreSQL.
- Cookie de sessão HttpOnly, Secure e SameSite=Strict.
- Captura, consulta, atualização de status e remoção de oportunidades.
- Importação CSV/JSON com prévia, validação, deduplicação e confirmação.
- Match Engine determinístico inicial, com competências encontradas e lacunas.
- Propostas com rascunho, aprovação humana e registro manual de envio.
- Notificações internas.
- Prospecção B2B com Company, Contact, Prospect e ProspectActivity.
- Opt-out individual no fluxo de Prospect/Contact.
- API Express e MCP Streamable HTTP protegido por token de serviço.
- Workflows n8n e integração de prospecção documentados; automações devem permanecer inativas até validação e autorização.

## Estado do Kadu Radar

O PR #10 foi mesclado em `main`, incluindo PRD 1.2, políticas, documentação e extensão do schema Prisma.

**Importante:** schema/migration versionados não significam endpoints, serviços ou telas implementados. Histórico de scoring/status, gestão de fontes, sync, scoring profiles, projetos, faturas, pagamentos e calibração permanecem no roadmap até que haja evidência de implementação e testes.

## Banco de dados e isolamento

O Kadu Freelancer OS deve usar seu próprio PostgreSQL e volume. O banco `kadu_crm` pertence ao projeto separado `kadudev-crm` e não deve ser reutilizado nem receber migrations deste projeto.

O Compose full-stack usa:
- PostgreSQL 17, banco `kadu_freelancer`, volume `kadu-postgres-data` e rede interna.
- Serviço app (React + API Express + Prisma + MCP) atrás do Traefik.
- Segredos runtime: `DB_PASSWORD`, `OWNER_SETUP_TOKEN`, `MCP_API_TOKEN`.

O app executa `prisma migrate deploy` na inicialização. Portanto, iniciar a stack pode alterar o schema. Teste a cadeia completa de migrations em banco descartável e staging antes de produção.

## Deploy e infraestrutura

Consulte [docs/deploy-hostinger.md](docs/deploy-hostinger.md). A imagem Docker precisa ser imutável e vinculada ao commit validado; a tag atualmente registrada no Compose é histórica e não deve ser presumida como contendo o commit de `main` mais recente.

Não executar deploy, DNS, migrations ou restart sem:
1. Staging isolado validado.
2. Imagem e digest vinculados ao SHA aprovado.
3. Backup e restore verificados.
4. Plano de rollback.
5. Aprovação explícita do proprietário.

Não publicar PostgreSQL, endpoint MCP ou gateway Hermes diretamente na internet. Hermes não recebe acesso SQL direto.

## Kadu Radar — F1 implementado no código

- `POST /api/opportunities/:id/analyze` calcula score determinístico e persiste `OpportunityScoreHistory`.
- `GET /api/opportunities/:id/history` retorna histórico de scoring e de mudanças de status.
- `PATCH /api/opportunities/:id` grava transições de status com ator e motivo.
- Importações confirmadas e registro de envio manual também criam eventos de histórico.
- `GET/POST /api/radar/scoring-profiles` lista e cria perfis versionados; novos perfis ficam inativos.
- `POST /api/radar/scoring-profiles/:id/approve` ativa um perfil mediante ação autenticada do proprietário.
- A tela de oportunidades mostra explicação, completude dos dados, risco, filtros e histórico.

A confiança exibida é **completude dos dados de entrada** (quatro sinais binários), não uma probabilidade estatística de sucesso. O scorer continua determinístico; pesos customizados só entram em vigor depois de aprovação humana. Não há envio externo nem scraping.

## Desenvolvimento local

Frontend:
```bash
npm install
npm run typecheck
npm run build
npm run test:e2e
```

Backend:
```bash
cd backend
npm install
npx prisma validate
npx prisma generate
npm run build
npm run test:integration
```

Para aplicar migrations localmente, utilize somente um banco descartável configurado em `DATABASE_URL`. Nunca aponte o comando de teste para produção ou para `kadu_crm`.

## Segurança operacional

- Nunca commitar `.env`, tokens, senhas ou chaves.
- Não armazenar cookies/senhas de marketplaces.
- Não fazer scraping autenticado, bypass de CAPTCHA ou contorno de rate limits.
- Hermes não aprova nem envia propostas de marketplace.
- Trilho A não executa outreach automatizado.
- Trilho B permanece default deny até F5 e aprovação expressa.
- Nenhum workflow agendado deve ser ativado implicitamente.
