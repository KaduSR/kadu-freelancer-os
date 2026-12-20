# Kadu Freelancer OS

Dashboard pessoal para centralizar prospecção, análise de oportunidades, propostas e pipeline freelancer.

- Repository: public
- Target URL: https://freelancer.kadudev.com
- Frontend: React, TypeScript, Vite
- Charts: Recharts
- Icons: Lucide React
- UI identity: Kadu Dev Gold Standard
- Runtime: Docker + Nginx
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

- docker build -t kadu-freelancer-os:frontend .
- docker run --rm -p 8080:80 kadu-freelancer-os:frontend

## Deploy

The GitHub Actions workflow builds and publishes the frontend image to GHCR on changes to main.

The repository visibility and GHCR container package visibility are separate. Before the Hostinger VPS can pull the image anonymously, change the container package visibility to **Public** in GitHub Packages:
1. Open https://github.com/users/KaduSR/packages/container/package/kadu-freelancer-os
2. Open **Package settings**.
3. In **Danger Zone**, choose **Change visibility** → **Public**.
4. Confirm the change.

Then confirm the DNS A record in the authoritative Cloudflare zone:
- Name: freelancer
- Type: A
- Content: 187.77.230.183
- Proxy: DNS only during initial certificate issuance

The Hostinger Traefik defaults for this VPS template use the shared `traefik-proxy` Docker network and the `letsencrypt` certificate resolver. See `deploy/docker-compose.yml`.

Deploy as a separate Compose project; do not replace the existing Traefik project.

## Roadmap

1. Frontend prototype — current phase.
2. UI review and explicit approval.
3. Backend, database and authentication.
4. Gemini analysis and proposal generation.
5. Official integrations where access is approved.
6. Production hardening, backups and monitoring.

## Marketplace compliance

No scraping, browser automation for extraction, or automatic proposal/message submission. Use official approved APIs or user-driven manual import. All proposals must be reviewed and submitted by the user.