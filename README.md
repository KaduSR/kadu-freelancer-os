# Kadu Freelancer OS

Dashboard pessoal para centralizar prospecção, análise de oportunidades, propostas e pipeline freelancer.

- Repository: public
- Target URL: https://freelancer.kadudev.com
- Frontend: React, TypeScript, Vite
- Charts: Recharts
- Icons: Lucide React
- UI identity: Kadu Dev Gold Standard
- Initial VPS runtime: Node.js 22 + Vite build + static serving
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

## Initial Hostinger deployment

The initial VPS Compose deployment uses the public `node:22-alpine` image, clones this public repository, builds the frontend on container startup and serves the generated static files. This avoids the current GitHub Container Registry package-scope limitation.

The separate Compose project connects to the existing Hostinger Traefik network `traefik-proxy` and uses the `letsencrypt` certificate resolver. It does not replace the existing Traefik project.

Before domain access works, configure the DNS A record in the authoritative Cloudflare zone:

- Name: freelancer
- Type: A
- Content: 187.77.230.183
- Proxy: DNS only during initial certificate issuance

## Roadmap

1. Frontend prototype — current phase.
2. UI review and explicit approval.
3. Backend, database and authentication.
4. Gemini analysis and proposal generation.
5. Official integrations where access is approved.
6. Production Docker image, CI/CD deployment, hardening, backups and monitoring.

## Marketplace compliance

No scraping, browser automation for extraction, or automatic proposal/message submission. Use official approved APIs or user-driven manual import. All proposals must be reviewed and submitted by the user.
