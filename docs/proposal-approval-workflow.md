# Central de Propostas — centralização multiplataforma com aprovação humana

## Objetivo

Centralizar oportunidades de Workana, 99Freelas, Upwork e Fiverr e usar o Hermes para preparar propostas personalizadas. O proprietário mantém a decisão final: nenhuma proposta é enviada automaticamente.

## Princípio de acesso às plataformas

O Kadu Freelancer OS **não solicita, recebe, importa nem armazena cookies de sessão, senhas ou tokens copiados do navegador**.

Cookies de sessão são credenciais equivalentes a uma sessão autenticada. Armazená-los no Workspace, enviá-los ao Hermes ou reutilizá-los em Playwright criaria risco de tomada de conta e poderia violar as condições de acesso da plataforma.

| Plataforma | Método de entrada habilitado | Automação de conta |
|---|---|---|
| Workana | Cadastro manual e CSV/JSON legítimo | Não usar cookies nem scraping; termos proíbem scripts/processos para mineração, rastreamento e extração |
| 99Freelas | Cadastro manual e CSV/JSON legítimo | Manter manual até confirmação escrita para o método específico |
| Upwork | Cadastro manual; futura integração oficial sob aprovação e escopos | Não usar cookies de sessão, UI scraping ou monitoramento contínuo do catálogo; usar somente Tools/API dentro do escopo autorizado |
| Fiverr | Cadastro manual; futuras integrações expressamente autorizadas | Não usar cookies ou scraping genérico; integrações de IA precisam de autorização da Fiverr |
| Freelancer.com | Cadastro manual e CSV/JSON legítimo | Exige permissão expressa por escrito para meios automatizados |

Termos oficiais consultados:
- Workana: https://help.workana.com/hc/pt/articles/360041499974-TERMOS-E-CONDI%C3%87%C3%95ES-DE-USO-DA-WORKANA
- Upwork — automação: https://support.upwork.com/hc/en-us/articles/43342677368467-Use-bots-and-other-automation-properly
- Upwork — Legal Center / Tools Terms: https://www.upwork.com/legal
- Fiverr: https://www.fiverr.com/legal-portal/legal-terms/terms-of-service
- Freelancer.com: https://www.freelancer.com/about/terms
- 99Freelas: https://www.99freelas.com.br/termos

## Centralização das oportunidades

Todas as oportunidades ficam na entidade `Opportunity`, com `platform`, título, cliente, orçamento, URL, descrição, competências, score e estágio do pipeline. Entradas disponíveis:

1. Cadastro manual pelo Workspace.
2. Importação CSV/JSON com validação, prévia, confirmação e deduplicação.
3. Conectores API oficiais somente após aprovação documental, OAuth e escopos permitidos.
4. Captura por browser externo apenas se existir autorização escrita que cubra especificamente esse método, o domínio e os campos — não existe essa autorização configurada agora.

A Central de Fontes mostra o estado e o método de entrada por plataforma. Não existe campo para colar cookies e não deve ser criado.

## Captura contextual da oportunidade

No cadastro manual, registre:
- título e plataforma;
- cliente/empresa, quando divulgado;
- orçamento informado;
- URL original;
- descrição e requisitos do projeto;
- competências exigidas.

A descrição e as competências são importantes para o Match Engine e para o Hermes. Não invente dados ausentes. Use CSV/JSON quando houver uma lista legítima de oportunidades.

## Regras para o rascunho do Hermes

O agente deve:
- ler a oportunidade e o resultado do Match Engine;
- usar apenas fatos profissionais confirmados no perfil/portfólio configurado;
- destacar a abordagem técnica e entregáveis aderentes à descrição;
- tratar orçamento e prazo como estimativas sujeitas à aprovação; não inventar valores quando estiverem indefinidos;
- apontar requisitos que não estejam comprovados no perfil;
- criar o rascunho como `Pendente de revisão`;
- nunca aprovar, enviar, responder a clientes ou alterar o estado para `Proposta enviada`.

O proprietário deve conferir escopo, prazo, valor, idioma e afirmações profissionais antes de aprovar. A integração com o Hermes só estará operacional em produção depois de o provedor de IA e o MCP serem configurados e validados.

## Fluxo de propostas

`Oportunidade → Match Engine → Rascunho Hermes → Pendente de revisão → Aprovação humana → Envio manual → Registro do envio`

### Estados

