# Kadu Radar — contratos n8n

## Regras globais
- Versionar e exportar workflows.
- Tokens em Credentials/secrets, nunca em nodes ou Git.
- Ingestão idempotente e SourceSyncRun.
- Nenhum envio automático em Trilho A.
- Trilho B não envia antes de F5 e dos gates do PRD 1.2.
- Backend é autoridade final para trilho, suppression, elegibilidade, cap e kill switch.

## WF-RADAR-01 — Ingestão
Trigger manual inicialmente. Verificar fonte autorizada, abrir SourceSyncRun, buscar página limitada, normalizar, validar, deduplicar, pré-filtrar, pontuar, upsert sem sobrescrever decisão humana e fechar execução com métricas.

## WF-RADAR-02 — Scoring
Saída validada: fitScore, confidence, reason, risk, tags, estimatedHours, impliedHourlyRate, budgetType, scoringVersion. Persistir histórico. Erro de parsing não vira score zero.

## WF-RADAR-03 — Digest
Digest de oportunidades com score, confiança, origem, razão e URL. Não altera status nem envia mensagens a marketplaces.

## WF-RADAR-04 — Calibração
Avaliar histórico, propor alteração, comparar offline e exigir aprovação humana. Não publicar prompt automaticamente.

## WF-RADAR-05 — Monitor financeiro
Contar pagamentos recebidos; separar contratado, faturado, recebido bruto e líquido.

## WF-RADAR-08 — Autonomous Outreach (F5, desabilitado até homologação)
Somente DIRECT/INBOUND. Revalidar originChannel no backend, outreachEnabled, elegibilidade legal, suppression, janela, cap, máximo de toques e kill switch. Dry-run é o modo inicial. Live mode só após aprovação explícita e idempotency key. Não enviar a PLATFORM.

## WF-RADAR-09 — Response Detection (F5)
Webhooks assinados/replay-protected ou mailbox/provider autorizado. Deduplicar evento. Opt-out e hard bounce criam suppression global imediata. Resposta positiva notifica Kadu; reunião/negociação exige confirmação humana. Ambígua vai para revisão.

## API
Os endpoints definitivos serão definidos após crm-audit.md. Não criar endpoints paralelos antes de mapear Prospect/Contact/ProspectActivity e autenticação atual.
