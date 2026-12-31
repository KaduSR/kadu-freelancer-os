# SDD — Kadu Freelancer OS / Kadu Radar

Versão: 1.0 (baseline documental)  
Data: 30/12/2026  
Status: descreve a arquitetura existente e a extensão de domínio versionada; não declara todas as funcionalidades como operacionais.

## 1. Contexto e escopo

Kadu Radar é um módulo do Kadu Freelancer OS, não um CRM paralelo. O produto existente usa React/TypeScript/Vite no frontend e Node.js/Express/Prisma/PostgreSQL no backend. n8n atua como orquestrador. Hermes acessa ferramentas de aplicação via MCP; não deve receber acesso direto ao PostgreSQL.

## 2. Arquitetura observada

```mermaid
flowchart LR
  Owner[Proprietário] --> UI[React + Vite]
  UI --> API[Express API]
  Hermes[Hermes Agent] -->|MCP Streamable HTTP + Bearer| API
  N8N[n8n workflows] -->|API autenticada| API
  API --> Prisma[Prisma Client]
  Prisma --> DB[(PostgreSQL do Kadu OS)]
  API --> Static[Static frontend assets]
```

A topologia de produção precisa ser revalidada. O Compose versionado prevê aplicação full-stack e banco próprio, mas a auditoria operacional anterior registrou apenas um container Nginx frontend antigo no projeto Docker do Kadu OS. O banco `kadu_crm` pertence ao projeto `kadudev-crm` separado.

## 3. Domínio canônico

| Conceito | Modelo Prisma | Responsabilidade |
|---|---|---|
| Usuário proprietário | User / Session | Autenticação e sessão |
| Oportunidade freelance | Opportunity | Trilho A, coleta manual/importação e pipeline |
| Proposta | Proposal | Rascunho, aprovação e confirmação de envio manual |
| Empresa | Company | Conta comercial B2B |
| Contato | Contact | Pessoa/endereço e bloqueio individual |
| Lead B2B | Prospect | Trilho B e qualificação |
| Atividade B2B | ProspectActivity | Histórico de interações |
| Importação | ImportBatch | Prévia, validação e confirmação |
| Evento de agente | AgentEvent | Registro do Match Engine/agentes |
| Histórico de score | OpportunityScoreHistory | Modelo presente no schema; serviço pendente |
| Histórico de status | OpportunityStatusHistory | Modelo presente no schema; serviço pendente |
| Execução de fonte | SourceSyncRun | Modelo presente no schema; conector pendente |
| Projeto | Project | Modelo presente no schema; API/UI pendentes |
| Fatura | Invoice | Modelo presente no schema; API/UI pendentes |
| Pagamento | Payment | Modelo presente no schema; API/UI pendentes |
| Calibração | CalibrationRun | Modelo presente no schema; pipeline offline pendente |
| Fonte Radar | RadarSource | Modelo presente no schema; ciclo de vida pendente |
| Perfil de scoring | ScoringProfile | Modelo presente no schema; serviço de ativação pendente |

Não unificar Opportunity e Prospect sem ADR e migração de domínio aprovados.

## 4. Fronteiras de confiança

- Browser: interface não é autoridade para regras críticas.
- Express: autoridade de autenticação, validação, autorização e regras.
- MCP: interface de ferramentas autenticadas, com allowlist explícita.
- n8n: orquestração; não decide elegibilidade final nem persiste fonte da verdade.
- PostgreSQL: persistência canônica da aplicação.
- Serviços externos: acessados somente por conectores permitidos, com credenciais em secret store.

## 5. Regras de trilho

- Opportunity representa o Trilho A (PLATFORM).
- Prospect/Company/Contact representam o contexto B2B do Trilho B.
- Propostas de marketplaces são aprovadas e enviadas manualmente pelo proprietário na plataforma.
- Nenhum dado PLATFORM pode ser copiado/reclassificado para DIRECT/INBOUND para contatar fora da plataforma.
- O Trilho B não realiza outreach live antes de F5 e aprovação explícita.

A implementação atual não possui ainda a coluna universal `originChannel`, `outreachEnabled` e suppression global descrita no PRD. Isso é uma lacuna identificada, não capacidade já entregue.

## 6. Fluxos principais existentes

### 6.1. Oportunidade e importação
Frontend → API Express → validação/normalização → deduplicação → ImportBatch/Opportunity → confirmação do usuário. Importação CSV/JSON possui prévia e confirmação.

### 6.2. Match Engine
Opportunity → normalização de competências → pontuação determinística → grava `fit`/evento AgentEvent → UI exibe fit. A configuração de competências é fixa no backend, conforme README.

### 6.3. Propostas
Opportunity → Proposal draft → revisão/edição → aprovação humana → registro explícito de envio manual. Hermes não aprova nem envia.

