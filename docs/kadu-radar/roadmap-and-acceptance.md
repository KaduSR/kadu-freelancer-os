# Kadu Radar — roadmap e critérios de aceite

## F0 — Fundação de domínio e governança
- [x] ADR de integração.
- [x] Arquitetura e política de fontes.
- [x] Extensão inicial do schema Prisma e migration SQL.
- [x] Contratos de workflows n8n.
- [ ] Validar Prisma em CI/local.
- [ ] Revisar migration em staging e com backup.
- [ ] Implementar endpoints Radar v1.
- [ ] Implementar autenticação de serviço com escopo limitado.

## F1 — Radar manual assistido
- [ ] UI Radar reutilizando Opportunity.
- [ ] Perfil de scoring configurável/versionado.
- [ ] Scoring explicável com evidências e lacunas.
- [ ] Histórico de score e transições.
- [ ] Digest diário opt-in.
- [ ] Nenhuma coleta automatizada externa.

## F2 — Primeiro conector autorizado
- [ ] Selecionar fonte com autorização documentada.
- [ ] Implementar conector isolado e teste de contrato.
- [ ] Limites, timeout, retry e pausa em 401/403/429.
- [ ] SourceSyncRun visível no painel.
- [ ] Testar deduplicação concorrente e idempotência.

## F3 — Operação comercial e financeira
- [ ] Projects ligados a Opportunity/Company.
- [ ] Invoices com múltiplos Payments.
- [ ] Dashboard distingue contratado, faturado, recebido bruto e líquido.
- [ ] Conversão EUR com taxa e data explícitas.
- [ ] Meta €15.000 conta somente pagamentos recebidos em bruto.

## F4 — Calibração e escala
- [ ] Dataset de decisões humanas suficiente.
- [ ] Avaliação offline de nova versão.
- [ ] Aprovação humana obrigatória.
- [ ] Monitorar custo/lead e custo/ganho.
- [ ] Alertas de pace e previsão separados de receita realizada.

## Critérios técnicos
- Build TypeScript e Prisma sem erro.
- Migrations aplicadas primeiro em staging.
- Testes de upsert concorrente, proteção de decisão humana, transições e pagamentos parciais.
- Nenhum segredo em Git/logs.
- Nenhuma proposta enviada automaticamente.
- Nenhum conector ativo sem evidência de autorização.
- Backup e restauração testados.
- Deploy de produção somente com aprovação explícita.
