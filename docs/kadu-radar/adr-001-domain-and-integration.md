# ADR-001 — Kadu Radar integrado ao Kadu Freelancer OS

Estado: Aceito para fundação | Data: 30/12/2026

## Contexto
O Kadu Freelancer OS já possui oportunidades, propostas, captação B2B, importação, Match Engine, API Express, Prisma/PostgreSQL e MCP para Hermes. Um CRM separado duplicaria autenticação, entidades, pipeline, infraestrutura e manutenção.

## Decisão
1. Kadu Freelancer OS é o produto e fonte da verdade.
2. Opportunity é a entidade canônica de oportunidades freelance.
3. Proposal existente mantém rascunho, aprovação e confirmação de envio manual.
4. Company existente é reutilizada para clientes e empresas B2B.
5. Project, Invoice e Payment registram execução comercial e caixa.
6. n8n é orquestrador, não banco de leads.
7. Hermes opera via MCP allowlisted, sem SQL direto.
8. Cada conector é independente e só opera com método permitido e documentado.

## Alternativas rejeitadas
- Novo CRM: duplica entidades e fluxo comercial.
- n8n como fonte da verdade: prejudica consistência e auditoria.
- IA como autoridade do pipeline: decisões comerciais exigem confirmação humana.
- Scraping universal: risco contratual, bloqueios e fragilidade.

## Consequências
Menos infraestrutura, reuso da UI e entidades, migrations compatíveis e APIs idempotentes/versionadas.
