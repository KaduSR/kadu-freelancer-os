# Kadu Radar — roadmap e critérios de aceite PRD 1.2

Atualizado em: 30/12/2026  
Branch de referência: main

## Legenda de estado

- **Concluído no repositório:** documentação, código ou testes estão versionados.
- **Preparado no schema:** entidades/campos existem no Prisma e migration, mas não implicam serviço, endpoint ou interface funcional.
- **Pendente de implementação:** ainda faltam fluxos de aplicação e critérios de aceite.
- **Pendente de operação:** exige ambiente, credenciais, staging, validação ou autorização externa.
- **Bloqueado por aprovação:** não executar até aprovação expressa do proprietário.

## F0 — Auditoria e fundação

- [x] ADR e arquitetura de integração ao Kadu Freelancer OS.
- [x] PRD 1.2, política de fontes, política de outreach e contratos n8n versionados.
- [x] Primeira extensão do schema Prisma e migration SQL versionadas.
- [x] CI configurado para frontend, Playwright, Prisma Client, migrations em PostgreSQL isolado, build backend e testes de integração.
- [x] Auditoria documental e inventário operacional read-only registrados.
- [x] Distinção documentada entre o PostgreSQL separado do KaduDev CRM (`kadu_crm`) e o banco previsto para o Kadu Freelancer OS (`kadu_freelancer`).
- [x] Compose full-stack versionado com PostgreSQL próprio e volume dedicado.
- [x] CI do merge do PR #10 confirmado: run 52849112491 (validação) e 52849112599 (publicação da imagem anterior) concluídos com sucesso.
- [ ] Executar CI deste PR após abertura e registrar resultados.
- [x] Criar Compose de staging isolado com DB, volume, rede e segredos próprios (arquivo versionado; não implantado).
- [ ] Validar o Compose e provisionar staging após revisão do Kaito/Hermes e autorização operacional.
- [ ] Validar a cadeia completa de migrations em staging, incluindo backup e procedimento de restore.
- [ ] Auditar schema e histórico de migrations do banco correto do Kadu Freelancer OS após criação em ambiente controlado.
- [ ] Confirmar compatibilidade entre o Compose e a imagem full-stack que será validada.
- [ ] Aprovar plano operacional e janela para eventual primeiro deploy full-stack.

**Limite:** o merge do PR #10 concluiu a fundação documental/schema no GitHub. Não prova deploy, criação do banco `kadu_freelancer`, execução das migrations na VPS ou ativação do Radar em produção.

## F1 — Trilho A / Radar manual assistido

- [x] Integrar score mais recente e explicação à UI de Opportunity.
- [x] Implementar score determinístico explicável, versão, completude de dados e perfil versionado com aprovação humana.
- [x] Gravar `OpportunityScoreHistory` ao avaliar/reavaliar uma oportunidade.
- [x] Gravar `OpportunityStatusHistory` em criação/importação, atualização manual, envio registrado e alteração via Hermes.
- [x] Filtro por status e ordenação por data, score ou título.
- [ ] Filtros adicionais por confiança, risco e orçamento.
- [ ] Criar decisões humanas explícitas e persistentes além da aprovação de perfil de scoring.
- [ ] Implementar digest opt-in sem executar ações em marketplaces.
- [ ] Criar testes de regressão que demonstrem que o Trilho A nunca envia mensagens/propostas.
- [x] Manter o envio de propostas manual, no site/plataforma de origem.

## F2 — Fontes autorizadas

- [ ] Implementar gestão de `RadarSource` com evidência, escopo, responsável, data de revisão e estado.
- [ ] Somente fonte em estado autorizado pode ser ativada.
- [ ] Implementar execução de conector isolada com timeout, rate limit, retry com backoff e pausa em 401/403/429.
- [ ] Registrar cada execução em `SourceSyncRun`, incluindo contagens, falhas e custo estimado.
- [ ] Implementar normalização, proveniência, deduplicação e idempotência.
- [ ] Proteger decisões humanas contra sobrescrita durante sincronização.
- [ ] Expor histórico/estado de sincronização na UI.
- [ ] Testar repetição, concorrência, falhas parciais e retomada.

