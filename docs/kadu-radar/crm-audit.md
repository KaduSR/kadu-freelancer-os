# Kadu Radar — CRM Audit (F0)
Data: 30/12/2026  
Repositório analisado: KaduSR/kadu-freelancer-os  
Branch de trabalho: feature/kadu-radar-foundation  
Escopo: leitura do schema Prisma, API Express, contratos e documentação existente.  
Estado: auditoria documental e inspeção operacional read-only do banco `kadu_crm` concluídas parcialmente. O banco foi confirmado como utilizado pelo `kadudev-crm-app-1`; ainda não foi comprovado que seja a fonte de dados oficial do frontend `freelancer.kadudev.com`. Nenhuma migration foi executada.

## 1. Resumo executivo

O Kadu Freelancer OS já possui duas entidades distintas que não devem ser confundidas:
- `Opportunity`: oportunidades freelance provenientes de plataformas e cadastro/importação.
- `Prospect`: prospecção B2B/empresas, relacionada a `Company` e `Contact`.

Também existem `Proposal`, `ProspectActivity`, `ImportBatch`, `AgentEvent` e campos `doNotContact`. A documentação/fundação versionada prevê estruturas adicionais de histórico de scoring/status, fontes e perfis de scoring, Project, Invoice e Payment; porém, essas estruturas não apareceram no snapshot read-only do banco `kadu_crm` recebido em 30/12/2026. É necessário reconciliar a branch e as migrations com o banco antes de considerar esses recursos implantados.

Conclusão: Trilho A deve continuar em Opportunity. Trilho B deve usar Prospect/Company/Contact sempre que possível. Não fundir os dois pipelines em uma tabela genérica sem uma migração de domínio aprovada.

## 2. Inventário de entidades existentes

| Entidade | Evidência no schema | Uso atual / observação |
|---|---|---|
| Opportunity | title, company, platform, budget, fit, skills, status, url, description, dedupeKey | Trilho A; importação e pipeline freelance |
| Proposal | platform, status, content, opportunityId, origin, approvedAt, sentAt, manualSendConfirmed | Central de Propostas com aprovação e envio manual |
| Company | name, domain, website, country, city, segment, dedupeKey | Empresa/conta B2B |
| Contact | companyId, email, phone, doNotContact | Contato da empresa e bloqueio individual |
| Prospect | companyId, contactId, source, sourceExternalId, dedupeKey, status, score, doNotContact | Lead B2B |
| ProspectActivity | prospectId, type, description, payload, createdAt | Histórico de atividade por prospect |
| ImportBatch | fileName, status, previewData, errors, expiresAt | Importação CSV/JSON de oportunidades |
| AgentEvent | source, event, payload, createdAt | Eventos de agentes/Match Engine |
| Session/User | tokenHash, expiresAt, passwordHash | Sessão do proprietário |

## 3. APIs e controles observados

### Integração n8n
Rotas observadas:
- GET /api/integrations/n8n/prospects
- POST /api/integrations/n8n/prospects
- POST /api/integrations/n8n/prospects/:id/qualification

Proteção observada: Bearer token via N8N_API_TOKEN, rate limit de 120/min. A rota de listagem filtra Prospect.doNotContact=false e inclui Contact.doNotContact. O middleware de origem exclui /api/integrations/n8n/ da verificação Origin porque a autenticação é por token.

### Prospecção B2B
- GET/POST /api/prospects
- PATCH /api/prospects/:id
- POST /api/prospects/:id/opt-out

O opt-out atual atualiza Prospect.doNotContact e Contact.doNotContact quando há contato associado e cria ProspectActivity OPT_OUT. O PATCH bloqueia reativação de Prospect com doNotContact=true.

### Oportunidades freelance
- GET/POST /api/opportunities
- PATCH/DELETE /api/opportunities/:id
- POST /api/opportunities/:id/analyze

Opportunity usa status strings validados em uma lista limitada no endpoint PATCH. O Match Engine atual grava fit e AgentEvent. O fluxo de propostas é separado e mantém aprovação humana.

