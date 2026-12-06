FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci \
    && npm install --no-save --no-package-lock --no-audit --no-fund mkdirp@^1.0.4

COPY prisma ./prisma
RUN npx prisma generate

COPY app.js ./
COPY bin ./bin
COPY app ./app
COPY docs ./docs
COPY labels ./labels
COPY scripts ./scripts

RUN mkdir -p /app/uploads /app/files /app/logs /app/locales

ENV NODE_ENV=production
ENV PORT=5017

EXPOSE 5017

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS http://localhost:5017/swagger.json || exit 1

CMD ["node", "bin/run.js"]
