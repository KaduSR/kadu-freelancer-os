# PRD 1.2 — Kadu Radar
Versão: 1.2 | Data: 30/12/2026  
Produto: Kadu Freelancer OS | Responsável: Kadu Ribeiro  
Meta: €15.000 de receita bruta efetivamente recebida até 20/08/2027.

## 1. Objetivo e decisões oficiais

Kadu Radar é um módulo de inteligência comercial integrado ao Kadu Freelancer OS. Não cria CRM paralelo. O PostgreSQL do Kadu OS é a fonte da verdade para oportunidades, prospecção, decisões, propostas, projetos e recebimentos.

Decisões:
- Trilho A: oportunidades originadas em plataformas freelance. Coleta somente por método permitido, scoring automático e triagem humana. Propostas e mensagens são enviadas manualmente pelo proprietário dentro da plataforma.
- Trilho B: oportunidades originadas fora das plataformas, incluindo prospecção B2B direta e inbound. Outreach por e-mail poderá ser automatizado apenas após F5 e após todos os gates de conformidade, segurança e entregabilidade.
- Isolamento inviolável: lead do Trilho A nunca pode ser convertido, copiado ou reenquadrado como Trilho B para contatar o cliente fora da plataforma.
- Todas as decisões, classificações, mudanças de estado e ações de outreach precisam de auditoria.
- Nenhuma migração ou alteração de produção sem validação em staging e aprovação explícita.
- Domínio: avaliar a utilização do domínio existente kadudev.com e sua infraestrutura de e-mail. Não comprar nem ativar domínio novo nesta fase.

## 2. Dois trilhos

| Dimensão | Trilho A — Plataformas | Trilho B — Direct/Inbound |
|---|---|---|
| Origem | Workana, 99Freelas, Upwork, Freelancer.com, Malt | Job boards públicos, comunidades, diretórios B2B e inbound |
| Coleta | Manual/importação ou API/conector autorizado | APIs, RSS/feeds públicos, diretórios com uso permitido e formulário próprio |
| Scoring | Automático | Automático |
| Outreach | Proibido pelo Radar; envio manual pelo proprietário na plataforma | Automação de e-mail somente após F5 e homologação |
| Follow-up | Manual na plataforma | Até 3 toques, sujeito à política legal e de supressão |
| Escrita externa | Nenhuma pelo Radar | E-mail por provedor dedicado autorizado |
| Decisão humana | Obrigatória antes de enviar proposta | Respostas ambíguas, negociação e fechamento exigem intervenção humana |

## 3.1 Modelo de dois trilhos

### Trilho A — Plataformas
Fontes: Workana, 99Freelas, Upwork, Freelancer.com e Malt. O Radar pode coletar, normalizar, deduplicar, classificar e recomendar. Não envia propostas, mensagens ou follow-ups. O proprietário abre a plataforma e realiza a ação manualmente.

### Trilho B — Fora das plataformas
Fontes: job boards públicos, comunidades, diretórios B2B, sinais de negócio e inbound de kadudev.com. O Radar pode classificar e preparar oportunidades. A execução de outreach autônomo fica adiada para F5. Até lá, qualquer contato é manual e sujeito a revisão.

## 3.2 Isolamento de trilho

Campos de domínio planejados:
- `originChannel`: `PLATFORM` | `DIRECT` | `INBOUND`.
- `outreachEnabled`: boolean, default false.
- `outreachTouches`: integer, default 0.

Regras:
1. `PLATFORM` implica `outreachEnabled=false`; não permitir alteração para true.
2. A API deve bloquear envio para oportunidade/lead com origem PLATFORM, mesmo se n8n ou UI enviar payload adulterado.
3. Origin channel é imutável após criação, salvo procedimento administrativo auditado para corrigir erro de classificação. Nunca pode ser alterado de PLATFORM para DIRECT/INBOUND para contornar termos.
4. UI apresenta selo de trilho. Ações de outreach ficam ocultas/desabilitadas no Trilho A.
5. Importações precisam declarar origem e manter proveniência verificável.
6. O WF-08 e o provedor de e-mail devem validar o trilho novamente imediatamente antes do envio.

## 3.3 Fontes do Trilho B

