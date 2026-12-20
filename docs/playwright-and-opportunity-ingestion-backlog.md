# Backlog técnico — Playwright e ingestão de oportunidades

**Projeto:** Kadu Freelancer OS  
**Data:** 20/12/2026  
**Status:** Proposta técnica para execução  
**Branch documental:** \`docs/playwright-ingestion-backlog\`

## 1. Objetivo

Introduzir Playwright no Kadu Freelancer OS para:

1. Automatizar testes ponta a ponta do Workspace.
2. Criar uma Central de Fontes para receber oportunidades por cadastro manual, CSV/JSON e integrações oficiais.
3. Normalizar, validar, deduplicar e persistir oportunidades.
4. Encaminhar oportunidades ao Match Engine e ao Hermes Agent para análise e elaboração de rascunhos.
5. Permitir automação de navegador em fontes externas somente quando houver autorização expressa, verificável e vigente.

O escopo **não** inclui scraping não autorizado de Workana, Upwork, Freelancer.com, Fiverr ou qualquer outro marketplace. Playwright não será usado para contornar login, CAPTCHA, paywall, controles anti-bot, limites de acesso ou termos de uso.

## 2. Situação atual verificada

- Frontend: React 19, TypeScript, Vite.
- Backend: Node.js, Express, Prisma.
- Banco: PostgreSQL.
- Integração de agentes: MCP Streamable HTTP para Hermes.
- O modelo Prisma atual já possui \`Opportunity\`, \`Proposal\`, \`Notification\` e \`AgentEvent\`.
- O frontend ainda não declara Playwright ou Playwright Test nas dependências.
- Os scripts atuais do frontend incluem \`dev\`, \`build\`, \`preview\` e \`typecheck\`; ainda não há script de teste E2E.
- O deploy full-stack e a conexão Hermes ↔ MCP ainda devem ser validados na VPS. O backlog não presume que esses serviços estejam operacionais em produção.

Antes de criar migrations ou novos endpoints, a implementação deve reler o schema, os contratos da API e os componentes existentes para evitar duplicar funcionalidades.

## 3. Decisões arquiteturais

### 3.1 Separação de responsabilidades

| Componente | Responsabilidade |
|---|---|
| Playwright Test | Testar a aplicação Kadu Freelancer OS em ambiente controlado |
| Central de Fontes | Cadastrar fontes, exibir método de entrada e estado de autorização |
| Importador CSV/JSON | Validar arquivo, mapear campos e apresentar prévia antes de persistir |
| API Express | Validar sessão, regras, payloads, deduplicação e persistência |
| PostgreSQL | Armazenar oportunidades, fontes, lotes de importação e histórico |
| Match Engine | Calcular aderência de forma determinística e explicável |
| Hermes via MCP | Analisar oportunidade e preparar rascunho; não enviar propostas |
| Adaptadores oficiais | Consumir somente APIs e escopos formalmente autorizados |

### 3.2 Métodos de entrada aceitos

- **Manual:** cadastro pelo formulário do Workspace.
- **CSV/JSON:** arquivo fornecido pelo proprietário ou exportado legitimamente.
- **API oficial:** integração com credenciais e escopos aprovados pelo provedor.
- **Playwright autorizado:** somente em domínio e fluxos expressamente autorizados, com evidência documental registrada e escopo limitado.

A ausência de uma proibição explícita não será tratada como autorização. Em caso de dúvida, o conector permanece desativado até confirmação escrita da plataforma.

### 3.3 Regra de autorização externa

Uma fonte com automação de navegador só poderá ser executada se possuir:

- autorização expressa e verificável;
- domínio(s) e caminhos autorizados;
- finalidade e campos permitidos;
- limites de frequência e volume;
- data de aprovação, validade e responsável pela revisão;
- estado operacional \`approved\` e ausência de revogação.

A checagem deve ocorrer no backend, antes de iniciar o browser. Uma configuração apenas no frontend não é controle de segurança.

### 3.4 Sequência obrigatória de entrega

**Frontend primeiro:** telas, estados vazios, formulários, prévia de importação e feedback.  
**Gate de aprovação:** revisar os fluxos e aprovar a interface antes de alterar schema ou contratos de backend.  
**Backend depois:** migrations, serviços, rotas, persistência e conectores.  
**Integração por último:** Match Engine, MCP/Hermes, métricas e operação.

Não criar migration ou endpoint apenas para sustentar um mock visual antes da aprovação dos fluxos.

---

## 4. Épicos e histórias

## EPIC PWO-01 — Playwright Test e qualidade E2E

**Prioridade:** P0  
**Objetivo:** instalar Playwright Test e validar os fluxos críticos do Workspace sem acessar marketplaces externos.

### PWO-001 — Adicionar infraestrutura Playwright

**Tarefas**
- Adicionar \`@playwright/test\` como dependência de desenvolvimento do frontend.
- Criar configuração \`playwright.config.ts\` com \`baseURL\` configurável por variável de ambiente.
- Criar estrutura \`tests/e2e/\` e fixtures reutilizáveis.
- Adicionar scripts \`test:e2e\`, \`test:e2e:ui\` e \`test:e2e:install\` ou equivalentes, consistentes com o gerenciador de pacotes existente.
- Configurar relatórios HTML/JUnit e traces apenas em falha.
- Documentar execução local e em CI.

**Critérios de aceite**
- Playwright executa em ambiente local sem depender da VPS de produção.
- URL da aplicação é configurável; nenhum teste aponta para produção por padrão.
- Relatórios e traces não contêm tokens, cookies ou credenciais.
- Dependências e lockfile ficam sincronizados.

### PWO-002 — Criar ambiente de teste isolado

**Tarefas**
- Definir ambiente de teste com banco PostgreSQL isolado ou banco efêmero.
- Criar usuário e dados de teste descartáveis, sem reutilizar a conta real do proprietário.
- Preparar reset/seed determinístico antes da suíte.
- Separar variáveis de CI das variáveis de produção.
- Garantir que os testes não executem operações destrutivas fora do ambiente de teste.

**Critérios de aceite**
- A suíte pode ser repetida sem acumular dados ou depender da ordem dos testes.
- Nenhum segredo de produção é utilizado no CI.
- A execução falha explicitamente se detectar configuração de produção.

### PWO-003 — Testar autenticação e sessão

**Cenários**
- Acesso a rota privada sem sessão redireciona ou retorna o comportamento de não autenticado esperado.
- Login válido abre o Workspace.
- Senha inválida não cria sessão.
- Logout encerra a sessão.
- Sessão expirada exige novo login.
- Rotas protegidas não podem ser acessadas apenas manipulando o estado visual do frontend.

**Critérios de aceite**
- Casos positivos e negativos automatizados.
- Testes validam o comportamento real da API e do navegador.
- Nenhuma senha real aparece em logs ou artefatos.

### PWO-004 — Testar os fluxos centrais

**Cenários**
- Criar, editar, visualizar e remover oportunidade.
- Alterar etapa do pipeline.
- Criar e editar rascunho de proposta.
- Visualizar notificações.
- Validar indicadores principais do dashboard.
- Verificar estados de carregamento, vazio e erro.

**Critérios de aceite**
- Fluxos críticos possuem cobertura E2E.
- Testes confirmam persistência após recarregar a página.
- Falhas exibem mensagens compreensíveis e não deixam a interface em estado inconsistente.

### PWO-005 — Integrar E2E ao CI

**Tarefas**
- Inspecionar o workflow GitHub Actions existente antes de alterá-lo.
- Executar typecheck/build e suíte Playwright em job apropriado.
- Publicar relatório como artefato de CI sem incluir segredos.
- Executar E2E em pull requests e branches de desenvolvimento.
- Definir timeout e política de retry conservadora; retries não devem mascarar flakiness.

**Critérios de aceite**
- PR com falha nos testes críticos não passa pelo job obrigatório.
- Relatório permite identificar teste, navegador e etapa que falhou.
- CI não acessa marketplaces externos.

---

## EPIC PWO-02 — Central de Fontes: experiência de frontend

**Prioridade:** P0  
**Objetivo:** criar a interface para gerenciar de onde as oportunidades chegam. Esta fase é exclusivamente frontend até aprovação visual e funcional.

### PWO-006 — Projetar tela Central de Fontes

**Elementos**
- Lista de fontes com nome, tipo de entrada e estado.
- Identificação clara entre Manual, CSV/JSON, API oficial e Playwright autorizado.
- Estados: disponível, configuração pendente, autorização pendente, ativo, pausado e revogado.
- Última importação ou sincronização, quando houver.
- Ações contextuais para configurar, pausar e consultar histórico.

**Critérios de aceite**
- A interface diferencia método de entrada e estado de autorização.
- Nenhuma fonte externa aparece ativa por padrão.
- Estado vazio explica como começar sem prometer integração inexistente.
- Interface responsiva e acessível por teclado.

### PWO-007 — Projetar fluxo de importação

**Elementos**
- Seleção de arquivo CSV ou JSON.
- Orientação do formato aceito.
- Mapeamento de colunas para os campos de oportunidade.
- Prévia dos registros.
- Indicadores de registros válidos, inválidos e potencialmente duplicados.
- Confirmação explícita antes de importar.
- Resumo final e possibilidade de baixar relatório de erros.

**Critérios de aceite**
- Nenhum registro é persistido antes da confirmação.
- Erros são apresentados por linha/campo, sem exigir inspeção do console.
- O usuário consegue cancelar sem alterar dados.
- Arquivo grande não congela a interface; definir limite e feedback de processamento.

### PWO-008 — Projetar detalhe e histórico da fonte

**Elementos**
- Tipo de integração e método de autenticação.
- Estado de autorização e escopo permitido.
- Data da última execução e resultado.
- Histórico de lotes de importação.
- Ações pausar/retomar e revogar, conforme permissões.

**Critérios de aceite**
- Fonte sem autorização não apresenta botão de execução.
- A interface mostra quando a autorização está pendente, expirada ou revogada.
- Histórico distingue execução bem-sucedida, parcial, cancelada e falha.

### PWO-009 — Aprovação UX/UI do fluxo

**Tarefas**
- Revisar consistência visual com o design system atual.
- Validar acessibilidade, contraste, foco e mensagens.
- Validar estados mobile/desktop.
- Registrar aprovação dos fluxos antes de iniciar alterações de banco e API.

**Critério de aceite**
- Fluxos Central de Fontes, Importação e Detalhe aprovados.
- Pendências de UX registradas; mudanças de backend não começam antes desse gate.

---

## EPIC PWO-03 — Importação CSV/JSON e normalização

**Prioridade:** P1  
**Dependência:** aprovação do EPIC PWO-02.

### PWO-010 — Definir contrato de importação

**Campos esperados**
- título;
- descrição;
- plataforma/origem;
- empresa ou cliente, quando informado;
- orçamento e moeda, quando disponíveis;
- competências exigidas;
- nível/senioridade, quando disponível;
- URL original;
- data de publicação e prazo, quando disponíveis;
- identificador externo, quando fornecido.

**Tarefas**
- Definir campos obrigatórios e opcionais.
- Definir cabeçalhos aceitos e aliases.
- Padronizar datas, moeda, URL, espaços e caracteres.
- Definir limites de tamanho do arquivo e quantidade de registros.
- Versionar o contrato de importação.

**Critérios de aceite**
- Contrato documentado com exemplos CSV e JSON.
- Campos desconhecidos são tratados conforme política explícita, sem descartar silenciosamente dados relevantes.
- Campos não informados permanecem nulos ou com estado “não informado”; não inventar orçamento, data ou senioridade.

### PWO-011 — Implementar pré-validação e prévia

**Tarefas**
- Validar extensão, MIME quando disponível e estrutura real do arquivo.
- Validar tipo e comprimento dos campos.
- Sanitizar conteúdo de entrada para exibição segura.
- Identificar linhas inválidas e retornar erros estruturados.
- Implementar preview sem gravação.
- Definir limite de upload e rejeitar arquivos fora da política.

**Critérios de aceite**
- CSV/JSON malformado não chega ao banco.
- Prévia apresenta valores normalizados e erros por linha.
- Upload não executa código ou conteúdo do arquivo.
- Conteúdo importado é tratado como dado não confiável.

### PWO-012 — Implementar confirmação e lote de importação

**Tarefas**
- Persistir apenas após confirmação explícita.
- Criar identificador de lote e resumo de processamento.
- Usar transação ou estratégia consistente para evitar estado parcial sem rastreabilidade.
- Permitir reprocessamento seguro e idempotente do mesmo lote.
- Gerar relatório de importação com aceitos, rejeitados e duplicados.

**Critérios de aceite**
- Usuário consegue identificar o resultado por lote.
- Falhas são recuperáveis sem duplicar registros já aceitos.
- Importação não altera ou remove oportunidades preexistentes sem ação explícita.

### PWO-013 — Deduplicar oportunidades

**Regras propostas**
- Priorizar identificador externo estável + plataforma quando disponível.
- Usar URL normalizada como segunda chave, removendo apenas parâmetros de tracking conhecidos e sem modificar o destino.
- Para registros sem identificador/URL confiável, usar fingerprint determinístico de campos normalizados como sinal de possível duplicidade.
- Duplicidade provável deve ser apresentada para revisão; não descartar silenciosamente.

**Critérios de aceite**
- A mesma oportunidade importada novamente não cria duplicata quando a chave for confiável.
- Colisões ou correspondências aproximadas são sinalizadas, não mescladas automaticamente.
- O histórico registra a origem e o lote que introduziu o registro.

---

## EPIC PWO-04 — Registro de fontes, API e persistência

**Prioridade:** P1  
**Dependência:** aprovação UX/UI e contrato de importação.

### PWO-014 — Modelar fontes e lotes de importação

**Tarefas**
- Revisar schema Prisma atual e convenções existentes.
- Propor entidades para fonte e lote de importação, sem duplicar campos já existentes.
- Definir estado da fonte, método de entrada, política de autorização e metadados de execução.
- Avaliar campos de origem e identificador externo em \`Opportunity\`.
- Criar índices e restrições de unicidade adequados.
- Criar migration reversível/segura para o modelo adotado.

**Critérios de aceite**
- Migration testada em banco isolado e sobre cópia de estrutura compatível.
- Nenhum dado atual de \`Opportunity\` é perdido.
- Chaves únicas correspondem às regras de deduplicação aprovadas.
- Dados sensíveis e segredos não são armazenados em texto puro.

### PWO-015 — Criar API de fontes

**Rotas candidatas; confirmar padrão atual antes de implementar**
- \`GET /api/sources\`
- \`POST /api/sources\`
- \`GET /api/sources/:id\`
- \`PATCH /api/sources/:id\`
- \`POST /api/sources/:id/pause\`
- \`POST /api/sources/:id/revoke\`

**Critérios de aceite**
- Todas as rotas exigem sessão válida do proprietário.
- Payloads e parâmetros são validados com Zod.
- Estados inválidos são recusados no backend.
- A API nunca aceita do cliente uma alegação de autorização como prova suficiente.

### PWO-016 — Criar API de preview e confirmação

**Rotas candidatas; confirmar padrão atual antes de implementar**
- \`POST /api/imports/opportunities/preview\`
- \`POST /api/imports/opportunities/commit\`
- \`GET /api/imports/:id\`
- \`GET /api/imports/:id/errors\`

**Critérios de aceite**
- Preview não grava oportunidades.
- Commit exige token/identificador de prévia válido, proprietário autenticado e confirmação explícita.
- A API revalida os dados no commit; não confia cegamente na prévia do navegador.
- Operação é idempotente e registra resultado.

### PWO-017 — Persistir origem e auditoria

**Tarefas**
- Relacionar oportunidade à fonte e ao lote, quando aplicável.
- Registrar tipo de entrada, timestamp e identificador externo quando existir.
- Registrar eventos de importação e mudanças relevantes.
- Redigir logs para não guardar tokens, cookies, senhas ou descrições integrais desnecessárias.

**Critérios de aceite**
- É possível rastrear de onde veio cada oportunidade importada.
- Logs permitem diagnosticar falhas sem expor dados sensíveis.
- O proprietário pode consultar o histórico operacional.

---

## EPIC PWO-05 — Match Engine e Hermes no fluxo de oportunidades

**Prioridade:** P1  
**Dependência:** oportunidades persistidas e MCP validado.

### PWO-018 — Implementar Match Engine determinístico

**Tarefas**
- Definir perfil profissional e habilidades do proprietário.
- Distinguir competências obrigatórias e preferenciais.
- Definir pesos configuráveis e regra de pontuação documentada.
- Normalizar caixa, acentos e limites de palavra.
- Exibir evidências positivas, lacunas e requisitos não atendidos.
- Tratar orçamento, senioridade e idioma como dimensões explícitas; não esconder essas regras dentro de um score opaco.

**Critérios de aceite**
- Mesma entrada e mesmo perfil geram o mesmo resultado.
- Score possui explicação auditável e lista de sinais encontrados/não encontrados.
- Ausência de dado não é tratada como compatibilidade.
- Habilidades obrigatórias não atendidas produzem alerta claro.

### PWO-019 — Expor análise ao Hermes via MCP

**Tarefas**
- Confirmar primeiro a conexão MCP já prevista no projeto.
- Expor somente operações necessárias para leitura e geração de rascunho.
- Incluir contexto da oportunidade, score e lacunas relevantes.
- Não conceder acesso direto ao PostgreSQL.
- Não compartilhar credenciais de marketplace com Hermes.

**Critérios de aceite**
- Hermes consegue ler oportunidade e justificativa de aderência.
- Hermes consegue criar rascunho vinculado à oportunidade.
- Hermes não consegue enviar proposta, mensagem ou aceitar contrato.
- Ferramentas MCP exigem token dedicado e ficam na rede privada.

### PWO-020 — Gerar rascunho assistido de proposta

**Tarefas**
- Criar fluxo de geração com objetivo, escopo e requisitos do cliente.
- Exigir revisão humana do conteúdo.
- Persistir versão, status e relacionamento com a oportunidade.
- Identificar afirmações sem evidência no perfil profissional para revisão.
- Impedir envio externo automático.

**Critérios de aceite**
- Rascunho fica salvo no Workspace e pode ser editado.
- Nenhuma ação externa é executada ao gerar ou aprovar o rascunho.
- Conteúdo gerado não inventa experiência, certificação, disponibilidade ou portfólio.

---

## EPIC PWO-06 — Conectores oficiais e Playwright autorizado

**Prioridade:** P2 / condicional  
**Dependência:** autorização documentada, específica e vigente para cada fonte.

### PWO-021 — Criar registro de autorização

**Campos mínimos**
- plataforma/organização;
- domínio(s) exatos;
- finalidade;
- campos e caminhos permitidos;
- método autorizado (API ou browser);
- limites de frequência/volume;
- referência da autorização escrita;
- data de aprovação e validade;
- estado: pendente, aprovado, pausado, expirado ou revogado.

**Critérios de aceite**
- Sem autorização aprovada, conector externo não executa.
- Autorização expirada/revogada bloqueia novas execuções.
- A mudança de escopo exige nova revisão.
- Registro é acessível apenas ao proprietário.

### PWO-022 — Implementar adaptadores de API oficial

**Tarefas**
- Avaliar documentação, aprovação de aplicativo e escopos de cada plataforma.
- Implementar um adaptador por provedor, isolado e com testes.
- Usar OAuth/fluxo oficial quando requerido.
- Armazenar tokens somente em mecanismo de segredo seguro, criptografados quando persistidos.
- Implementar refresh, revogação, rate limits e tratamento de erros conforme a API.
- Não inferir disponibilidade de endpoint a partir de exemplos não oficiais.

**Critérios de aceite**
- Cada adaptador possui evidência de aprovação e escopos configurados.
- O conector respeita limites oficiais e retorna apenas dados permitidos.
- Revogação remove ou invalida credenciais e interrompe sincronização.

### PWO-023 — Implementar execução de navegador autorizada (somente se aprovada)

**Pré-condições obrigatórias**
- autorização escrita para automação de navegador;
- domínios e fluxos exatos registrados;
- revisão de termos e limites;
- decisão explícita de habilitação pelo proprietário.

**Guardrails técnicos**
- Allowlist no backend com comparação de hostname exata.
- Validar URL inicial e cada redirect/navegação subsequente.
- Bloquear protocolos diferentes de HTTPS, exceto ambiente local de teste.
- Proibir navegação para hosts não autorizados, IPs privados e endpoints internos.
- Usar contexto efêmero, sem reaproveitar cookies ou sessões pessoais.
- Não usar técnicas de stealth, spoofing de User-Agent, rotação de IP/proxy, evasão de CAPTCHA ou contorno de bloqueios.
- Respeitar limites de frequência, volume e concorrência aprovados.
- Parada imediata por revogação, erro de autorização ou limite excedido.
- Guardar somente os campos expressamente autorizados.

**Critérios de aceite**
- O serviço falha fechado se a fonte não estiver aprovada.
- Redirect para domínio não autorizado interrompe a execução.
- Nenhum segredo ou cookie é gravado em logs, traces ou screenshots.
- Testes de segurança comprovam bloqueio de host não permitido e tentativa de SSRF.
- Nenhum conector de marketplace é habilitado apenas por conveniência técnica.

### PWO-024 — Política inicial de marketplaces

**Configuração inicial**
- Workana: Playwright de coleta desabilitado; usar entrada manual/CSV até autorização ou mecanismo oficial aplicável.
- Upwork: avaliar somente API e escopos oficialmente aprovados; não usar automação de interface como substituto.
- Freelancer.com: não habilitar coleta até obter autorização expressa.
- Fiverr: avaliar apenas integrações expressamente autorizadas e seus escopos; não assumir que uma integração de IA autoriza scraping genérico.
- 99Freelas: manter captura manual/CSV enquanto não houver confirmação formal suficiente sobre o método proposto.

**Critério de aceite**
- A configuração inicial de produção não contém nenhum crawler de marketplace ativo.

---

## EPIC PWO-07 — Segurança, observabilidade e operação

**Prioridade:** P1, transversal a todos os épicos.

### PWO-025 — Segurança da entrada de dados

- Tratar toda descrição, título, URL e arquivo importado como entrada não confiável.
- Aplicar validação de esquema, tamanho e tipo.
- Evitar XSS na renderização de descrições e conteúdo importado.
- Limitar tamanho de upload, quantidade de linhas e duração do processamento.
- Bloquear URLs perigosas e destinos internos em qualquer componente que faça fetch.
- Não executar conteúdo importado como HTML, script, prompt de sistema ou comando.

**Aceite:** testes cobrem payloads malformados, HTML/script, URLs privadas, arquivos grandes e conteúdo adversarial.

### PWO-026 — Segredos e autorização

- Não commitar tokens, chaves, cookies, senhas ou arquivos de sessão.
- Não pedir senha de marketplace para viabilizar coleta.
- Não armazenar credenciais em tabela de oportunidade, log ou artefato de teste.
- Usar variáveis de ambiente/secret manager e escopo mínimo.
- Separar token MCP de tokens de API dos provedores.
- Aplicar autorização no backend, não apenas esconder botões.

**Aceite:** scan de secrets e revisão de logs sem exposição de credenciais; testes de autorização negativa.

### PWO-027 — Observabilidade e controle operacional

- Registrar início, fim, fonte, lote, contagem, resultado e erro categorizado.
- Correlacionar execução com ID de lote.
- Disponibilizar pausa global e pausa por fonte.
- Definir timeout, concorrência e limites configuráveis.
- Implementar cancelamento e comportamento seguro em reinicialização.
- Criar alerta para repetição de falhas ou autorização expirada.

**Aceite:** execução pode ser interrompida; reprocessamento não duplica dados; histórico permite auditoria.

### PWO-028 — Retenção e minimização de dados

- Guardar apenas campos necessários para avaliação e candidatura.
- Definir política de retenção para arquivos importados, logs e traces.
- Não copiar documentos, mensagens privadas ou dados pessoais desnecessários.
- Disponibilizar exclusão de lote/importação conforme regra de integridade referencial.
- Preservar histórico mínimo necessário sem reter payload excessivo.

**Aceite:** política documentada e implementada; arquivos temporários são removidos após processamento.

---

## 5. Ordem recomendada de execução

| Ordem | Entrega | Épico | Bloqueio |
|---:|---|---|---|
| 1 | Infraestrutura Playwright e ambiente E2E isolado | PWO-01 | Nenhum |
| 2 | Telas Central de Fontes, Importação e Detalhe | PWO-02 | Nenhum |
| 3 | Aprovação dos fluxos UX/UI | PWO-02 | Gate obrigatório |
| 4 | Contrato, preview, importação CSV/JSON e deduplicação | PWO-03 | Gate UX/UI |
| 5 | Schema, API, persistência e histórico | PWO-04 | Contrato aprovado |
| 6 | Match Engine e integração Hermes/MCP | PWO-05 | Persistência + MCP validado |
| 7 | Adaptadores oficiais autorizados | PWO-06 | Aprovação do provedor |
| 8 | Playwright externo autorizado, se houver autorização escrita | PWO-06 | PWO-021 obrigatório |
| 9 | Hardening, observabilidade e validação final | PWO-07 | Transversal |

## 6. Definition of Done

Uma história só poderá ser concluída quando:

- Critérios de aceite forem atendidos e testados.
- Typecheck e build passarem.
- Testes unitários/integrados aplicáveis passarem.
- E2E cobrirem o fluxo principal e cenários negativos relevantes.
- Nenhum segredo, credencial ou dado real de produção for incluído em fixtures.
- Autorização e validação ocorrerem no backend.
- Logs e mensagens não expuserem dados sensíveis.
- Documentação operacional for atualizada.
- Alterações de banco tiverem migration testada e estratégia de rollback.
- Nenhuma automação externa operar além do escopo formalmente autorizado.

## 7. Regras para Claude Code

### Preparação obrigatória
1. Ler este backlog e o \`README.md\`.
2. Ler \`docs/access-and-hermes.md\` e o schema Prisma atual.
3. Inspecionar workflows GitHub Actions e estrutura de rotas/componentes antes de alterar.
4. Confirmar dependências e convenções existentes.
5. Trabalhar uma história por branch e não misturar refatorações sem relação.

### Governança de implementação
- Uma história/objetivo por branch; branches DEV/HML/PROD continuam sendo ambientes, não branches.
- Começar pelas telas e interações; não alterar banco/API até a aprovação dos fluxos UX/UI.
- Não trocar stack nem introduzir Electron/SQLite.
- Não copiar o scraper original do Freela Radar.
- Não implementar scraping não autorizado nem mecanismos de evasão.
- Não enviar propostas, mensagens ou aceitar contratos automaticamente.
- Não substituir dados reais por mocks em funcionalidades de produção.
- Não executar migrations, deploy ou alterações destrutivas na VPS sem tarefa explícita e procedimento de validação.
- Não declarar Hermes/MCP ou autenticação de produção operacionais sem teste real documentado.

### Limites de autonomia do agente
- **Leitura:** pode inspecionar repositório, testes, logs sanitizados e documentação.
- **Alteração de código:** limitada à história e branch em andamento.
- **Banco:** migrations apenas após gate de UX/UI e revisão do schema.
- **Fontes externas:** não habilitar conector sem evidência de autorização.
- **Produção:** sem deploy, alteração de segredo, envio de proposta ou ação irreversível sem aprovação explícita.
- **Dados pessoais e credenciais:** nunca copiar para prompts, logs ou artefatos.

### Entrega exigida por história
Ao finalizar, Claude Code deve apresentar:
1. Resumo objetivo do que foi alterado.
2. Arquivos criados/modificados.
3. Testes executados e resultados.
4. Migration e impacto de dados, se houver.
5. Riscos e pendências.
6. Confirmação de que não houve acesso ou automação externa fora do escopo autorizado.

## 8. Fora de escopo

- Scraping de marketplaces sem autorização.
- Bypass de CAPTCHA, anti-bot, paywall ou controles de acesso.
- Stealth browser, fingerprint spoofing, rotação de proxy/IP ou User-Agent falso.
- Armazenamento de login/senha de marketplaces.
- Envio automático de propostas, mensagens, negociação ou aceite de contratos.
- Acesso direto do Hermes ao PostgreSQL.
- Execução de código ou scripts recebidos em arquivos importados.

## 9. Resultado esperado

Ao concluir PWO-01 a PWO-05, o Kadu Freelancer OS terá testes E2E próprios, uma Central de Fontes funcional, importação rastreável, deduplicação, pontuação explicável e análise assistida pelo Hermes. Os conectores externos permanecerão separados e desabilitados até que cada plataforma conceda autorização compatível com o método de integração.

**Diretriz final:** Playwright é ferramenta de qualidade do Kadu OS por padrão. Só se torna ferramenta de coleta externa quando a autorização e o escopo estiverem comprovados e verificados pelo backend.