### Autenticação
- Sessão de proprietário com cookie HttpOnly/Secure/SameSite=Strict.
- Rotas de integração n8n têm autenticação Bearer separada.
- Há rate limit no login e integração.
- Necessário confirmar configuração de secrets e rotação na Hostinger, não inspecionada nesta auditoria.

## 4. Lacunas para PRD 1.2

### Críticas antes de F5
1. Não existe campo originChannel explícito em Opportunity/Prospect.
2. Não existe outreachEnabled nem contador de toques.
3. Não existe suppression list global por endereço; doNotContact é por Prospect e Contact.
4. Não existe outreach log estruturado com base legal, conteúdo enviado, mailbox/provedor, message ID, idempotency key e eventos de entrega.
5. Não existe validação de elegibilidade por jurisdição, categoria do destinatário, fonte e base legal.
6. Não existe endpoint de envio de e-mail; não implementar até F5.
7. Não existe confirmação de provedor/DNS/domínio/reputação.
8. As atividades atuais são úteis como histórico, mas não substituem log imutável e pesquisável de envio.

### Lacunas de governança
- Strings de status/source não são enums Prisma; normalização e validação precisam ser centralizadas.
- Não há trilha universal de alteração de origem.
- Não há evidência de testes de corrida para opt-out simultâneo a envio.
- Não há idempotência de eventos de provedor.
- O opt-out por Prospect/Contact não comprova supressão global entre todos os registros que compartilham o mesmo e-mail.
- Não há política de retenção e anonimização formalizada.
- A classificação de resposta não deve avançar automaticamente para reunião/negociação.

## 5. Mapeamento recomendado dos trilhos

| Conceito PRD | Entidade canônica |
|---|---|
| Lead de plataforma / Trilho A | Opportunity |
| Proposta em plataforma | Proposal vinculada a Opportunity |
| Lead B2B / Trilho B | Prospect |
| Empresa B2B | Company |
| Pessoa/endereço de contato | Contact |
| Histórico de interação B2B | ProspectActivity |
| Auditoria de scoring de oportunidade | OpportunityScoreHistory |
| Auditoria de estado de oportunidade | OpportunityStatusHistory |
| Execução de conector | SourceSyncRun |
| Projeto/contrato | Project |
| Fatura | Invoice |
| Recebimento | Payment |

Não adicionar originChannel genérico a todas as entidades sem necessidade. Em Opportunity, PLATFORM deve ser invariável para os registros de marketplace. Em Prospect, origem deve ser validada e mapeada para DIRECT ou INBOUND; não aceitar origem de plataforma nesse modelo. A proveniência original deve ser preservada.

## 6. Desenho de dados proposto — pendente de aprovação

### Em Prospect
- originChannel enum/string controlada DIRECT | INBOUND (default conforme source validada; nunca PLATFORM).
- outreachEnabled Boolean default false.
- outreachTouches Int default 0.
- legalBasis, legalBasisEvidence, jurisdiction, recipientType, sourceUrl, collectedAt, eligibilityReviewedAt.
- consentAt/consentSource quando consentimento for a base aplicável.

### Em Opportunity
- originChannel fixo PLATFORM ou derivado de platform; não habilitar outreach.
- outreachEnabled não deve ser necessário se a API negar por entidade/origem; se existir para UI/consulta, default false e constraint de proteção.

### Supressão
Criar entidade global de suppression somente após confirmar ausência de mecanismo equivalente. Unicidade por endereço normalizado/hash; motivo controlado (OPT_OUT, COMPLAINT, HARD_BOUNCE, MANUAL), timestamp, origem e referência. Não depender só de Contact.doNotContact.

### OutreachEvent/OutreachLog
Criar registro auditável de tentativas, bloqueios e envios. Guardar idempotency key, provider message ID, conteúdo/template version, provedor, mailbox, base legal e estado. Não armazenar credenciais. Considerar append-only e restringir updates.

## 7. Riscos encontrados na fundação Prisma atual

