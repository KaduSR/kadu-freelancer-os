# Kadu Radar — arquitetura de fundação

Versão: 1.2 | Produto hospedeiro: Kadu Freelancer OS  
Meta: €15.000 brutos efetivamente recebidos até 20/08/2027.

## Objetivo
Módulo de inteligência de prospecção e operação comercial integrado ao Kadu Freelancer OS, sem CRM paralelo.

## Stack existente
- React 19 + TypeScript + Vite.
- Node.js + Express.
- Prisma + PostgreSQL.
- Traefik + TLS.
- n8n para orquestração.
- Hermes via MCP privado.
- Workspace: freelancer.kadudev.com.

## Domínios canônicos
- Opportunity: oportunidades freelance do Trilho A.
- Proposal: proposta de plataforma, revisão e confirmação de envio manual.
- Prospect: lead B2B do Trilho B.
- Company e Contact: empresa e contato.
- ProspectActivity: histórico operacional de interações.
- Project, Invoice e Payment: execução comercial e recebimentos.

Não unificar Opportunity e Prospect numa tabela genérica. Preservar proveniência e pipeline existentes.

## Dois trilhos
A — PLATFORM: coleta permitida, scoring automático e decisão humana. O Radar nunca envia mensagem/proposta.  
B — DIRECT/INBOUND: captação externa e inbound. Outreach autônomo só entra em F5 após homologação legal, técnica, DNS, provedor, suppression, auditoria, kill switch e dry-run.

A origem é imutável após criação, salvo correção administrativa auditada. O backend bloqueia qualquer outreach de PLATFORM; n8n/UI não são fronteiras de segurança suficientes.

## Fluxo
Fonte permitida → normalização → proveniência → deduplicação → pré-filtro → scoring versionado → persistência/histórico → triagem → proposta/projeto/pagamento. Para Trilho B, qualquer envio futuro passa por elegibilidade legal, suppression e guardrails transacionais.

## Scoring
Score 0–100 e confiança. Pesos iniciais: fit técnico 35%, economia/esforço 25%, qualidade cliente 15%, clareza 15%, recorrência 10%. Ausência de dado reduz confiança. Não inventar orçamento, experiência, rating ou horas.

## Governança
- SourceSyncRun por execução.
- Histórico de score e transições.
- Perfis versionados e aprovação humana para publicar nova versão.
- Suppression global e log de outreach para F5.
- Idempotência e auditoria de todos os eventos relevantes.

## Infraestrutura
Reutilizar Postgres/API/Traefik/n8n existentes. Redis somente mediante necessidade comprovada. Backup e restore testado antes de migration.

## Domínio e e-mail
Avaliar kadudev.com existente e seu provedor/DNS. Não comprar novo domínio na F0–F4. Considerar subdomínio de envio somente após auditoria e plano de rollback. Não alterar registros de e-mail existentes sem validação.

## Não objetivos
Envio de propostas em marketplaces; scraping autenticado; contornar ToS/rate limits; ativar outreach antes de F5; criar CRM paralelo; emitir NF automaticamente.
