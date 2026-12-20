# Análise de projetos — felipeAguiarCode

Data da análise: 20/12/2026

Perfil analisado: https://github.com/felipeAguiarCode?tab=repositories

Esta avaliação seleciona repositórios do perfil com potencial de contribuir para o Kadu Freelancer OS. Não significa que todo o perfil foi auditado linha por linha.

## 1. Freela Radar — maior aderência funcional

Repositório: https://github.com/felipeAguiarCode/freela-radar

README e package manifest descrevem um aplicativo desktop Electron 33 com React 18, TypeScript, Tailwind, Playwright, SQLite/Drizzle, Zustand e Claude Code CLI. O fluxo principal é captar a oportunidade, calcular aderência por tags/pesos e gerar PRD → arquitetura/ADR → pitch.

### O que vale aproveitar
- Motor de match configurável, com pesos para skills e regras de comparação.
- Ordenação/priorização das oportunidades com percentagem de aderência.
- Pipeline de artefatos: requisitos do cliente, arquitetura proposta e pitch/proposta comercial.
- Registro de tarefas e progresso dos agentes, com histórico de execução.
- Saídas estruturadas e idempotentes por oportunidade.

### O que não deve ser transplantado
- Não importar o Electron/SQLite: o Kadu OS já é uma aplicação web com PostgreSQL.
- Não executar o Claude Code CLI no servidor como se fosse o runtime do produto; o objetivo é usar Hermes como agente e MCP.
- Não copiar o scrapper Playwright do Workana por padrão. O README do projeto alerta para respeitar os termos do Workana; qualquer coleta automatizada deve depender de autorização documentada e limites permitidos. Começar com cadastro manual e CSV.

Licença indicada no repositório: MIT. Se houver cópia de código no futuro, manter aviso de copyright/licença e revisar licenças das dependências.

## 2. My Agent Studio — maior aderência à configuração de agentes

Repositório: https://github.com/felipeAguiarCode/my-agent-studio

Aplicação estática (HTML/CSS/JavaScript), com dados mantidos em localStorage. O README descreve um builder com identidade, objetivo, Soul, conhecimento, memória, ferramentas, comportamento, workflow e exportação.

### O que vale aproveitar como desenho funcional
- Perfil de agente com identidade, propósito e resultado esperado.
- Ferramentas configuradas uma a uma com três níveis de autonomia: “Pergunta antes”, “Usa sozinho” e “Só leitura”.
- Guard Rails, lista explícita do que deve evitar e exemplos de comportamento.
- Separar Knowledge (referências permanentes) de Memory (histórico/retensão).
- Workflows estruturados com etapas, condições, aprovações e entrega.
- Templates iniciais com validação de campos obrigatórios.

### Cuidado de licença
A listagem de arquivos analisada não mostrou uma licença de software clara na raiz. Tratar como referência de produto/arquitetura; não copiar código ou assets sem confirmar permissão do autor.

## 3. Prompt Vault — não priorizar

Repositório: https://github.com/felipeAguiarCode/prompt-vault

O README encontrado é o boilerplate padrão de projeto Lovable, incluindo `REPLACE_WITH_PROJECT_ID`. Não foi possível confirmar uma biblioteca de prompts funcional ou um recurso diferenciado. Não recomendo inclusão no Kadu OS neste estado.

## 4. My English Companion — produto separado

Repositório: https://github.com/felipeAguiarCode/my-english-companion

É descrito como aplicativo de desktop Windows/offline para aprendizagem de inglês com pet virtual, flashcards, frases, minijogos e progresso. É interessante como produto educacional separado, mas não deve entrar no escopo do Freelancer OS.

## 5. YouTube Agents Kit — fora do escopo

Repositório: https://github.com/felipeAguiarCode/youtube-agents-kit

A descrição pública se concentra em obter insights de vídeos do YouTube. Não é uma dependência central para prospecção e proposta de freelas; poderia ser avaliado depois para pesquisa de mercado, mas não agora.

## Roadmap proposto para o Kadu Freelancer OS

| Prioridade | Módulo | Adaptação proposta | Dependência |
|---|---|---|---|
| P0 | Segurança e dados | Concluir autenticação, PostgreSQL e acesso de proprietário único | Deploy seguro |
| P1 | Match Engine | Pontuação explicável, pesos por skills, obrigatórios, preferenciais e orçamento | Perfil profissional persistido |
| P1 | Agent Studio | Cadastro de agentes, prompts, modelo, guardrails e permissões de ferramentas | Hermes + persistência |
| P1 | Pipeline de entregáveis | PRD → arquitetura/ADR → proposta/pitch; cada fase salva artefato e status | MCP operacional |
| P2 | Tasks & Activity | Execução assíncrona, progresso, logs, retry e cancelamento seguro | Fila/worker |
| P2 | Knowledge & Memory | Referências documentais distintas do histórico de execução | Política de retenção |
| P3 | Ingestão de plataformas | CSV/manual e APIs oficiais aprovadas | Aprovação de cada marketplace |