- A documentação da fundação prevê índice único composto `Opportunity(platform, externalId)`; o snapshot real recebido não apresenta a coluna `externalId`. Confirmar a migration correspondente e sua aplicabilidade antes de qualquer execução.
- O banco `kadu_crm` registra quatro migrations aplicadas; reconciliar os nomes e arquivos exatos com a migration history versionada na branch.
- `Project`, `Invoice`, `Payment`, `OpportunityScoreHistory`, `OpportunityStatusHistory` e estruturas de fontes não aparecem no snapshot do banco `kadu_crm`; não assumir que foram implantados.
- O código/modelo documentado utiliza status e source como strings; não converter para enum sem mapear valores persistidos. As tabelas comerciais consultadas estavam vazias, portanto ainda não há valores operacionais para validar nesses seis domínios.
- `Prospect` e `Contact` possuem `doNotContact`; como ambas as tabelas estavam vazias, não foi possível testar divergências ou o comportamento real de opt-out. A supressão global continua não comprovada.

## 8. Plano de auditoria de dados em staging

Antes de qualquer migration:
1. Confirmar backup recente e restore testado.
2. Obter schema real e migration status com acesso read-only.
3. Inventariar contagem e distribuição de Opportunity, Proposal, Company, Contact e Prospect.
4. Verificar duplicidades de Opportunity(platform, externalId) para registros não nulos.
5. Verificar duplicidades de e-mail após normalização.
6. Verificar Prospect/Contact com doNotContact divergente.
7. Identificar valores reais de status, platform e source.
8. Verificar existência de tabelas equivalentes a Project, Invoice, Payment, suppression e outreach log.
9. Confirmar se API e banco de produção correspondem ao commit e migration history esperados.
10. Produzir plano de migration/rollback e aprovar antes de escrita.

Não executar SELECTs de dados pessoais em ambiente não autorizado; usar contagens e hashes/relatórios minimizados.

## 9. Testes obrigatórios

- Opportunity PLATFORM não pode ativar outreach.
- Prospect DIRECT/INBOUND nasce outreachEnabled=false.
- Tentativa de mudar PLATFORM para DIRECT/INBOUND é rejeitada.
- Suppression global impede envio a todos os leads que compartilham o endereço.
- Opt-out concorrente com envio falha fechado.
- Duas execuções do workflow com mesma idempotency key não enviam duas mensagens.
- Cap diário global e por mailbox não excede limite.
- Kill switch bloqueia envio no backend, mesmo que n8n continue rodando.
- Falha na consulta de suppression ou auditoria impede envio.
- Evento duplicado de webhook não cria atividades duplicadas.
- Resposta ambígua não avança automaticamente para reunião.
- Conteúdo efetivamente enviado e metadados auditáveis são preservados.

## 10. Segurança e operação

O middleware atual protege rotas n8n com token Bearer e rate limit, mas o futuro envio precisa de credencial/escopo separado, rotação e autorização restrita. Não reutilizar N8N_API_TOKEN como credencial do provedor de e-mail.

Webhooks devem validar assinatura, timestamp, replay window e idempotency key. Kill switch deve existir no backend e ser independente do estado do workflow. Falhas são fail-closed.

## 11. Resultado da primeira tentativa de auditoria operacional — 30/12/2026

**Nota histórica:** esta seção registra a primeira tentativa, anterior à inspeção read-only fornecida posteriormente. Os bloqueios descritos aqui foram parcialmente superados; consultar as seções 13 e 14 para as evidências atualizadas.

Foram realizadas apenas consultas de inventário, sem escrita:

- A integração Supabase retornou três projetos: `CoinKids`, `NexusCRM` e `kadudev`.
- Os três projetos retornaram status `INACTIVE`; nenhum estava disponível para consultas de schema ou migration history.
- A listagem de websites Hostinger filtrada por `kadudev.com` e `crm.kadudev.com` retornou zero resultados.
- A API Hostinger consultada lista websites de hosting compartilhado/CloudLinux/Builder/Horizons; esse resultado não comprova ausência de VPS, Docker ou banco PostgreSQL em VPS.
- Não foi localizada, pelas integrações disponíveis nesta sessão, uma conexão autorizada e ativa ao PostgreSQL do Kadu Freelancer OS.

**Classificação:** bloqueado por falta de acesso operacional confirmado. Não confundir este resultado com auditoria de banco concluída.

