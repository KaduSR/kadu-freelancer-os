# KaduDev CRM + n8n — deployment and operation

## Scope

This branch adds a B2B prospecting CRM to Kadu Freelancer OS while preserving the existing freelance-opportunity workspace.

- CRM UI: `/prospects` (sidebar: Leads e empresas)
- Company/contact/prospect data: PostgreSQL via Prisma.
- Authentication: existing owner-only setup/login flow; Argon2id password hashing and server-side sessions.
- n8n: separate Docker project and separate PostgreSQL database.
- Inbound n8n integration: `POST /api/integrations/n8n/prospects`, protected by `Authorization: Bearer <N8N_API_TOKEN>`.
- AI qualification: `GET /api/integrations/n8n/prospects?status=NEW&limit=25` and `POST /api/integrations/n8n/prospects/:id/qualification`, protected by the same token.
- Outreach: not automated. The first workflows only discover and qualify. No WhatsApp, email or marketplace messages are sent.

## Hostinger Docker Manager projects

Deploy both projects independently. Keep the existing `kadu-freelancer-os`, `barbersync-ai`, `fastorder-ai`, `hermes-agent`, `omniroute-ur1c` and `traefik` projects untouched.

### 1. DNS

The authoritative nameservers observed for `kadudev.com` on 2026-12-28 are Cloudflare (`mcgrory.ns.cloudflare.com` and `nadia.ns.cloudflare.com`). Add or verify the records in the **Cloudflare DNS dashboard**, not only in Hostinger's DNS zone.

| Type | Name | Content |
|---|---|---|
| A | `crm` | `187.77.230.183` |
| A | `n8n` | `187.77.230.183` |

A DNS propagation check returned Cloudflare anycast IPs for `crm` (proxied), but no authoritative record for `n8n`. Verify that `crm`'s origin content is the VPS IP and add the missing `n8n` record in Cloudflare.

For initial Let's Encrypt HTTP certificate issuance, temporarily set both records to **DNS only** (grey cloud). Once Traefik has issued certificates and HTTPS has been verified, Cloudflare proxy can be enabled with SSL/TLS mode **Full (strict)**.

Do not replace or reset existing website, mail, SPF, DKIM or DMARC records. Hostinger accepted matching records in its own DNS list, but those records alone do not update the authoritative Cloudflare zone.

### 2. CRM project

Use `deploy/crm-docker-compose.yml` in a new Docker project named `kadudev-crm`.

Provide independent secrets as Docker project environment variables:

- `DB_PASSWORD` — random 32-byte hex string.
- `OWNER_SETUP_TOKEN` — random one-time first-owner setup token.
- `MCP_API_TOKEN` — random service token for trusted agent integrations.
- `N8N_API_TOKEN` — random service token shared with the two n8n HTTP credentials.

PostgreSQL has an internal-only network and a named persistent volume. The app is routed by the existing Traefik network; no database or application host port is published.

After the first image is healthy, open `https://crm.kadudev.com/setup`, provide the setup token, your email, and a password of at least 14 characters. The setup route refuses to create a second user. Then sign in at `/login`.

### 3. n8n project

Use `deploy/n8n-docker-compose.yml` in a new Docker project named `kadudev-n8n`.

Provide:

- `N8N_DB_PASSWORD` — independent random 32-byte hex string.
- `N8N_ENCRYPTION_KEY` — independent random 32-byte hex string; keep it stable for the lifetime of the n8n data volume.
- `N8N_VERSION` — pin to `3.5.5` (current stable used for this deployment).
- `N8N_RUNNERS_AUTH_TOKEN` — independent random 32-byte hex token shared by n8n and the runner sidecar.

The editor is routed through Traefik at `https://n8n.kadudev.com`. PostgreSQL and n8n have persistent named volumes and no published host ports. The JavaScript Code nodes run through the isolated external task-runner service on the internal Docker network. This is a single-instance deployment without Redis/queue mode. Complete n8n's first-user setup immediately after deployment.

## n8n credentials

Import the JSON files from `n8n/workflows/`.

Create these credentials in n8n:

1. **Google Places API Key** — Header Auth; header name `X-Goog-Api-Key`; value is your Google Places API key.
2. **KaduDev CRM API** — Header Auth; header name `Authorization`; value `Bearer <N8N_API_TOKEN>`.
3. **OpenAI API Bearer** — Header Auth; header name `Authorization`; value `Bearer <OPENAI_API_KEY>`.

Select the saved credentials in the corresponding HTTP Request nodes. Never paste API keys into node JSON or commit them to Git.

## Workflows

### 01 — Google Places discovery

Manual Trigger → search parameters → Google Places Text Search → normalize results → CRM ingestion.

Start with a small query and one city. Verify the data in the CRM before increasing search volume. The Google Places API has billing, attribution and data-retention rules; configure quotas and use the data in accordance with Google's current terms.

### 02 — AI lead qualification

Manual Trigger → load NEW leads → OpenAI structured JSON → validate score → update the CRM.

The prompt tells the model not to invent facts or claim unverified operational problems. Leads with insufficient evidence should receive a low score and an explicit reason. This workflow does not initiate contact.

Both workflows ship inactive. Run manually first and inspect outputs before considering scheduling.

## Security controls

- No public registration after the first owner is created.
- Passwords hashed with Argon2id; sessions stored in PostgreSQL.
- Cookies are HttpOnly, Secure and SameSite=Strict in production.
- CRM service endpoint requires a separate Bearer token and is rate-limited.
- Opt-out is stored on both prospect and contact; blocked records cannot be qualified back into contact status.
- No public PostgreSQL port and no public MCP or n8n internal service port.
- Keep all secrets in Hostinger project environment variables or n8n credential storage, never in Git.

## Verification checklist

- [ ] `https://crm.kadudev.com/healthz` returns HTTP 200.
- [ ] `/login` is shown when not authenticated.
- [ ] First owner can be provisioned once and logged in.
- [ ] A manual test prospect persists after refresh.
- [ ] A duplicate company/source does not create duplicate prospects.
- [ ] Opt-out remains blocked after refresh and API attempts.
- [ ] `https://n8n.kadudev.com` shows n8n login.
- [ ] Workflow 01 imports a small test batch and writes rows into CRM.
- [ ] Workflow 02 writes score and qualification reason into CRM.
- [ ] No outbound WhatsApp/email messages are sent by either workflow.

## Rollback

Do not delete project volumes for rollback. Stop or revert the CRM app image while preserving `kadudev-crm` PostgreSQL volume; same for n8n. Back up PostgreSQL before applying later schema migrations.