Fontes candidatas, cada uma sujeita à validação de termos, licença, privacidade, limites e método:
- RemoteOK, Remotive e We Work Remotely via feeds/APIs públicas, quando permitidos.
- Hacker News (Who is hiring / Seeking freelancer) via API pública.
- Reddit via API oficial e dentro das regras aplicáveis.
- Wellfound, LaraJobs e Python Job Board, apenas por métodos autorizados.
- Product Hunt como sinal de descoberta, não como autorização automática para contato.
- Serper/Google Maps APIs para descoberta B2B, respeitando licença e políticas de uso.
- Crunchbase/Dealroom apenas com plano, licença e escopo compatíveis.
- Apify somente para atores/fontes cujo uso seja permitido e documentado.
- LinkedIn: não usar scraping; excluir da automação até existir integração oficial/autorização específica.
- Inbound próprio: formulário em kadudev.com, newsletter/conteúdo com captura consentida e contatos iniciados pelo interessado.

A existência de endpoint ou actor não significa permissão para coletar, armazenar ou usar dados para marketing.

## 3.4 Infraestrutura de e-mail e domínio

Decisão atual: avaliar o domínio existente `kadudev.com`; não adquirir domínio separado na F0–F4.

Antes de qualquer envio:
- Auditar DNS e provedor atual, incluindo SPF, DKIM, DMARC, MX, alinhamento de domínio e reputação.
- Não criar segundo SPF; consolidar mecanismos em um único registro.
- Não alterar registros existentes sem inventário, backup e janela de mudança.
- PTR/rDNS depende do IP e provedor de envio; confirmar responsabilidade com o fornecedor.
- Avaliar subdomínio de envio dedicado (ex.: `outreach.kadudev.com`) como opção técnica, sem presumir que já esteja configurado.
- Configurar autenticação e alinhamento SPF/DKIM/DMARC com política inicial compatível com o tráfego legítimo existente; endurecer para quarantine/reject após monitoramento e validação.
- Usar provedor de e-mail transacional/outreach com contrato, DPA, supressão, webhooks e limites apropriados. Instantly/Smartlead são candidatos, não decisões de compra.
- Não usar Gmail pessoal nem rotacionar caixas para contornar limites/reputação.
- Não usar warmup artificial baseado em mensagens enganosas ou engajamento simulado.
- Limites de volume serão definidos após revisão legal e teste de entregabilidade; números de 10–50/dia não são autorização nem meta automática.

Formato inicial: texto simples, sem anexos e com personalização factual. Não usar links/imagens no primeiro toque como padrão conservador; incluir identificação do remetente e mecanismo de oposição/opt-out válido conforme a legislação aplicável.

## 3.5 Conformidade — GDPR, ePrivacy, Portugal e Brasil

Não assumir que legítimo interesse, por si só, autoriza e-mail frio. A base legal para tratar dados e a permissão para enviar marketing eletrônico são análises distintas. Regras variam conforme país, destinatário, tipo de endereço, relação prévia e natureza da mensagem.

Antes de ativar outreach:
- Documentar país do destinatário, categoria do destinatário (pessoa singular, profissional individual, pessoa coletiva), origem do dado e finalidade.
- Realizar avaliação de legítimo interesse (LIA) quando essa for a base de tratamento aplicável, com necessidade, proporcionalidade e expectativa razoável.
- Verificar regras nacionais de ePrivacy/marketing eletrônico e legislação local. Em Portugal, validar Lei 41/2004 e alterações aplicáveis, além do RGPD; não tratar o DL 46/2012 como autorização geral de cold email.
- No Brasil, validar LGPD, finalidade, necessidade, transparência, legítimo interesse quando cabível e direitos do titular.
- Não presumir que endereços genéricos de função (info@, contacto@, hello@) eliminam obrigações legais.
- Não comprar listas, não coletar dados sensíveis e não inferir dados pessoais.
- Informar identidade do remetente, finalidade e forma simples de oposição.
- Registrar base legal e justificativa por destinatário/lead, origem e data de coleta.
- Manter suppression list central e permanente conforme necessidade de respeitar opt-out; guardar apenas os dados mínimos necessários para impedir novo contato.
- Processar opt-out imediatamente e antes de qualquer novo envio.
- Definir política de retenção por categoria, com prazo justificado e revisão; 24 meses é hipótese de trabalho, não regra universal.
- Formalizar contratos/DPA com fornecedores e avaliar transferências internacionais.
- Submeter política e sequência a revisão jurídica qualificada antes de ativar envios para Portugal/UE ou Brasil.

