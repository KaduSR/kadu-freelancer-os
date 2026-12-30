# Kadu Radar — contratos de workflows n8n

## Princípios
- Workflows versionados e exportáveis.
- Nenhum workflow envia proposta ou mensagem a marketplace.
- Ingestão idempotente e SourceSyncRun por execução.
- Tokens em Credentials do n8n, nunca em nodes Set/Code ou Git.
- Cada fonte tem workflow/subworkflow isolado e limite próprio.
- Falhas 401/403 pausam conector; 429 respeita Retry-After; 5xx usa backoff limitado.
- Não ligar Schedule Trigger antes de a fonte estar ACTIVE e autorizada.

## WF-RADAR-01 — Ingestão
Trigger manual inicialmente; schedule somente após gate de autorização.
1. Criar SourceSyncRun.
2. Verificar estado do conector.
3. Buscar página limitada.
4. Normalizar e validar contrato.
5. Deduplicar por platform + externalId; fallback dedupeKey.
6. Aplicar pré-filtros sem LLM.
7. Enviar candidatos para scoring.
8. Upsert preservando decisão humana.
9. Fechar SourceSyncRun com contagens, duração e custo.
10. Alertar falhas.

## WF-RADAR-02 — Scoring
Entrada: opportunityId + scoringProfileVersion.
Saída JSON: fitScore, confidence, reason, risk, tags, estimatedHours, impliedHourlyRate, budgetType, scoringVersion.
Persistir histórico antes de atualizar score atual. Erro de parsing não pode virar score zero silenciosamente.

## WF-RADAR-03 — Digest
Executar após haver dados. Ordenar por score, confiança, recência e valor estimado. Enviar título, plataforma, score, confiança, motivo e URL. Digest não altera status.

## WF-RADAR-04 — Calibração supervisionada
Recuperar decisões humanas e scores versionados; medir precisão; propor alteração; comparar offline; gravar CalibrationRun PROPOSED; aguardar aprovação humana; publicar versão. O modelo nunca publica seu próprio prompt em produção.

## WF-RADAR-05 — Monitor financeiro
Ler Payments recebidos com receivedAt. Calcular bruto, taxas e líquido por moeda. Contratos e invoices pendentes não contam como caixa recebido.

## Contrato API proposto
- POST /api/radar/v1/ingestions
- POST /api/radar/v1/opportunities:upsert
- POST /api/radar/v1/opportunities/:id/score
- GET /api/radar/v1/opportunities
- POST /api/radar/v1/opportunities/:id/decision
- GET /api/radar/v1/metrics
- GET /api/radar/v1/sources
- PATCH /api/radar/v1/sources/:id

Os endpoints ainda precisam ser implementados na API Express existente, com Zod, autenticação de serviço, rate limit e auditoria. Este documento define contrato, não afirma implementação.
