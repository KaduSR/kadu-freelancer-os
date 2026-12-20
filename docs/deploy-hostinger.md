# Implantação full-stack na Hostinger

**Compose versionada:** `deploy/docker-compose.yml`  
**Imagem full-stack:** `ghcr.io/kadusr/kadu-freelancer-os:frontend-58db8a406b1467f786296009f6e0ea270490fe9e`  
**Domínio:** https://freelancer.kadudev.com

## Estado verificado

- Traefik está em execução e publica 80/443.
- O container atual do Kadu OS ainda é a imagem frontend-only antiga.
- Hermes Agent está instalado separadamente, na rede `traefik-proxy`, sem portas públicas.
- O Compose full-stack já está no repositório e inclui API Express, migração Prisma, PostgreSQL e MCP protegido.
- A imagem full-stack foi publicada no GHCR.
- O deploy automatizado nesta sessão foi bloqueado pela proteção de segurança da conexão Hostinger. Nenhuma alteração foi aplicada à VPS.

## O que o Compose implanta

- `db`: PostgreSQL 17, rede privada `data`, volume persistente `kadu-postgres-data`, sem porta publicada.
- `app`: frontend React + API Express + Prisma + MCP na porta interna 3000, conectado ao Traefik e à rede privada do banco.
- Na inicialização, o container executa `prisma migrate deploy` antes de iniciar a API.
- HTTPS é terminado no Traefik; o cookie de sessão está configurado como Secure.

## Variáveis obrigatórias

No Docker Manager do projeto Hostinger `kadu-freelancer-os`, configure todas estas variáveis:

| Chave | Para que serve |
|---|---|
| `DB_PASSWORD` | Senha do usuário PostgreSQL. Use somente letras e números para evitar problemas de URL. |
| `OWNER_SETUP_TOKEN` | Código de uso único para provisionar a primeira conta proprietária. |
| `MCP_API_TOKEN` | Token Bearer de serviço para o MCP. |

Gerar uma senha de banco no Linux/macOS:

```bash
openssl rand -hex 32
```

No PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[Convert]::ToHexString($bytes).ToLower()
$rng.Dispose()
```

Use valores diferentes para cada variável. Não grave esses valores no GitHub, em commits, arquivos Compose ou screenshots.

Hostinger aceita variáveis em linhas `KEY=value` no campo de ambiente do deploy: https://github.com/hostinger/deploy-on-vps.

## Procedimento de ativação

1. Abra hPanel → VPS → Docker Manager.
2. Abra o projeto existente `kadu-freelancer-os`.
3. Atualize o conteúdo Compose usando o arquivo `deploy/docker-compose.yml` deste repositório. Ele já aponta para a imagem full-stack versionada acima.
4. Configure `DB_PASSWORD`, `OWNER_SETUP_TOKEN` e `MCP_API_TOKEN` no campo de variáveis de ambiente, cada um em sua própria linha.
5. Aplique/atualize o projeto.
6. Verifique que o serviço `db` fica healthy e que `app` inicia sem erro. A inicialização executará as migrations.
7. Acesse `https://freelancer.kadudev.com/setup`.
8. Informe o `OWNER_SETUP_TOKEN`, seu e-mail e uma senha com pelo menos 14 caracteres.
9. Entre em `/login`.

O setup aceita somente a primeira conta proprietária. Após o provisionamento, substitua o valor de `OWNER_SETUP_TOKEN` por outro valor aleatório no ambiente antes de uma futura recriação do container. Não o deixe documentado no repositório.

## Alternativa: deploy manual via GitHub Actions

O repositório também contém o workflow `.github/workflows/deploy-hostinger.yml`. Ele só executa quando:

- O workflow é iniciado na branch `main`.
- O campo de confirmação recebe exatamente `DEPLOY`.
- Os quatro GitHub Secrets abaixo existem.

Configure em GitHub → Settings → Secrets and variables → Actions → New repository secret:

- `HOSTINGER_API_KEY`: API key da Hostinger.
- `DB_PASSWORD`: mesmo valor que será usado pelo PostgreSQL.
- `OWNER_SETUP_TOKEN`: token de primeiro provisionamento.
- `MCP_API_TOKEN`: token Bearer dedicado ao MCP.

Depois, abra Actions → Deploy Kadu Freelancer OS to Hostinger → Run workflow, selecione `main` e digite `DEPLOY`. O workflow aplica o Compose versionado e tenta validar `/healthz`.

Não executar o workflow antes de todos os quatro segredos estarem configurados. O job é serializado para evitar deploys concorrentes.

## Teste funcional após o deploy

- Abrir `/login` em uma janela anônima; a página inicial protegida deve redirecionar para o login.
- Entrar com a conta proprietária.
- Abrir Central de Fontes.
- Importar um CSV de teste, gerar prévia e confirmar.
- Verificar que a oportunidade aparece em Oportunidades e no histórico de importações.
- Clicar em “Analisar” e verificar o Match Score.
- Reiniciar a página e confirmar que os dados persistiram.

Um exemplo CSV pode ser copiado de [opportunity-import-format.md](./opportunity-import-format.md).

## Ativação do Hermes Agent

O Hermes está instalado, mas a autenticação do modelo e a conexão MCP ainda exigem configuração no próprio container. Não há chave de provedor de IA fornecida nesta entrega.

Depois que o app estiver saudável:

1. Entrar na VPS via SSH.
2. Executar `docker exec -it hermes-agent-hermes-1 hermes setup` e autenticar um provedor/modelo.
3. Acrescentar o mesmo `MCP_API_TOKEN` usado pelo app em `/opt/data/.env` do Hermes.
4. Configurar `/opt/data/config.yaml`:

```yaml
mcp_servers:
  kadu_freelancer:
    url: "http://app:3000/mcp"
    headers:
      Authorization: "Bearer ${MCP_API_TOKEN}"
    timeout: 180
    connect_timeout: 30
```

5. Validar no Hermes a descoberta das seis ferramentas MCP e executar leitura + análise de oportunidade.

Hermes não recebe acesso direto ao PostgreSQL, não recebe credenciais OAuth dos marketplaces e não envia propostas ou mensagens. A aprovação e o envio continuam manuais.

## Segurança e reversão

- Não publicar portas do PostgreSQL ou do Hermes.
- Não substituir o volume `kadu-postgres-data` em atualizações.
- Fazer backup do PostgreSQL antes de alterações de schema futuras.
- Não apagar o projeto ou volume Docker para corrigir um container.
- Se a atualização falhar, consultar logs do projeto no Docker Manager antes de tentar novo deploy.
- A VPS continuará na imagem frontend antiga até o procedimento de ativação ser executado.
