# Kadu Radar — arquitetura de fundação

Versão: 1.0.0 | Estado: Foundation | Produto hospedeiro: Kadu Freelancer OS
Meta: €15.000 brutos recebidos até 20/08/2027.

## Objetivo
Adicionar inteligência de prospecção freelance ao Kadu Freelancer OS sem criar outro CRM. O Radar identifica oportunidades por meios permitidos, normaliza dados, calcula aderência explicável, registra decisões humanas e acompanha propostas, projetos, faturas e recebimentos.

## Stack existente a preservar
- Frontend: React 19 + TypeScript + Vite.
- API: Node.js + Express.
- ORM: Prisma.
- Banco: PostgreSQL.
- Proxy/TLS: Traefik.
- Orquestração: n8n existente.
- Agente: Hermes via MCP privado.
- Repositório: KaduSR/kadu-freelancer-os.
- Workspace: freelancer.kadudev.com.

O Kadu OS já possui Opportunity, Proposal, Company, Contact, Prospect, ProspectActivity, ImportBatch, Notification e AgentEvent. A fundação estende essas entidades.

## Contextos de domínio
1. Opportunity Intelligence: entrada, normalização, deduplicação, classificação e histórico de score.
2. Source Management: método, autorização, limites, última sincronização e falhas por fonte.
3. Human Review: aprovar, descartar e adiar são decisões exclusivas do proprietário.
4. Commercial Pipeline: Proposal mantém rascunho, revisão, aprovação e envio manual. Project, Invoice e Payment registram execução e caixa.
5. Scoring Governance: cada score tem versão, confiança, motivo, risco e histórico; publicação de pesos exige avaliação offline e aprovação humana.

## Fluxo de dados
1. Conector autorizado ou entrada manual/importação produz payload bruto.
2. Normalizador valida e converte para contrato canônico.
3. Deduplicação usa platform + externalId; fallback dedupeKey determinístico.
4. Pré-filtro barato reduz chamadas de IA.
5. Scorer produz JSON validado.
6. Persistência idempotente cria histórico de score.
7. UI apresenta ranking e justificativa.
8. Decisão humana cria histórico de estado.
9. Proposta é revisada e enviada manualmente.
10. Project, Invoice e Payment alimentam métricas.

## Scoring
Score 0–100, explicável. Pesos iniciais: fit técnico 35%; economia/esforço 25%; qualidade do cliente 15%; clareza 15%; recorrência/valor estratégico 10%.
Saída: fitScore, confidence, reason, risk, tags, estimatedHours, impliedHourlyRate, budgetType, scoringVersion.
Não inventar orçamento, senioridade, rating, contratações ou horas. Ausência de dados reduz confiança. O perfil de skills/serviços deve ser configurável e versionado, sem declarar experiência não comprovada.

## Idempotência e proteção de decisões
- Identidade primária: (platform, externalId).
- Fallback: dedupeKey calculado por URL normalizada ou plataforma/título/cliente.
- Upsert preserva status, decision fields e histórico humano.
- Atualização de score não sobrescreve resultado de versão mais recente.
- Toda sincronização gera SourceSyncRun, inclusive erro ou zero resultados.

## Estados
Compatibilidade com os estados atuais: Nova, Em análise, Negociação, Ganho, Perdido. A camada Radar introduz decisões Adiada e Descartada quando o backend estiver preparado. Transições validadas no servidor e registradas. Não aceitar strings livres.

## Métricas financeiras
Separar receita contratada, faturada, recebida bruta e recebida líquida. A meta principal conta pagamentos efetivamente recebidos em bruto. Pipeline ponderado é previsão, não receita. Manter moeda original e taxa de conversão com data/origem quando consolidar EUR.

## Integrações e limites
n8n chama API interna com token de serviço. Hermes usa MCP allowlisted. Agentes não recebem SQL direto, credenciais de marketplaces ou capacidade de envio externo.

## Não objetivos
Envio automático; cookies/senhas de marketplaces; scraping genérico autenticado; CRM separado; emissão fiscal automática; multitenancy; ativação de conectores sem autorização.

## Operação
Logs estruturados sem segredos, timeout, retry com backoff, limite por fonte, circuit breaker e controle de custos. Redis somente se volume justificar worker dedicado. Backup e teste de restauração antes de migration de produção.
