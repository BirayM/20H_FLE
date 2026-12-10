# ==============================================================================
# Multi-stage Dockerfile pour 20H-FLE sur Cloud Run
# ==============================================================================

# Étape 1 : Construction et compilation TypeScript
FROM node:20-slim AS builder

WORKDIR /app

# Outils de compilation natifs pour better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json tsconfig.client.json ./
COPY src/ ./src/
COPY public/ ./public/
COPY design/ ./design/

RUN npm run build

# Étape 2 : Image d'exécution minimale de production
FROM node:20-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_PATH=/mnt/data/20h-fle.db

# Création du point de montage persistant pour le volume GCS
RUN mkdir -p /mnt/data && chown -R node:node /mnt/data

COPY package.json package-lock.json ./

# Dépendances de production uniquement
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
 && npm ci --omit=dev \
 && apt-get purge -y --auto-remove python3 make g++ \
 && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY --from=builder /app/design ./design

USER node

EXPOSE 3000

CMD ["node", "dist/server.js"]
