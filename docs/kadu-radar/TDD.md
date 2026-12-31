# TDD — estratégia de testes do Kadu Freelancer OS / Kadu Radar

Data: 30/12/2026  
Status: estratégia e matriz inicial; não representa execução de testes nesta alteração documental.

## 1. Ciclo obrigatório

Para cada funcionalidade: RED → GREEN → REFACTOR.

1. Criar teste que descreve o requisito e falha pelo motivo esperado.
2. Implementar a menor alteração que satisfaz o teste.
3. Reexecutar teste e confirmar aprovação.
4. Refatorar mantendo comportamento.
5. Rodar regressão completa.
6. Registrar comando, SHA, resultado e artefatos.

Não alterar um teste para esconder defeito. Não usar banco de produção.

## 2. Ferramentas identificadas

- Frontend: TypeScript, Vite e Playwright Test.
- Backend: Node.js test runner (`node --test`).
- Banco: PostgreSQL 17 no serviço CI.
- ORM/migrations: Prisma 6.
- CI: GitHub Actions em `.github/workflows/ci.yml`.

Scripts identificados:
- Frontend: `npm run build`, `npm run typecheck`, `npm run test:e2e`.
- Backend: `npm run build`, `npm run test:integration`, `npx prisma generate`, `npx prisma migrate deploy`.

## 3. Matriz de testes

| ID | Requisito | Cenário | Tipo | Estado |
|---|---|---|---|---|
| TDD-001 | Importação | CSV/JSON válido cria prévia e exige confirmação | E2E/API | Existente; confirmar cobertura atual |
| TDD-002 | Deduplicação | URL normalizada e chave composta não duplicam oportunidade | Integração | Existente; confirmar cobertura atual |
| TDD-003 | Match Engine | Score determinístico registra evidências e versão | Unit/Integração | Parcial; score atual grava fit/AgentEvent |
| TDD-004 | Propostas | Edição após aprovação invalida aprovação anterior | Integração/E2E | Previsto em fluxo existente; validar testes |
| TDD-005 | Envio manual | Só registra enviado com aprovação e confirmação humana | Integração | Obrigatório |
| TDD-006 | Histórico de score | Toda análise cria linha versionada e não sobrescreve histórico | Integração | Pendente |
| TDD-007 | Histórico de status | Transição grava from/to/actor/reason atomicamente | Integração/Concorrência | Pendente |
| TDD-008 | Fontes | Fonte não autorizada não executa conector | Unit/API | Pendente |
| TDD-009 | Sync | Repetição da mesma página não duplica ou sobrescreve decisão humana | Integração/Concorrência | Pendente |
| TDD-010 | Financeiro | Pagamento parcial e soma por moeda mantêm saldo consistente | Unit/Integração | Pendente |
| TDD-011 | Calibração | Perfil novo só ativa após aprovação | Unit/Integração | Pendente |
| TDD-012 | Trilhos | PLATFORM não pode ser reclassificado em DIRECT/INBOUND para outreach | Segurança | Pendente; regra precisa de modelagem/backend |
| TDD-013 | Default deny | outreachEnabled ausente inicia false e não habilita por payload | Segurança | Pendente |
| TDD-014 | Suppression | Opt-out em um contato bloqueia todos os leads que compartilham o endereço normalizado | Integração/Concorrência | Pendente |
| TDD-015 | Idempotência | Evento de provider repetido não duplica efeitos | Integração | Pendente |
| TDD-016 | Kill switch | Flag global e por mailbox bloqueia antes de qualquer envio | Integração | Pendente |
| TDD-017 | Dry-run | Cria registro simulado sem chamar provider | Integração | Pendente |
| TDD-018 | MCP | Ferramentas não permitem aprovação/envio de proposta | Contrato/Segurança | Validar |
| TDD-019 | Banco isolado | Migrations do Kadu OS nunca apontam para kadu_crm | CI/Config | Obrigatório |
| TDD-020 | Startup | DB indisponível impede app ready sem expor segredo | Integração | Pendente |

## 3.1 Cenários F1 adicionados nesta implementação

A suíte de integração `backend/tests/imports.integration.test.mjs` passa a verificar:
- scoring cria OpportunityScoreHistory;
- completude do score segue os quatro sinais documentados;
- endpoint de histórico retorna scores e status;
- cadastro/importação registra transição inicial;
- perfil novo nasce inativo;
- apenas a aprovação humana ativa perfil de scoring;
- o perfil ativo altera pesos/versão do próximo score;
- análises sucessivas preservam os históricos anteriores;
- registro de envio manual cria a transição correspondente.

A suíte Playwright `tests/e2e/auth-and-sources.spec.ts` passa a verificar:
- explicação do scoring exibida no cartão;
- filtro por status;
- abertura do histórico de score e status.

A execução destes novos testes ainda depende do resultado CI do PR atual. Não declarar aprovados até o workflow concluir.

## 4. Testes de regressão críticos

- Trilho A não chama serviços de e-mail/outreach.
- Importação de oportunidade mantém origem e proveniência.
- Hermes não aprova nem envia propostas.
- Opt-out não pode ser revertido por reimportação/qualificação.
- Dados de outra empresa/projeto não atravessam banco ou credenciais.
- Todas as rotas privadas exigem sessão ou token de integração válido.
- Falha de suppression, elegibilidade, auditoria ou provider bloqueia envio (fail closed).
- Webhook inválido, replay e evento duplicado não criam efeitos.
- Migration é testada em banco descartável, nunca em produção pelo CI.

## 5. Critérios de CI

Para cada PR:
- Instalar dependências de forma reproduzível; preferir npm ci quando lockfiles válidos estiverem versionados.
- Typecheck/build frontend.
- Playwright E2E.
- Prisma validate/generate.
- Aplicar toda a cadeia de migrations em PostgreSQL isolado.
- Build backend.
- Testes de integração.
- Publicar relatório de testes sem dados sensíveis.

O workflow atual executa install/build/E2E, Prisma generate/migrate, backend build e integration tests. A inclusão explícita de `prisma validate`, typecheck e checagens de secrets será avaliada em PR de código separado.

## 6. Evidência

Cada execução deve registrar:
- SHA do commit.
- Workflow run e job.
- Comando e versão de runtime.
- Resultado e duração.
- Quantidade de testes.
- Falhas e logs sanitizados.
- Artefatos e retenção.

Não registrar tokens, dados pessoais ou payloads de produção.
