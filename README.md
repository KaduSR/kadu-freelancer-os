# Kadu Freelancer OS

Dashboard pessoal para centralizar prospecção, análise de oportunidades, propostas e pipeline freelancer.

- Repository: public
- Production URL: https://freelancer.kadudev.com
- Frontend: React, TypeScript, Vite
- Charts: Recharts
- Icons: Lucide React
- UI identity: Kadu Dev Gold Standard
- Frontend image: GHCR
- Reverse proxy: Traefik v3.8
- Planned backend after UI approval: NestJS + PostgreSQL + Prisma
- Planned AI provider: Google Gemini

## Current delivery boundary

The first delivery is a frontend prototype using illustrative data. It has no production API, authentication, database persistence, Gemini integration, or live marketplace connections. Manual opportunity entry is kept in component state only in this prototype.

Do not connect real accounts or store credentials in the browser.

## Local development

Requires Node.js 22 or later.

- npm install
- npm run dev
- npm run build

## Docker

The standalone Dockerfile builds a static Nginx image:

- docker build -t kadu-freelancer-os:frontend .
- docker run --rm -p 8080:80 kadu-freelancer-os:frontend

## Hostinger deployment

This VPS runs two independent Compose projects:

- `traefik`: Traefik v3.8, ports 80/443, Docker provider, shared Docker network `traefik-proxy`, persistent ACME storage volume `traefik-letsencrypt`, and Let's Encrypt HTTP-01 resolver `letsencrypt`.
- `kadu-freelancer-os`: pulls the static frontend image from GHCR and connects to `traefik-proxy`. Traefik routes `freelancer.kadudev.com` to the container's port 80.

Compose definitions are versioned in:

- `deploy/traefik/docker-compose.yml`
- `deploy/docker-compose.yml`

The Let's Encrypt HTTP-01 validation for `freelancer.kadudev.com` succeeded on the VPS and Traefik received the certificate.

To deploy the current image again:

- docker compose pull
- docker compose up -d

Use the Compose files in their respective project directories on the VPS.

## Roadmap

1. Frontend prototype — current phase.
2. UI review and explicit approval.
3. Backend, database and authentication.
4. Gemini analysis and proposal generation.
5. Official integrations where access is approved.
6. Production CI/CD deployment, hardening, backups and monitoring.

## Marketplace compliance

No scraping, browser automation for extraction, or automatic proposal/message submission. Use official approved APIs or user-driven manual import. All proposals must be reviewed and submitted by the user.


## Access control and Hermes

The `/login` page is currently a visual-only preview. It does not authenticate users or protect the Workspace. Do not enter real credentials there. Production access must be enabled through a single-owner backend session before real user or marketplace data is stored.

See [docs/access-and-hermes.md](docs/access-and-hermes.md) for the single-user authentication design, marketplace OAuth/manual-import plan, and private Hermes/MCP communication architecture.
