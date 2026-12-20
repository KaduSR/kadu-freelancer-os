# This file is also usable independently; production normally uses the root multi-stage Dockerfile.
FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl
COPY backend/package.json ./package.json
RUN npm install --no-audit --no-fund
COPY backend/prisma ./prisma
RUN npx prisma generate
COPY backend/tsconfig.json ./tsconfig.json
COPY backend/src ./src
RUN npm run build && npm prune --omit=dev
ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
