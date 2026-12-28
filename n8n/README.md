# KaduDev n8n — prospecção B2B

## Fluxo incluído

`workflows/01-google-places-discovery.json` pesquisa empresas no Google Places e envia cada resultado para a API protegida do KaduDev CRM.

O workflow está **inativo por padrão** e começa com Manual Trigger. Não existe disparo de WhatsApp ou e-mail automático.

## Credenciais necessárias

Após importar o workflow no n8n:

1. Crie uma credencial **Header Auth** chamada `Google Places API Key`:
   - Name: `X-Goog-Api-Key`
   - Value: sua chave Google Places.
2. Crie outra credencial **Header Auth** chamada `KaduDev CRM API`:
   - Name: `Authorization`
   - Value: `Bearer <N8N_API_TOKEN configurado no ambiente do CRM>`.
3. Selecione as credenciais nos dois nós HTTP Request.
4. Edite o nó `Parâmetros da busca` para o segmento e cidade desejados.
5. Execute manualmente e verifique os registros no CRM antes de ativar qualquer agendamento.

## Política operacional

- O Google Places deve ser usado conforme os termos da API e suas regras de armazenamento/atribuição.
- O fluxo não envia mensagens para os contatos.
- A IA não deve inferir problemas como fatos sem evidência.
- Contatos com opt-out ficam bloqueados no CRM.
- O token do CRM não deve ser colocado no workflow em texto puro; use a credencial Header Auth do n8n.
