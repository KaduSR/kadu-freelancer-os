# Kadu Freelancer OS

Dashboard pessoal para centralizar prospecção, análise de oportunidades, propostas e pipeline freelancer.

- Repository: private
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

The GitHub Actions workflow builds and publishes the frontend image to GHCR on changes to main. Before VPS deployment:
1. Inspect the current Traefik Compose configuration and network.
2. Confirm the Traefik certificate resolver name.
3. Make the GHCR package publicly pullable or configure private registry authentication on the VPS.
4. Add the freelancer.kadudev.com DNS A record in the authoritative Cloudflare zone.
5. Deploy with the existing Traefik instance without replacing its project.

## Roadmap

1. Frontend prototype — current phase.
2. UI review and explicit approval.
3. Backend, database and authentication.
4. Gemini analysis and proposal generation.
5. Official integrations where access is approved.
6. Production hardening, backups and monitoring.

## Marketplace compliance

No scraping, browser automation for extraction, or automatic proposal/message submission. Use official approved APIs or user-driven manual import. All proposals must be reviewed and submitted by the user.