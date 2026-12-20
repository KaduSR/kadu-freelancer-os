# Formato de importação de oportunidades

A Central de Fontes aceita arquivos CSV e JSON. O arquivo é enviado ao backend para validação e geração de prévia; nenhum registro é gravado até a confirmação.

## Limites
- Arquivos até 1,5 MB.
- Até 500 registros por arquivo.
- Prévia válida por 24 horas.
- Somente registros válidos e não duplicados são gravados.
- Arquivos não são executados e URLs não são acessadas pelo importador.

## CSV

UTF-8. O separador pode ser vírgula ou ponto e vírgula. A primeira linha deve conter cabeçalhos.

Exemplo:
```csv
title,platform,company,budget,skills,url,description
Integração Node.js,Workana,Cliente A,"R$ 2.000",Node.js;REST,https://example.com/projeto,Integrar API de pagamentos
Dashboard Vue,99Freelas,Cliente B,"R$ 1.500",Vue;PostgreSQL,https://example.com/dashboard,Dashboard administrativo
```

## JSON

Uma lista de objetos ou um objeto com propriedade `opportunities`:

```json
[
  {
    "title": "Integração Node.js",
    "platform": "Workana",
    "company": "Cliente A",
    "budget": "R$ 2.000",
    "skills": ["Node.js", "REST"],
    "url": "https://example.com/projeto",
    "description": "Integrar API de pagamentos"
  }
]
```

## Cabeçalhos reconhecidos

| Campo | Cabeçalhos aceitos |
|---|---|
| Título (obrigatório) | `title`, `titulo`, `projeto`, `project`, `name` |
| Plataforma | `platform`, `plataforma`, `source`, `origem` |
| Empresa/cliente | `company`, `empresa`, `cliente`, `client` |
| Orçamento | `budget`, `orcamento`, `valor`, `price`, `preco` |
| Descrição | `description`, `descricao`, `detalhes`, `resumo` |
| Competências | `skills`, `habilidades`, `competencias`, `tags` |
| URL | `url`, `link`, `urloriginal`, `linkprojeto` |
| Publicação | `posted`, `publicado`, `datapublicacao`, `publicationdate` |
| Senioridade | `level`, `senioridade`, `nivel`, `seniority` |

A plataforma pode ser definida para o arquivo inteiro na interface, quando a coluna não existir. Valores aceitos: Workana, 99Freelas, Upwork, Fiverr, Direto e Outro.

## Deduplicação

- Com URL: hash da plataforma e URL normalizada, removendo fragmento e parâmetros comuns de tracking.
- Sem URL: hash da plataforma, título e empresa.
- Duplicatas existentes e repetidas no mesmo arquivo são sinalizadas na prévia.
- Correspondências aproximadas não são mescladas automaticamente.

## Confirmação

1. Escolha CSV ou JSON e selecione a plataforma padrão.
2. Gere a prévia.
3. Revise contagens, títulos, origem e duplicidades.
4. Confirme a importação.
5. Consulte o histórico e as oportunidades cadastradas.

Lotes de prévia expiram após 24 horas. Uma confirmação repetida do mesmo lote não cria cópias adicionais.
