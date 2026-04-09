# Stage 1: Build React frontend
FROM node:20-alpine AS builder

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production server
# node:20-slim (Debian/glibc) instead of alpine — better-sqlite3 native module
# fails on Unraid kernel 6.12 with musl (fcntl64 symbol not found)
FROM node:20-slim

WORKDIR /app

# Install build deps for better-sqlite3 native module
COPY server/package*.json ./
RUN apt-get update && \
    apt-get install -y --no-install-recommends python3 make g++ && \
    npm ci --only=production && \
    npm rebuild better-sqlite3 && \
    apt-get purge -y python3 make g++ && \
    apt-get autoremove -y && \
    rm -rf /var/lib/apt/lists/*

# Copy server code
COPY server/ ./

# Copy built frontend from builder
COPY --from=builder /app/client/dist ./dist

# Create data directory and set ownership
RUN mkdir -p /app/data && chown -R node:node /app

USER node

EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://127.0.0.1:3005/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "index.js"]