### 6.4. Prospecção B2B
n8n/entrada manual → API autenticada → normalização/deduplicação → Company/Contact/Prospect/ProspectActivity. Opt-out existente é por Prospect/Contact e não substitui suppression global.

## 7. Extensão Radar versionada no schema

A migration `20261230150000_kadu_radar_foundation` prepara campos de orçamento/scoring em Opportunity e tabelas históricas/financeiras/fontes. A presença no schema não demonstra serviços ou endpoints; as rotas de Radar e UI relacionadas continuam no backlog.

## 7.1 Implementação F1 — scoring e histórico

O backend agora disponibiliza os seguintes contratos autenticados por sessão do proprietário:

| Método | Rota | Responsabilidade |
|---|---|---|
| GET | `/api/opportunities` | Lista oportunidades com o último score registrado |
| POST | `/api/opportunities/:id/analyze` | Calcula e persiste score e histórico |
| GET | `/api/opportunities/:id/history` | Retorna até 30 scores e 50 transições de status |
| PATCH | `/api/opportunities/:id` | Atualiza campos permitidos e registra mudança de status |
| GET | `/api/radar/scoring-profiles` | Lista perfis de score |
| POST | `/api/radar/scoring-profiles` | Cria perfil versionado inativo |
| POST | `/api/radar/scoring-profiles/:id/approve` | Desativa o perfil anterior e ativa o aprovado em transação |

### Scoring

O scorer inicial continua determinístico. Os pesos default permanecem definidos no código. Um perfil customizado só é considerado se possuir `active=true` e `approvedAt` preenchido.

A confiança mostrada na UI é completude de entrada, não probabilidade de sucesso: 25 pontos por sinal presente (skills, descrição com pelo menos 80 caracteres, URL e nome de empresa informado). A justificativa lista competências detectadas/não detectadas; risco é uma regra explicável baseada em completude e lacunas. O hash registra o conjunto de entrada usado.

Cada análise atualiza o snapshot em Opportunity e cria um registro imutável em OpportunityScoreHistory, incluindo versão, hash, justificativa, risco e timestamp. O evento AgentEvent é escrito na mesma transação.

### Histórico de status

OpportunityStatusHistory é gravado na mesma transação da mudança em:
- cadastro manual;
- confirmação da importação;
- PATCH autenticado;
- registro de envio manual de proposta;
- ferramenta MCP `update_pipeline_status`.

Cada evento inclui estado anterior, estado novo, ator e motivo. Repetir o mesmo estado não cria uma transição duplicada.

## 8. API e MCP

A API Express possui rotas de oportunidades, importação, propostas, notificações e prospecção B2B. A auditoria detalhada e atualizada dos contratos está em `crm-audit.md`. O endpoint MCP da aplicação utiliza token Bearer dedicado e deve permanecer interno/protegido. Não dar ao Hermes acesso SQL direto.

## 9. Persistência e migrations

- PostgreSQL independente para o Kadu Freelancer OS.
- `kadu_crm` não é alvo válido das migrations do Kadu OS.
- Prisma migrations são aplicadas via `prisma migrate deploy` no startup do Compose atual.
- Toda cadeia deve ser testada em banco PostgreSQL descartável e staging antes de produção.
- Não executar migrations externas nesta entrega.

## 10. Infraestrutura

Compose versionado prevê:
- `db`: PostgreSQL 17, volume próprio e rede interna.
- `app`: frontend + API + MCP, rede Traefik e rede privada do DB.
- Segredos obrigatórios em runtime: DB_PASSWORD, OWNER_SETUP_TOKEN e MCP_API_TOKEN.
- Traefik encerra TLS e encaminha para a porta interna 3000.

A referência de imagem no Compose precisa ser atualizada apenas com imagem imutável construída e validada para um SHA específico. Não usar `latest` em produção.

## 11. Observabilidade e recuperação

Pendências: métricas de domínio Radar, trace/correlation ID consistente, trilha universal de alteração, backup/restore comprovado, health/dependency checks e runbook para migration fail. Cada mudança de status/scoring futura deve registrar ator, motivo, versão e timestamp.

## 12. Segurança

- Argon2id e sessão HttpOnly/Secure/SameSite conforme implementação documentada.
- Bearer dedicado para integrações server-to-server.
- Rate limiting e Helmet no backend.
- Segredos nunca em Git ou prompts.
- Default deny para futuras ações externas.
- Kill switch e suppression precisam ser aplicados no backend e falhar fechado.

## 13. Decisões e ADRs

ADR-001 registra integração ao Kadu Freelancer OS e reutilização dos domínios existentes. Decisões adicionais de staging, migrations, scoring e F5 devem gerar ADRs separados antes de mudanças incompatíveis.

## 14. Itens fora do escopo desta baseline

- Deploy ou alteração de VPS/DNS.
- Migration em produção.
- Ativação de workflows n8n.
- Outreach live.
- Scraping autenticado ou envio automático em marketplace.
- Reescrita do CRM.