## 3.6 Guardrails obrigatórios do Trilho B

| Guardrail | Regra |
|---|---|
| Isolamento | Backend e workflow bloqueiam originChannel=PLATFORM |
| Default deny | outreachEnabled=false até habilitação explícita e elegibilidade validada |
| Cap diário | Configuração por mailbox e limite global; hard stop |
| Suppression | Verificação transacional antes do envio |
| Opt-out | Webhook/entrada autenticada cria supressão e bloqueia novos envios |
| Máximo de toques | Até 3 mensagens por sequência, apenas se legalmente permitido |
| Kill switch | OUTREACH_ENABLED=false interrompe imediatamente novos envios |
| Dry-run | F5 começa com dry_run=true; nenhuma mensagem sai externamente |
| Auditoria | outreach log com lead, origem, base legal, conteúdo/template, provedor, mailbox e timestamps |
| Custo | Limite de gasto de IA e provedor; hard stop ao exceder |
| Respostas | Mensagens ambíguas não são classificadas automaticamente como positivas |
| Bounce | Hard bounce suprime; soft bounce segue política limitada e nunca gera repetição agressiva |
| Segurança | Segredos apenas no secret store/credentials; webhooks assinados e replay protection |

## 3.7 Workflows adicionais — somente F5

### WF-08 — Autonomous Outreach (Trilho B)
Trigger periódico, desabilitado até F5 e homologação:
1. Buscar somente originChannel DIRECT/INBOUND, outreachEnabled=true e status elegível.
2. Revalidar origem, elegibilidade legal, país, consentimento/base legal, supressão e dados mínimos.
3. Aplicar cap diário global e por mailbox, sequência máxima, janela local e kill switch.
4. Em dry-run, criar rascunho auditável no CRM e não chamar o provedor.
5. Em live mode, gerar mensagem factual, validar conteúdo e política, e solicitar envio ao provedor aprovado.
6. Persistir resultado e conteúdo efetivamente enviado no log.
7. Atualizar estado para CONTACTED somente após confirmação idempotente do provedor.
8. Em erro/timeout, não repetir cegamente; consultar estado de entrega pelo idempotency key.

### WF-09 — Response Detection (Trilho B)
1. Receber webhook assinado ou consultar mailbox/provedor autorizado.
2. Deduplicar por message/provider ID e validar assinatura.
3. Opt-out/objeção inequívoca: criar suppression e bloquear imediatamente.
4. Hard bounce: suppression por endereço inválido.
5. Resposta positiva inequívoca: sinalizar como resposta e notificar Kadu; reunião/negociação só após confirmação humana.
6. Resposta ambígua ou negativa sem opt-out: colocar em revisão; não gerar follow-up automático.
7. Atualizar outreach log e ProspectActivity com referência do evento.

## 3.8 Modelo de dados adicional

O modelo canônico deve ser decidido após crm-audit.md. Não criar tabelas duplicadas se Prospect, Contact, ProspectActivity, Proposal ou estruturas equivalentes já atenderem ao requisito.

Campos conceituais:
- originChannel: PLATFORM | DIRECT | INBOUND.
- outreachEnabled: boolean default false.
- outreachTouches: integer default 0.
- legalBasis: enum/string controlada; legalBasisEvidence, jurisdiction, sourceUrl, collectedAt, eligibilityReviewedAt.
- suppression: email normalizado/hash, motivo, origem, timestamp, escopo, status e referência de auditoria.
- outreach log: prospect/lead, canal, provedor, mailbox, message/provider ID, subject, conteúdo/template version, base legal, origem, status de entrega, sentAt, responseAt, responseType e idempotency key.

A suppression deve ser única por identidade normalizada e aplicada globalmente a todos os leads que utilizem o mesmo endereço. Não apagar a evidência mínima de opt-out ao excluir um lead.

## 3.9 Impacto na meta

Mix orientativo, não compromisso:
- Trilho A: cerca de 40% da receita.
- Trilho B: cerca de 60% da receita.

O mix será revisto com base em receita recebida, taxa de fechamento, margem, recorrência e custo de aquisição. Não contabilizar volume de leads, propostas ou contratos não pagos como receita realizada.

## 4. Escopo funcional e fases

