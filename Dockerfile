# Build the React workspace.
FROM node:22-alpine AS frontend-build
WORKDIR /workspace
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

# Build the API and generate Prisma Client.
FROM node:22-alpine AS api-build
WORKDIR /api
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY backend/prisma ./prisma
RUN npx prisma generate
COPY backend/tsconfig.json ./tsconfig.json
COPY backend/src ./src
RUN npm run build
RUN npm prune --omit=dev

# One same-origin runtime serves React, REST API, auth and MCP.
FROM node:22-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache openssl \
  && addgroup -S app \
  && adduser -S app -G app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=api-build --chown=app:app /api/node_modules ./node_modules
COPY --from=api-build --chown=app:app /api/dist ./dist
COPY --from=api-build --chown=app:app /api/prisma ./prisma
COPY --from=api-build --chown=app:app /api/package.json ./package.json
COPY --from=frontend-build --chown=app:app /workspace/dist ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=5 CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