## Arquitetura recomendada

React Workspace → API Express → PostgreSQL → MCP privado → Hermes Gateway.

A API valida sessão e permissões, persiste as oportunidades e recebe rascunhos/atualizações. Hermes não acessa o banco diretamente nem recebe credenciais OAuth dos marketplaces. O envio de propostas e mensagens permanece sob ação manual do proprietário.

## Conclusão

O melhor reaproveitamento é funcional, não uma migração de repositórios inteiros: Freela Radar contribui com a lógica de match e a cadeia de artefatos; My Agent Studio contribui com o modelo de configuração, limites e workflows dos agentes. Ambos complementam o desenho atual do Kadu Freelancer OS sem substituir sua stack React/Express/PostgreSQL/Hermes.


## Verificação pontual do código-fonte

A avaliação abaixo foi complementada pela leitura de arquivos de implementação, e não apenas pelos READMEs.

### Freela Radar — implementação relevante

Arquivos lidos:
- `electron/services/MatchEngine.ts`
- `electron/services/AgentOrchestrator.ts`
- `electron/services/TeamPipeline.ts`
- `electron/db/schema.ts`

Detalhes confirmados:
1. O MatchEngine oferece `scoreTextWithTags`: calcula `(soma dos pesos das tags encontradas / soma dos pesos de todas as tags ativas) × 100`, arredondado para inteiro; retorna também as tags detectadas.
2. A classificação pode usar palavra inteira (`wholeWord`) e diferenciação de maiúsculas (`caseSensitive`), com as opções persistidas em settings.
3. O código mantém também uma função `score()` legada que usa `includes` sobre texto minúsculo e não aplica as opções de palavra inteira. Para uma adaptação no Kadu OS, usar o comportamento configurável de `scoreTextWithTags`, não copiar cegamente o método legado.
4. AgentOrchestrator mantém execuções ativas, fila limitada, concorrência configurável e cancelamento de tarefas. O default documentado no código é concorrência 3 e fila 50.
5. TeamPipeline encadeia agentes sequencialmente, repassando a saída do agente anterior como handoff e gerando um documento Markdown consolidado por oportunidade. A execução original chama Claude Code CLI e grava localmente; para o Kadu OS, substituir por workers no backend e artefatos persistidos no PostgreSQL.

### My Agent Studio — modelo e governança

Arquivos lidos:
- `js/agent/types.js`
- `js/agent/tool-catalogue.js`
- `js/team/types.js`
- `js/data/flow-blocks.js`
- `LICENSES.md`

Detalhes confirmados:
1. O agente contém identidade, objetivo, modelo, Soul, personalidade, Guard Rails, ferramentas, conhecimento, memória, workflow e entregáveis.
2. O catálogo de ferramentas reconcilia agentes antigos com novas ferramentas sem apagar ferramentas personalizadas.
3. Permissões são aplicadas em cada ferramenta; a interface expressa níveis equivalentes a pedir aprovação, usar com autonomia e apenas leitura.
4. O workflow separa sete tipos de bloco: trigger, step, tool, condition, approval, memory e output.
5. Times usam referências `agentId` aos agentes originais e têm quatro modos: execução paralela, cadeia, revisão avaliadora e gerente/orquestrador. Não duplicam o conteúdo dos agentes.
6. `LICENSES.md` cobre os ícones e logotipos de terceiros, mas não declara uma licença de software para o código do My Agent Studio. Por isso, manter apenas a inspiração funcional até haver autorização/licença clara.

## Desenho técnico recomendado para a próxima evolução

### Match Engine do Kadu OS
- Tabela `professional_skills`: habilidade, peso, categoria (obrigatória/preferencial), anos de experiência e ativo.
- Cálculo determinístico e explicável por oportunidade; devolver score, evidências e lacunas.
- Pesos configuráveis, correspondência por palavra inteira e normalização de acentos/case.
- Orçamento e senioridade atuam como filtros ou fatores separados; não misturar com o score de skill sem exibir a regra.
- Não classificar uma vaga como alta aderência apenas por uma palavra-chave isolada.

### Agent Studio do Kadu OS
- Perfil de agente versionado com provider/model, prompt system/soul, guardrails e output schema.
- Ferramentas registradas por allowlist e permissão individual (read-only / approval-required / allowed).
- Knowledge separado de Memory; memória seletiva e com prazo de retenção explícito.
- Workflows com trigger, step, condition, approval e output persistidos.
- Times armazenam referências aos agent IDs, não cópias; preservar versão do agente usada em cada execução.
- Cada etapa produz artefato e log de execução; uma aprovação humana é obrigatória antes de qualquer ação externa.

### Execução
- Adotar fila assíncrona e concorrência limitada (ex.: BullMQ/Redis) quando houver volume real.
- Registrar status queued/running/completed/failed/cancelled, duração, custo estimado e tentativas.
- Cancelamento e retry controlados pelo backend.
- Hermes acessa somente MCP tools autorizadas; nenhum agente recebe SQL ou token de marketplace.