### Evidências não obtidas
- Schema real e constraints do PostgreSQL de produção/staging.
- Migration history aplicada no banco.
- Contagens, duplicidades e divergências de dados.
- Backup recente e teste de restore.
- Secrets/runtime da VPS e correspondência entre aplicação e banco.

### Próximo requisito para concluir F0
Disponibilizar um canal read-only para o PostgreSQL que atende o Kadu Freelancer OS, preferencialmente uma credencial temporária de leitura restrita ao schema necessário ou um dump de schema sem dados pessoais. Alternativamente, fornecer acesso autorizado à VPS para identificar o serviço/container e executar consultas estritamente read-only. Não compartilhar senha, token ou connection string em texto no chat.

## 12. Estado da auditoria — avaliação inicial, substituída parcialmente

A avaliação desta seção antecedeu a entrega do inventário e das consultas read-only da VPS. O estado atualizado encontra-se nas seções 13 e 14. A auditoria operacional não está totalmente concluída: o banco `kadu_crm` foi inspecionado, mas ainda falta comprovar que ele é a fonte de dados oficial do Kadu Freelancer OS e reconciliar sua migration history com a branch.

Nenhuma migration, alteração de schema, deploy, alteração DNS ou ativação de workflow foi executada.


## 13. Complemento de auditoria Hostinger VPS — 30/12/2026

Após autorização expressa do proprietário para uso da integração Hostinger, foram executadas consultas read-only à VPS:

- VPS identificada: `srv1767777.hstgr.cloud`, ID interno Hostinger `1767777`, estado `running`, plano KVM 2, Ubuntu 24.04 com Docker e Traefik.
- Projeto Docker `kadu-freelancer-os`: container `kadu-freelancer-os-freelancer-web-1`, imagem `ghcr.io/kadusr/kadu-freelancer-os:frontend-1be62d1055a152a1e69920f35570dd0864dcfa79`, estado healthy. Nenhum serviço PostgreSQL aparece no inventário deste projeto.
- Projeto Docker `kadudev-crm`: container `kadudev-crm-app-1` (healthy) e `kadudev-crm-db-1` (healthy), imagem `postgres:17-alpine`, porta interna 5432.
- Projeto Docker `kadudev-n8n`: container `kadudev-n8n-postgres-1` (healthy), imagem `postgres:18`, porta interna 5432, além dos containers n8n e runner.
- No inventário inicial, `kadudev-crm` e `kadudev-n8n` foram identificados como bancos candidatos. A inspeção posterior confirmou que `kadudev-crm-app-1` conecta ao serviço `db` do projeto `kadudev-crm`, banco `kadu_crm`. Isso comprova a ligação CRM app → banco, mas não comprova que `kadu_crm` seja a fonte oficial do frontend `freelancer.kadudev.com`.
- A consulta de detalhes do projeto Docker via `vps_docker_get` não retornou conteúdo utilizável nesta sessão. O inventário de containers não expõe variáveis de ambiente nem a URL de conexão.
- A integração Hostinger disponível não oferece execução de shell/SQL em VPS Linux genérica. A operação `hosting_shell_run` é exclusiva de contas Shared/Cloud hosting e não se aplica à VPS Docker identificada.

**Resultado:** infraestrutura identificada; banco de dados da aplicação ainda não vinculado com evidência técnica. Não executar SQL em `kadudev-crm-db-1` ou `kadudev-n8n-postgres-1` por suposição.

### Limite operacional atual

Para concluir a inspeção de schema e migration history, é necessário um canal de leitura ao PostgreSQL correto. Pode ser:
1. Acesso SSH já autorizado à VPS, com chave privada mantida fora do chat, para executar comandos read-only e obter apenas metadados minimizados; ou
2. Credencial PostgreSQL temporária read-only, restrita ao banco/schema correto e entregue por mecanismo seguro; ou
3. Dump de schema sem dados, incluindo migration history.

Não foi habilitado SSH, adicionada chave, alterada regra de firewall, criado túnel, reiniciado container, lido arquivo `.env` ou executado comando dentro dos containers. Nenhuma senha, token ou connection string foi exibida ou coletada.



## 14. Auditoria read-only do banco kadu_crm — 30/12/2026

