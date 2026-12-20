# Central de Fontes — especificação da primeira tela

## Objetivo

Apresentar, em um único lugar, os métodos de entrada de oportunidades no Kadu Freelancer OS, deixando explícito o que funciona hoje, o que está planejado e o que permanece bloqueado por falta de autorização.

## Acesso

No menu lateral, abrir **Central de Fontes**. A tela reaproveita a rota visual de integrações existente; não cria ainda endpoints, entidades ou configurações persistidas.

## Elementos implementados

- Resumo do que está disponível agora, em preparação, pendente e bloqueado.
- Filtros: Todas, Manual e arquivos, APIs oficiais e Navegador.
- Cartões por fonte com método de entrada, situação atual, resumo e detalhes expansíveis.
- Atalho para Oportunidades no cartão de cadastro manual.
- Painel com regra de autorização de coleta, aberto/fechado pelo usuário.
- Sequência operacional: Capturar → Validar → Avaliar → Preparar.
- Aviso explícito de revisão humana antes de qualquer envio externo.
- Estados responsivos para desktop, tablet e mobile.

## Situação exibida

| Fonte | Método apresentado | Estado da tela |
|---|---|---|
| Cadastro manual | Workspace | Disponível |
| Importação CSV / JSON | Arquivo | Próxima etapa; não executa nesta versão |
| Workana | Entrada manual | Manual |
| 99Freelas | Entrada manual | Manual |
| Upwork | API oficial | Aguardando aprovação |
| Fiverr | API oficial | Aguardando aprovação |
| Playwright externo | Navegador autorizado | Bloqueado por padrão |

## Interações

- Filtros alteram a lista visível de cartões.
- “Ver detalhes” expande o resumo técnico e a condição de uso da fonte.
- “Regras de entrada” exibe os limites de autorização.
- “Abrir oportunidades” direciona para o cadastro manual já existente.

## Limites desta entrega

Esta tela é uma entrega de frontend para aprovação UX/UI. Os cartões e seus estados são conteúdo informativo no código, não registros de fonte persistidos. Nenhuma chamada API, OAuth, importação de arquivo, crawler ou execução de browser externo foi introduzida.

Não iniciar migrations, endpoints ou conectores antes de aprovar esta tela e o fluxo de importação subsequente.

## Critérios para aprovação UX/UI

- [ ] A nomenclatura e os estados das fontes estão claros.
- [ ] O usuário distingue integração ativa, pendente e bloqueada.
- [ ] A regra de autorização é visível e compreensível.
- [ ] Os filtros e detalhes funcionam com teclado e mouse.
- [ ] A tela é utilizável em desktop e mobile.
- [ ] O fluxo Capturar → Validar → Avaliar → Preparar está compreensível.
- [ ] A aprovação visual foi registrada antes de iniciar backend.

## Política de contas e sessões

- O usuário entra nas plataformas diretamente no navegador.
- O Kadu Freelancer OS não pede cookies de sessão e não automatiza leitura de páginas autenticadas sem autorização específica.
- Workana e Fiverr restringem coleta automatizada; Upwork restringe cookies em scripts e monitoramento contínuo de conteúdo; 99Freelas permanece manual até confirmação formal.
- A centralização se dá por cadastro manual/importação e por APIs oficiais, quando aprovadas.
