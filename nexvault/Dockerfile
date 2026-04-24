# ── Stage 1: CSS build ────────────────────────────────────
FROM node:20-alpine AS css-builder

WORKDIR /build

COPY package*.json ./
RUN npm ci --include=dev

COPY tailwind.config.js postcss.config.js ./
COPY public/css/input.css ./public/css/
COPY views/ ./views/

RUN npm run build:css

# ── Stage 2: Production image ─────────────────────────────
FROM node:20-alpine AS production

# Security: run as non-root
RUN addgroup -g 1001 -S nexvault && adduser -u 1001 -S nexvault -G nexvault

WORKDIR /app

# Install only production deps
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application
COPY --chown=nexvault:nexvault . .

# Copy built CSS from stage 1
COPY --from=css-builder --chown=nexvault:nexvault /build/public/css/main.css ./public/css/main.css

# Create runtime dirs
RUN mkdir -p logs public/uploads && chown -R nexvault:nexvault logs public/uploads

USER nexvault

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/ | grep -c NexVault || exit 1

CMD ["node", "server.js"]
