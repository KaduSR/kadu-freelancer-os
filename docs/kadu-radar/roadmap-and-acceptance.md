# Kadu Radar — roadmap e critérios de aceite PRD 1.2

## F0 — Auditoria e fundação
- [x] ADR e arquitetura de integração.
- [x] Primeira extensão Prisma e migration em branch (não aplicada em produção).
- [x] CI: Prisma Client, frontend/backend build, browser tests, migration em PostgreSQL isolado e backend integration tests aprovados no run 52848143540.
- [ ] Confirmar o novo CI run após as correções documentais.
- [x] Política de fontes e contratos n8n.
- [x] PRD 1.2 e política de outreach.
- [x] Auditoria documental preliminar do CRM.
- [x] Inventário read-only do projeto Docker e identificação da imagem frontend atualmente em execução.
- [x] Inspecionar o banco separado `kadu_crm` para distinguir a instância `kadudev-crm` (não é evidência do banco Kadu Freelancer OS).
- [x] Reconciliar o Compose full-stack versionado: banco próprio `kadu_freelancer`, imagem app `frontend-2fd9...` e três variáveis obrigatórias.
- [ ] Preparar e aprovar o deploy full-stack; atualmente o projeto VPS tem somente o container Nginx antigo.
- [ ] Auditar schema e migration history do banco `kadu_freelancer` após sua criação em ambiente controlado.
- [ ] Validar sequência completa de migrations em staging e confirmar backup/rollback.
- [ ] Validar Prisma, build e migration em staging.
- [ ] Aprovar modelo definitivo de originChannel/suppression.

## F1 — Trilho A / Radar manual assistido
- [ ] UI integrada à Opportunity.
- [ ] Scoring explicável/versionado.
- [ ] Histórico de score e transições realmente gravado.
- [ ] Decisões humanas e filtros.
- [ ] Digest opt-in.
- [ ] Nenhum envio automático.

## F2 — Fontes autorizadas
- [ ] Selecionar fonte com autorização documentada.
- [ ] Conector isolado, rate limit, timeout, retry e contrato.
- [ ] SourceSyncRun visível.
- [ ] Idempotência e proteção de decisão humana testadas.

## F3 — Comercial e financeiro
- [ ] Project ligado a Opportunity/Company.
- [ ] Invoice com pagamentos parciais.
- [ ] Dashboard contratado/faturado/recebido bruto/líquido.
- [ ] Conversão EUR documentada.

## F4 — Calibração e otimização do Trilho A
- [ ] Dataset e avaliação offline.
- [ ] Aprovação humana para novo scorer.
- [ ] Custo por lead/ganho.
- [ ] Monitor de pace.
- [ ] Nenhum envio autônomo do Trilho B.

## F5 — Expansão Trilho B
- [ ] Fontes externas e inbound com termos/licenças revisados.
- [ ] Audit DNS/provedor de kadudev.com; plano de rollback.
- [ ] Revisão jurídica por jurisdição.
- [ ] Suppression global e auditoria implementadas.
- [ ] WF-08/WF-09 em dry-run.
- [ ] Kill switch, cap e idempotência testados.
- [ ] Piloto live aprovado explicitamente pelo proprietário.
- [ ] Monitoramento de bounce, opt-out e reclamações.

## Critérios globais
- Build e Prisma validate sem erro.
- Migration validada em staging e backup/restauração.
- Testes de concorrência, idempotência, trilho e suppression.
- Nenhum segredo em Git/logs.
- Trilho A nunca envia.
- Trilho B só opera após F5 e gates.
- Deploy de produção exige aprovação explícita.
