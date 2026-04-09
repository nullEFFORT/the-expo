# Stage 1: Build React frontend
FROM node:20-alpine AS builder

WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Production server
FROM node:20-alpine

WORKDIR /app

# Install build deps for better-sqlite3 native module, compile, then remove in same layer
COPY server/package*.json ./
RUN apk add --no-cache --virtual .build-deps python3 make g++ && \
    npm ci --only=production && \
    apk del .build-deps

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
