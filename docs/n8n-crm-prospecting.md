# n8n ↔ KaduDev CRM: prospecção B2B

## Objetivo

Este workflow importa empresas encontradas em listagens públicas do Google Maps via Apify para a área **Leads e empresas** do KaduDev CRM.

Ele usa os endpoints já existentes no backend do CRM:

- `POST /api/integrations/n8n/prospects` — grava o lead, deduplica a empresa/contato e respeita opt-out.
- `POST /api/integrations/n8n/prospects/:id/qualification` — registra score e justificativa após a etapa de qualificação por IA.

Nenhuma alteração de schema ou migração de banco é necessária para a ingestão básica.

## Importar

1. No n8n, use **Workflows → Import from File** e importe `n8n/workflows/crm-prospeccao-b2b-apify.json`.
2. Abra o nó **Coletar empresas no Apify** e crie/selecione uma credencial do tipo **HTTP Header Auth**:
   - Name: `Authorization`
   - Value: `Bearer <seu token Apify>`
3. Abra o nó **Enviar lead ao KaduDev CRM** e crie/selecione outra credencial **HTTP Header Auth**:
   - Name: `Authorization`
   - Value: `Bearer <valor de N8N_API_TOKEN do projeto kadudev-crm na Hostinger>`
4. Salve. Execute manualmente primeiro; o workflow é importado inativo e não possui agendamento automático.
5. Confira **Leads e empresas** no CRM e valide deduplicação, origem APIFY e os campos de empresa.

Não cole tokens no JSON, em campos comuns do workflow, no GitHub ou na conversa. Guarde-os apenas em credenciais do n8n.

## Configuração inicial e custo

A pesquisa inicial está limitada a 10 resultados por termo e três termos de busca, em Valença/RJ. O Actor `compass/crawler-google-places` usa cobrança por evento; o preço publicado no plano Free é USD 0.004 por empresa retornada. O máximo teórico inicial é aproximadamente USD 0.12 por execução, sem contar variações de resultados/encargos do provedor. O fluxo não ativa enriquecimento de contatos, verificação de e-mails, reviews ou perfis sociais, que geram cobranças adicionais.

Revise e altere termos, localização e limite diretamente no nó Apify. Comece com execução manual; só habilite Schedule Trigger depois de validar custos e qualidade dos registros.

## SearXNG / n8n Assistant

O repositório já contém uma versão atualizada de `deploy/n8n-docker-compose.yml` com:

- `N8N_INSTANCE_AI_SEARXNG_URL=http://searxng-mtcx-searxng-1:8080`
- rede Docker externa `searxng-mtcx_default` conectada ao serviço n8n.

A configuração ativa da VPS foi auditada e ainda não contém essa variável nem a rede externa. Portanto, a integração SearXNG do Assistant ainda não está aplicada na instância em produção. Antes de atualizar o projeto `kadudev-n8n`, preserve exatamente as variáveis/segredos atuais e os volumes PostgreSQL e n8n; não use substituição de projeto para corrigir apenas a rede.

## Plataformas de freelancers

- Workana e 99Freelas: entrada manual/CSV/JSON até existir autorização oficial documentada.
- Upwork: somente API oficial com aprovação e OAuth; respeitar os escopos aprovados.
- Fiverr: somente aplicação aprovada, OAuth 2.0 + PKCE e scopes concedidos.

Não usar senhas de marketplace, cookies de sessão, scraping de páginas autenticadas ou automação de envio de propostas. A aprovação da proposta e o envio permanecem sob controle humano.

## Próximas integrações

1. Adicionar etapa de qualificação por IA e enviar score/temperatura ao endpoint de qualification.
2. Usar SearXNG para pesquisa contextual sobre a empresa e seu site, com fontes e links registrados.
3. Criar OAuth no CRM para Upwork/Fiverr somente depois de obter client ID, client secret e aprovação do provedor.
4. Criar página de conexões com estados reais, último teste, escopos concedidos e ação de desconectar.

## Acesso às contas externas

A Central de Fontes inclui atalhos que abrem a tela de login oficial em uma nova aba:

- Workana: https://www.workana.com/pt/login
- 99Freelas: https://www.99freelas.com.br/login
- Upwork: https://www.upwork.com/ab/account-security/login
- Fiverr: https://www.fiverr.com/login

Esses atalhos apenas abrem os provedores. Não armazenam senha, não transferem sessão para o CRM e não indicam que a API esteja conectada. A conexão OAuth será exibida como ativa somente depois da aprovação do aplicativo, consentimento do usuário e validação do token no backend.
