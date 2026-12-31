# Implantação full-stack na Hostinger

**Compose versionada:** `deploy/docker-compose.yml`  
**Domínio pretendido:** https://freelancer.kadudev.com  
**Estado:** procedimento documentado; não representa autorização nem confirmação de deploy.

## Estado e limites

O estado abaixo é histórico e deve ser revalidado antes de qualquer operação:

- A última auditoria read-only registrada identificou o projeto Docker `kadu-freelancer-os` com apenas um container frontend estático Nginx.
- A stack `kadudev-crm` é independente. Seu banco `kadu_crm` não é o banco do Kadu Freelancer OS e não deve ser reutilizado.
- O Compose full-stack define PostgreSQL próprio (`kadu_freelancer`), volume próprio (`kadu-postgres-data`) e aplicação Node.js/Express com frontend, API, Prisma e MCP.
- O startup da aplicação executa `prisma migrate deploy`. Portanto, aplicar o Compose em produção também pode alterar o schema do banco.
- A migration da fundação Kadu Radar está versionada em `backend/prisma/migrations/20261230150000_kadu_radar_foundation`. Ela não deve ser aplicada ao banco `kadu_crm`.
- O deploy automatizado é um workflow manual e protegido por confirmação. Sua existência não constitui aprovação para executá-lo.

Nenhuma etapa deste documento autoriza acesso de escrita à VPS, alteração de DNS, deploy ou migration.

## Imagem imutável

O workflow `.github/workflows/publish-frontend.yml` constrói o Dockerfile full-stack e publica `fullstack-<SHA>` para commits de código na `main`. A tag `fullstack-latest`, se publicada, é apenas conveniência e nunca deve ser usada em produção. O Compose exige `KADU_IMAGE_TAG` e o resolve como `fullstack-${KADU_IMAGE_TAG}`.

Antes de aprovar deploy, confirme:

1. SHA do commit que contém código, schema e migrations.
2. Tag imutável publicada no GHCR para esse SHA.
3. Digest da imagem publicada.
4. Correspondência entre imagem e arquivos Compose.
5. Resultado de CI para o mesmo commit.
6. Resultado da cadeia de migrations em banco isolado/staging.
7. Plano de backup, restore e rollback.

A referência anterior `frontend-2fd9...` foi removida do Compose. Para deploy manual no Docker Manager, informe em `KADU_IMAGE_TAG` o SHA completo de um commit cuja imagem `fullstack-<SHA>` tenha sido publicada e validada. O workflow de produção exige esse SHA como input e confere a existência da imagem antes de executar o deploy.

## Variáveis obrigatórias

Configurar apenas no secret store/ambiente protegido do projeto Hostinger:

| Chave | Uso |
|---|---|
| `DB_PASSWORD` | Senha exclusiva do PostgreSQL do Kadu Freelancer OS |
| `OWNER_SETUP_TOKEN` | Token de provisionamento inicial do proprietário |
| `MCP_API_TOKEN` | Token Bearer dedicado ao MCP da aplicação |
| `KADU_IMAGE_TAG` | SHA completo do commit já publicado como `fullstack-<SHA>` no GHCR |

O workflow GitHub Actions também exige:

| GitHub Secret | Uso |
|---|---|
| `HOSTINGER_API_KEY` | Autenticação do deploy no Hostinger |
| `DB_PASSWORD` | Mesmo valor do ambiente de produção |
| `OWNER_SETUP_TOKEN` | Token de provisionamento |
| `MCP_API_TOKEN` | Token Bearer do MCP |

Os valores devem ser distintos, aleatórios e armazenados em secret manager. Nunca inclua valores em Git, Compose, logs, tickets, screenshots ou prompts.

Depois do primeiro provisionamento, rotacione `OWNER_SETUP_TOKEN` para um valor inutilizável/novo conforme o fluxo de setup do código. Não o exponha em relatórios.

## Staging isolado (Compose versionado)

O arquivo `deploy/docker-compose.staging.yml` define:
- Projeto `kadu-freelancer-staging`.
- Banco `kadu_freelancer_staging` e usuário `kadu_staging`.
- Volume exclusivo `kadu-freelancer-staging-postgres-data`.
- Rede de dados interna, sem porta publicada.
- Serviço `kadu-staging-app` somente em redes internas; o proxy `kadu-staging-web` fica atrás do Traefik e recusa `/mcp`.
- Rede `kadu-freelancer-staging-mcp` (interna) reservada a clientes MCP autorizados.
- Todo o staging exige senha HTTP. Defina `STAGING_BASIC_AUTH='usuario:hash'` (hash de `openssl passwd -6`, com aspas simples no arquivo de ambiente).
- Host pretendido `staging-freelancer.kadudev.com`.
- Segredos próprios: `STAGING_DB_PASSWORD`, `STAGING_OWNER_SETUP_TOKEN`, `STAGING_MCP_API_TOKEN`.
- `KADU_IMAGE_TAG` para fixar imagem pelo SHA.