A inspeção foi executada pelo proprietário na VPS e compartilhada em formato de saída minimizada. O comando usou BEGIN READ ONLY / transaction_read_only = on; não houve escrita no banco.

### 14.1 Vínculo operacional confirmado e limite

- O container kadudev-crm-app-1 conecta ao host Docker db, porta 5432, banco kadu_crm.
- db é o alias do container kadudev-crm-db-1 na rede privada kadudev-crm_data.
- A rede kadudev-crm_data contém apenas app e banco.
- O frontend freelancer.kadudev.com continua identificado como Nginx estático, sem proxy/API no bundle conforme inventário fornecido.
- Portanto, a ligação CRM app → kadu_crm está confirmada; a relação desse banco com a aplicação freelancer ainda não está confirmada.

### 14.2 Migration history

Foram reportadas quatro migrations aplicadas em 28/12/2026, sem registro de reversão:
- init
- opportunity_imports
- proposal_human_approval
- kadudev_prospects

A confirmação desses quatro registros é evidência da migration history do banco consultado. Ainda falta comparar os nomes completos, timestamps e conteúdo/checksum com os arquivos versionados na branch e com a imagem que está em execução.

### 14.3 Contagem real de registros

As seis tabelas comerciais consultadas não possuem registros:

| Tabela | Registros |
|---|---:|
| Opportunity | 0 |
| Proposal | 0 |
| Company | 0 |
| Contact | 0 |
| Prospect | 0 |
| ProspectActivity | 0 |

As consultas de agrupamento por plataforma/status, origem/status/temperatura e status/origin de Proposal não retornaram linhas. Isso é consistente com as tabelas vazias e não comprova que as regras de domínio estejam funcionando corretamente.

### 14.4 Integridade e deduplicação

- Divergências entre Prospect.doNotContact e Contact.doNotContact: 0 encontradas; não havia relacionamentos para comparar.
- Grupos de e-mails duplicados após normalização: 0 encontrados; não havia contatos.
- Essas verificações não validam o comportamento de concorrência, a supressão global ou a idempotência. São apenas verificações de estado atual.

### 14.5 Reconciliação com o snapshot do schema

O snapshot read-only apresentou 12 tabelas no schema público: AgentEvent, Company, Contact, ImportBatch, Notification, Opportunity, Proposal, Prospect, ProspectActivity, Session, User e _prisma_migrations.

Não foram encontradas no banco consultado as estruturas documentadas/propostas OpportunityScoreHistory, OpportunityStatusHistory, SourceSyncRun, Project, Invoice, Payment, suppression global ou outreach log. Também não foram encontradas as colunas originChannel, outreachEnabled e outreachTouches nas tabelas comerciais inspecionadas.

### 14.6 Conclusão desta etapa

- **Concluído:** inventário de schema de kadu_crm, quatro migrations aplicadas reportadas, contagens reais das seis tabelas comerciais e verificações minimizadas de divergência/duplicidade.
- **Sem achados de dados nessas seis tabelas:** estão vazias; não há dados comerciais atuais a migrar nelas, segundo as contagens fornecidas.
- **Pendente:** provar que kadu_crm é o banco da aplicação Kadu Freelancer OS; reconciliar a migration history real com os arquivos/commit da branch e a imagem implantada; confirmar backup/restauração; revisar schema Prisma e código em execução.
- **Não autorizado/executado:** nenhuma migration, alteração de schema, escrita de dados, deploy, restart, alteração de DNS ou ativação de workflow.

### 14.7 Próximas ações recomendadas

1. Identificar no código e no artefato implantado qual serviço/backend é responsável pelo domínio freelancer.kadudev.com; não inferir a partir do nome da imagem.
2. Comparar migration names/checksums/SQL aplicados no kadu_crm com o histórico do repositório e a versão do container kadudev-crm-app-1.
3. Confirmar backup recente e procedimento de restore sem executar restauração em produção.
4. Atualizar o Prisma/schema e preparar migrations somente depois da reconciliação e de um staging validado.
5. Manter F5/outreach desativado até implementar e testar isolamento de trilhos, supressão global, audit log, idempotência, kill switch e revisão legal.