F0: auditoria CRM, arquitetura, dados, segurança, API e política de fontes.  
F1: Radar manual assistido e scoring explicável.  
F2: conectores autorizados e digest.  
F3: projetos, invoices, payments e dashboard financeiro.  
F4: calibração supervisionada, monitoramento e otimização do Trilho A. Trilho B não envia e-mails.  
F5: expansão B2B do Trilho B, avaliação de domínio/e-mail, WF-08/WF-09 em dry-run, revisão legal e piloto live somente após todos os gates.

## 5. Métricas

- Receita bruta recebida acumulada: €15.000 até 20/08/2027.
- Leads coletados e indicados por trilho, separadamente.
- Precisão do scorer e taxa de aprovação humana.
- Propostas enviadas manualmente no Trilho A.
- Trilho B: taxa de resposta alvo ≥8%, bounce alvo ≤2% e opt-out alvo ≤1%, medidos em janelas e amostras significativas.
- Bounce/opt-out acima dos limites: pausar campanha automaticamente e investigar; não otimizar por volume à custa de conformidade.
- Custo por lead, custo por resposta, custo por cliente e receita recebida por trilho.
- Tempo de triagem e tempo até primeira resposta.

## 6. Segurança e auditoria

- Trilho A nunca pode receber outreach do sistema.
- Trilho B só pode enviar após F5 e aprovação do gate de lançamento.
- Kill switch global e por mailbox.
- Dry-run obrigatório no piloto.
- Suppression check obrigatório no backend, no momento do envio.
- Idempotência em todos os eventos e envios.
- Auditoria append-only ou com trilha de alteração, acesso restrito e retenção definida.
- Nenhum agente ou workflow pode alterar originChannel de PLATFORM para DIRECT/INBOUND.
- Nenhum envio automático de proposta em marketplaces.
- Credenciais em secrets/credentials; nunca em Git, prompts ou logs.
- Incidentes, opt-outs, reclamações e falhas de entrega devem ser auditáveis.

## 7. Critérios de aceite

### Trilho A
- Oportunidade de plataforma recebe originChannel PLATFORM.
- outreachEnabled permanece false e não pode ser ativado.
- Backend rejeita tentativa de envio mesmo se a UI/n8n for adulterada.
- Proposta permanece no fluxo humano já existente.

### Trilho B — antes de F5
- Fontes podem ser cadastradas/importadas e pontuadas.
- Não há envio autônomo.
- Origem, proveniência e elegibilidade ficam registradas.

### Trilho B — F5
- Dry-run cria rascunhos sem chamada ao provedor.
- Kill switch bloqueia imediatamente.
- Suppression global bloqueia todo envio.
- Cap diário e máximo de toques são impostos no backend.
- Eventos de resposta e bounce são idempotentes.
- Webhooks são autenticados.
- Auditoria contém o conteúdo e metadados necessários.
- Revisão legal, DNS e entregabilidade documentadas.
- Piloto live aprovado explicitamente pelo proprietário.

## 8. Contratos de API a planejar após auditoria

- GET/POST/PATCH de prospects e oportunidades com originChannel e elegibilidade.
- GET/POST de suppressions, com endpoint de opt-out seguro.
- POST de outreach dry-run e de envio, protegido por serviço e guardrails.
- POST de eventos de entrega/resposta com assinatura e idempotência.
- GET de outreach logs e métricas por trilho.
- Nenhum endpoint permite alterar PLATFORM para DIRECT/INBOUND ou enviar a partir do Trilho A.

Os contratos finais, nomes e persistência serão definidos pelo crm-audit.md antes de alterar o schema.

## 9. Dependências e gates de F5

1. CRM auditado e modelo de dados aprovado.
2. Política jurídica por jurisdição aprovada.
3. Provedor de envio contratado e DPA avaliado.
4. DNS do domínio/subdomínio auditado sem quebrar o e-mail existente.
5. Suppression list e auditoria testadas.
6. Kill switch e limites testados.
7. Dry-run por pelo menos duas semanas operacionais e amostra revisada.
8. Piloto pequeno aprovado explicitamente.
9. Monitoramento e procedimento de incidentes disponíveis.

## 10. Documentação
- architecture.md
- source-policy.md
- n8n-workflows.md
- roadmap-and-acceptance.md
- outreach-policy.md
- crm-audit.md