| Estado | Significado | Próxima ação |
|---|---|---|
| Rascunho | Texto incompleto ou ainda não pronto para revisão | Editar |
| Pendente de revisão | Texto gerado pelo Hermes ou preparado manualmente | Revisar, editar, aprovar ou rejeitar |
| Aprovada | Proprietário aprovou a versão atual | Entrar na plataforma e enviar manualmente |
| Enviada manualmente | Proprietário confirmou que já enviou pela plataforma | Acompanhar retorno |
| Rejeitada | Proprietário decidiu não usar a proposta | Fica no histórico, sem envio |

Editar título, conteúdo ou orçamento depois da aprovação revoga a aprovação anterior e devolve a proposta a `Pendente de revisão`.

### Aprovação e envio

- A aprovação exige sessão válida do proprietário.
- A proposta precisa ter pelo menos 30 caracteres.
- A aprovação registra `approvedAt`.
- O sistema não executa POST, formulário, browser automation ou API de envio ao marketplace.
- O botão **Registrar envio manual** só aparece para propostas aprovadas e exige confirmação explícita.
- O endpoint de registro exige `confirmManualSend: true`, registra `sentAt` e, se houver oportunidade vinculada, atualiza seu estágio para `Proposta enviada`.
- O endpoint apenas registra a declaração do proprietário; não comprova o envio no marketplace.
- O Hermes pode criar rascunhos e consultar oportunidades, mas não pode aprovar nem marcar propostas como enviadas.

## Endpoints da API

Todas as rotas abaixo são protegidas pela sessão do proprietário e pela validação de origem:

- `GET /api/proposals`: listar propostas com oportunidade vinculada.
- `POST /api/proposals`: criar proposta manual.
- `PATCH /api/proposals/:id`: editar conteúdo, orçamento, prazo e observações.
- `POST /api/proposals/:id/approve`: aprovação humana.
- `POST /api/proposals/:id/reject`: rejeição.
- `POST /api/proposals/:id/mark-sent`: registrar envio manual já realizado.

A ferramenta MCP `create_proposal_draft` cria registros com origem `HERMES` e estado `Pendente de revisão` quando o texto tem conteúdo suficiente. Nenhuma ferramenta MCP possui operação de aprovação ou envio.

O MCP `update_pipeline_status` não permite ao Hermes definir `Proposta enviada`; apenas a ação humana de registro manual realiza essa transição.

## Ciclo de trabalho do Hermes

Quando o MCP estiver ativo, o pedido operacional pode ser:

```text
Verifique as oportunidades novas do Kadu Freelancer OS.
Liste as oportunidades sem proposta ativa, analise a compatibilidade,
priorize as mais aderentes e crie um rascunho para revisão humana
somente quando houver contexto suficiente. Use apenas fatos profissionais
verificados. Não envie, aprove, rejeite nem marque nada como enviado.
```

Ferramentas MCP relevantes:
- `list_opportunities_for_proposal`: lista oportunidades abertas sem rascunho/proposta ativa.
- `analyze_opportunity_fit`: registra score, competências encontradas e lacunas.
- `get_opportunity`: carrega o contexto completo do projeto.
- `create_proposal_draft`: cria rascunho HERMES pendente de revisão e evita duplicar proposta ativa para a mesma oportunidade.

O Hermes pode ordenar por score e sugerir um limite de compatibilidade, mas essa regra é uma preferência do agente, não uma autorização para coletar dados externos. O agente só conhece oportunidades já cadastradas/importadas no Kadu OS ou trazidas por API oficial autorizada. Ele não monitora páginas de marketplace por cookie.

## Uso operacional

1. Encontrar a oportunidade na plataforma e cadastrar/importar no Kadu OS.
2. Rodar a análise de compatibilidade.
3. Pedir ao Hermes um rascunho com contexto e requisitos da oportunidade.
4. Abrir Central de Propostas e revisar o texto.
5. Editar, aprovar ou rejeitar.
6. Se aprovado, clicar em Copiar proposta.
7. Abrir o link da oportunidade e realizar o envio na sua própria conta.
8. Voltar ao Kadu OS e clicar em Registrar envio manual.
9. Acompanhar a resposta no Pipeline.

## Critérios de aceite

- Propostas ficam associadas à plataforma e, opcionalmente, à oportunidade de origem.
- O painel filtra por plataforma e estado.
- Rascunhos Hermes aparecem como pendentes de revisão.
- Não é possível registrar envio antes da aprovação.
- Não é possível registrar envio sem confirmação explícita.
- Uma edição após aprovação invalida a aprovação anterior.
- O histórico registra origem, aprovação, rejeição e envio manual.
- Nenhum cookie, senha ou token de sessão de marketplace é recebido ou armazenado.
- Nenhuma proposta é enviada automaticamente.