## F3 — Comercial e financeiro

- [ ] Implementar serviços e APIs para `Project`, `Invoice` e `Payment`.
- [ ] Vincular projeto a oportunidade e/ou empresa sem duplicar o CRM.
- [ ] Suportar pagamentos parciais e validar soma de pagamentos versus saldo da fatura.
- [ ] Definir transições de estado e regras de cancelamento/estorno.
- [ ] Implementar dashboard: contratado, faturado, recebido bruto, taxas e líquido.
- [ ] Documentar conversão EUR/BRL com fonte e timestamp; não reescrever valores históricos.
- [ ] Cobrir arredondamento monetário, moedas e integridade referencial nos testes.

## F4 — Calibração e otimização do Trilho A

- [ ] Implementar execução de calibração em dataset offline.
- [ ] Persistir em `CalibrationRun` versão, amostra, métricas e proposta de alteração.
- [ ] Exigir aprovação humana para ativar nova versão de scoring.
- [ ] Comparar versões sem alterar retrospectivamente scores históricos.
- [ ] Medir custo por oportunidade qualificada/ganha e precisão do scorer.
- [ ] Implementar monitor de progresso da meta com base somente em pagamentos recebidos.
- [ ] Não habilitar outreach autônomo do Trilho B.

## F5 — Expansão Trilho B

- [ ] Aprovar catálogo de fontes com termos/licenças e finalidade documentados.
- [ ] Auditar DNS/provedor de `kadudev.com` e preparar rollback.
- [ ] Revisar requisitos legais por jurisdição e categoria de destinatário.
- [ ] Definir e implementar origem imutável no domínio e APIs.
- [ ] Implementar suppression global transacional por identidade normalizada.
- [ ] Implementar audit log de tentativas/eventos de outreach.
- [ ] Implementar elegibilidade jurídica e proveniência; falhas devem bloquear (fail closed).
- [ ] Implementar kill switch e caps globais/por mailbox no backend.
- [ ] Implementar idempotência e replay protection de eventos/webhooks.
- [ ] Validar WF-08/WF-09 em dry-run sem chamada ao provedor.
- [ ] Realizar piloto live somente após gates completos e aprovação explícita do proprietário.
- [ ] Monitorar bounce, opt-out, reclamações e incidentes; pausar automaticamente ao exceder limites aprovados.

## Critérios globais de aceite

1. Build frontend e backend passam.
2. `prisma validate` e `prisma generate` passam.
3. Sequência completa de migrations passa em banco isolado e em staging.
4. Backup e restore são testados antes de migration de produção.
5. Testes de idempotência, concorrência, proveniência, trilhos e suppression passam.
6. Nenhum segredo aparece em Git, logs ou documentação.
7. Trilho A nunca envia proposta/mensagem pelo Radar.
8. Trilho B permanece desabilitado até F5 e todos os gates.
9. Toda alteração de estado/decisão relevante tem trilha de auditoria.
10. Deploy de produção exige aprovação explícita e validação do artefato imutável.

## Estado atual conhecido

- PR #10 foi mesclado em `main` em 30/12/2026.
- Schema e migration da fundação Radar estão versionados.
- A presença de modelos Prisma não significa que os fluxos de negócio estejam implementados.
- Na última auditoria operacional documentada, o projeto Docker do Kadu Freelancer OS possuía somente o container frontend Nginx antigo; o projeto `kadudev-crm` e seu banco `kadu_crm` eram separados.
- A imagem full-stack referenciada no Compose precisa ser reconciliada com o commit validado mais recente antes de qualquer deploy.
- Nenhuma migration, mudança de DNS ou deploy de produção é autorizado por este roadmap.
