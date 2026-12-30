# Kadu Radar — política de fontes e conectores

## Princípio
Disponibilidade técnica de scraper/API não equivale a autorização. Cada fonte exige método aprovado, escopo, limites e revisão dos termos. Padrão inicial: manual/importação.

## Matriz de ativação
| Fonte | Estado inicial | Método da fundação | Gate para automação |
|---|---|---|---|
| Workana | Manual | Cadastro/importação legítima | Autorização escrita para método/campos ou API aprovada |
| 99Freelas | Manual | Cadastro/importação legítima | Confirmação formal dos termos aplicáveis |
| Upwork | Pendente | Manual; API em escopos aprovados | OAuth e aprovação oficial |
| Freelancer.com | Manual | Manual/importação | Permissão expressa documentada |
| Malt | Manual | Manual/importação | API/parceria ou autorização documentada |

Não reutilizar cookies, credenciais de browser ou tokens pessoais copiados. Não disfarçar user-agent, contornar CAPTCHA, rate limits, paywalls ou mecanismos de acesso.

## Contrato de conector
Cada conector deve implementar sourceId, connectorVersion, capabilities, healthCheck, fetchPage(cursor, since, limit), normalize(raw), rate-limit state e redaction de dados sensíveis. Aplicar timeout, retry com backoff e pausa em 401/403/429. Registrar SourceSyncRun.

## Estados
MANUAL, PENDING_REVIEW, AUTHORIZED, ACTIVE, PAUSED, BLOCKED, ERROR. Só AUTHORIZED pode avançar para ACTIVE. Guardar evidência, responsável, data de revisão e escopo.

## Importação
CSV/JSON existente é o fallback inicial. Validar origem, URL, título e descrição; apresentar prévia; detectar duplicidade; exigir confirmação. Coletar somente dados necessários à triagem.