O arquivo não cria DNS, não provisiona recursos e não está implantado. Antes de subir staging, o operador deve verificar o estado DNS, confirmar a ausência de conflito de router/projeto e provisionar os segredos em mecanismo protegido. Nunca copiar secrets ou volumes de produção/CRM.

### Procedimento recomendado — staging primeiro

1. Criar um projeto Docker de staging separado, com nome, PostgreSQL, volume, credenciais, rede e subdomínio próprios.
2. Não reutilizar `kadu-postgres-data`, `kadu_crm`, segredos de produção ou volumes existentes.
3. Publicar imagem imutável a partir do commit candidato.
4. Aplicar Compose de staging com variáveis exclusivas.
5. Confirmar que a aplicação inicia, migrations terminam e health endpoint responde.
6. Executar testes funcionais: setup/login, oportunidades, importação, Match Engine, propostas, notificações e MCP.
7. Validar backup/restore em staging e rollback de aplicação.
8. Registrar evidências e solicitar aprovação explícita para produção.

Não criar ou ativar DNS de staging sem inventário prévio dos registros existentes e autorização.

## Procedimento de produção — aprovação separada

Somente após staging validado, backup verificado e autorização explícita:

1. Revalidar inventário Hostinger e alvo exato.
2. Confirmar secrets no ambiente protegido sem revelar valores.
3. Confirmar imagem imutável e digest aprovados.
4. Confirmar que o Compose não usa recursos de outro projeto.
5. Revisar o efeito de `prisma migrate deploy`.
6. Definir janela, plano de rollback e responsável.
7. Executar o workflow manual somente com aprovação explícita e revisão do input.
8. Verificar `/healthz`, logs sanitizados e fluxos funcionais.
9. Registrar a versão realmente implantada.

O workflow `.github/workflows/deploy-hostinger.yml` exige branch `main`, input `image_sha` com SHA completo ancestral da `main`, campo `confirm=DEPLOY` e os quatro GitHub Secrets. Ele também verifica a imagem no GHCR antes do deploy.

**Bloqueio de revisão:** a tentativa de conceder `packages: read` ao `GITHUB_TOKEN` do workflow foi bloqueada pela proteção da integração durante esta rodada. O arquivo ainda precisa dessa permissão para a etapa de login/inspeção GHCR. Não executar o workflow até que esse ajuste seja revisado e concluído manualmente no GitHub. A confirmação textual não substitui aprovação humana, revisão de staging ou backup.

## Testes pós-deploy

- `/healthz` responde sem expor detalhes internos.
- Login em janela anônima exige autenticação.
- Setup aceita apenas o primeiro provisionamento.
- Oportunidades e propostas persistem após reload.
- CSV/JSON gera prévia, detecta duplicidades e persiste após confirmação.
- Match Engine retorna score e evidências.
- O fluxo de propostas exige aprovação e confirmação de envio manual.
- Ferramentas MCP exigem token de serviço e não permitem envio de propostas.
- Trilho A não oferece outreach.
- Nenhum workflow externo é ativado implicitamente.

## Reversão

- Preservar projeto e volume PostgreSQL.
- Não apagar volumes para resolver erro de aplicação.
- Preferir rollback da imagem mantendo a migration compatível.
- Se a migration for incompatível com rollback de aplicação, bloquear reversão automática e executar plano de recuperação específico.
- Não executar restore em produção sem aprovação explícita e plano de preservação dos dados posteriores ao backup.

## Hermes Agent

A integração do Hermes com o Kadu Freelancer OS é independente do Hostinger MCP. Após a aplicação full-stack e configuração segura do token MCP, o Hermes pode conectar-se somente pelo endpoint interno da aplicação, conforme `docs/access-and-hermes.md`.

Não publicar PostgreSQL ou endpoint MCP na internet. Não entregar ao Hermes acesso SQL direto. As ferramentas disponíveis devem seguir allowlist e privilégios mínimos.

## Rollback

- O workflow usa o Compose do commit atual da `main`. Para voltar ao Compose anterior, reverter o commit; um `image_sha` antigo troca somente a imagem.
- Imagem anterior à autorização por escopo libera as sete ferramentas MCP para o `MCP_API_TOKEN`. Desconectar o Hermes antes.
- Antes de substituir o projeto, desconectar da rede `kadu-freelancer-mcp` containers de outros projetos.
- **Atenção:** reverter a mudança que isolou o MCP volta a publicar o `/mcp` na internet. Para voltar atrás sem isso, manter o Compose e trocar somente o `image_sha`.
