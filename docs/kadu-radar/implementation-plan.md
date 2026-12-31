# Plano de evolução — Kadu Freelancer OS / Kadu Radar

Data: 30/12/2026  
Baseline: branch `main`, após merge do PR #10.  
Regra: este plano orienta trabalho de repositório. Deploy, DNS, VPS, migrations externas e ativação de workflows precisam de aprovação própria.

## Objetivo

Evoluir o Kadu Radar dentro do Kadu Freelancer OS, reutilizando Opportunity/Proposal no Trilho A e Prospect/Company/Contact no Trilho B. Não criar CRM paralelo nem tratar modelos Prisma como funcionalidades concluídas.

## Princípios de execução

- Cada tarefa associa requisito do PRD, critério de aceite e testes.
- Alterações pequenas, com uma branch/PR por objetivo coeso.
- TDD: escrever teste antes da implementação.
- Falha de autorização, proveniência ou supressão bloqueia a operação.
- Nenhum envio automático em marketplace.
- Trilho B permanece sem outreach live até F5 e aprovação explícita.
- Não executar migrations em produção nem conectar ao banco `kadu_crm`.
- CI usa PostgreSQL descartável; staging será ambiente independente.

## Backlog ordenado

| ID | Requisito/área | Tarefa | Critério de aceite | Testes | Prioridade | Estado |
|---|---|---|---|---|---|---|
| PLAN-001 | F0 | Reconciliar PRD/roadmap/arquitetura com código merged | Estado implementado, schema preparado e pendência operacional distintos | Revisão documental e links | P0 | DONE |
| PLAN-002 | F0 | Confirmar CI do merge #10 e registrar run/SHA | Todos os jobs obrigatórios em sucesso para SHA de main | GitHub Actions | P0 | DONE — run 52849112491, SHA 14e6bbbb... |
| PLAN-003 | F0 | Criar pipeline de build/publish de imagem imutável por SHA | Publicar tag fullstack-SHA; aguardar execução pós-merge e conferir digest | Validar workflow e manifest | P0 | IN_PROGRESS — workflow ajustado nesta branch |
| PLAN-004 | F0 | Preparar Compose de staging com DB/volume/rede/secrets isolados | Compose versionado; ainda requer validação e provisionamento controlado | Compose config + inspeção estática | P0 | IN_PROGRESS — arquivo criado, não implantado |
| PLAN-005 | F0 | Validar cadeia completa de migrations em PostgreSQL isolado | CI aplica toda a cadeia em PostgreSQL descartável; repetir para este PR | prisma migrate deploy + schema assertions | P0 | IN_PROGRESS |
| PLAN-006 | F0 | Preparar checklist backup/restore e rollback | Evidência de restore em ambiente descartável/staging | Restore drill documentado | P0 | NOT_STARTED |
| PLAN-007 | F0 | Confirmar artefato e runtime antes de qualquer produção | Image SHA/digest e Compose correspondem ao CI aprovado | Inspeção read-only | P0 | BLOCKED por staging/aprovação |
| PLAN-008 | F1 | Implementar gravação de OpportunityScoreHistory | Cada scoring grava versão/hash/explicação e evento | Integração; CI pendente | P1 | IN_PROGRESS — backend implementado |
| PLAN-009 | F1 | Implementar OpportunityStatusHistory | Criação, importação, atualização manual, envio registrado e Hermes gravam transições | Integração; CI pendente | P1 | IN_PROGRESS — backend implementado |
| PLAN-010 | F1 | Criar APIs e UI do Radar manual assistido | UI mostra score, completude, risco, justificativa e histórico; filtro status/ordenação | API + Playwright; CI pendente | P1 | IN_PROGRESS — frontend/testes implementados |
| PLAN-011 | F1 | Implementar ScoringProfile versionado com ativação humana | Criar perfil inativo e ativar somente por endpoint autenticado de aprovação | Integração; CI pendente | P1 | IN_PROGRESS — endpoints implementados |
| PLAN-012 | F2 | Implementar ciclo de vida de RadarSource | Fonte só ativa com autorização comprovada e revisão vigente | Unit + API | P2 | NOT_STARTED |
| PLAN-013 | F2 | Implementar SourceSyncRun e execução idempotente | Toda execução encerra com estado/contagens e não sobrescreve decisão humana | Integração + concorrência | P2 | NOT_STARTED |
| PLAN-014 | F3 | Implementar Project/Invoice/Payment | Vínculos, pagamentos parciais, moeda e saldo consistentes | Unit + integração + E2E | P2 | NOT_STARTED |
| PLAN-015 | F3 | Dashboard de receita recebida | Só pagamentos confirmados entram em recebido; taxas separadas | Unit + Playwright | P2 | NOT_STARTED |
| PLAN-016 | F4 | Implementar CalibrationRun offline | Experimento reproduzível; publicação exige aprovação humana | Unit + integração | P3 | NOT_STARTED |
| PLAN-017 | F5 | Definir modelo de origem imutável e suppression global | PLATFORM não alcança nenhuma rota de outreach; opt-out é global e fail-closed | Segurança + corrida + idempotência | P3 | BLOCKED por revisão de domínio/jurídica |
| PLAN-018 | F5 | Implementar auditoria/kill switch/caps e contratos dry-run | Nenhuma chamada a provedor em dry-run; kill switch interrompe envios | Integração + E2E | P3 | BLOCKED por gates F5 |
| PLAN-019 | F5 | Revisão legal, DNS e provedor | Evidências aprovadas e rollback documentado | Checklist documental | P3 | NEEDS_APPROVAL |

## Ordem de execução

1. Concluir PLAN-002: validar CI para commit de main após merge.
2. Planejar pipeline de imagem imutável sem deploy.
3. Preparar Compose de staging isolado.
4. Executar validação completa de migrations em banco descartável.
5. Homologar staging e backup/restore.
6. Só então pedir autorização separada para produção.
7. Em paralelo após estabilizar F0, implementar F1 com TDD.
8. Avançar F2–F4 por módulos, sem habilitar F5.
9. F5 permanece bloqueado até gates legais, técnicos e aprovação do proprietário.

## Gate de saída F0

F0 só será considerado concluído quando:
- CI do merge passar.
- Imagem imutável estiver ligada ao mesmo SHA.
- Toda a cadeia de migrations passar em banco isolado.
- Staging independente for validado.
- Backup/restore tiver evidência.
- Schema/runtime e Compose estiverem reconciliados.
- O proprietário aprovar formalmente a mudança de produção em uma etapa separada.

## Riscos e mitigação

- **Imagem desatualizada no Compose:** publicar e fixar imagem por SHA/digest; não inferir conteúdo de tag histórica.
- **Banco errado:** jamais reutilizar `kadu_crm`; staging/produção do Kadu OS usa banco próprio.
- **Migration automática no startup:** validar integralmente em staging e tratar primeiro deploy como operação de schema.
- **Fundação sem serviços:** marcar modelos sem rotas/serviços como schema preparado, não como feature pronta.
- **Outreach indevido:** default deny, backend como autoridade, suppression e origem imutável; nenhum live antes de F5.
- **Rollback incompatível:** testar restauração e compatibilidade da versão anterior antes da janela.
