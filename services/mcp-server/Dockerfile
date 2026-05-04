# CallistoAI MCP Server Dockerfile - Multi-stage build
FROM node:18-alpine AS builder

WORKDIR /app

# Install dependencies with explicit esbuild handling
COPY package*.json ./
COPY tsconfig.json ./
RUN npm cache clean --force && \
    npm ci --prefer-offline --no-audit

# Copy source code
COPY src/ ./src/

# Build TypeScript
RUN npm run build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Create non-root user first (before copying files)
RUN addgroup -g 1001 -S callisto && \
    adduser -S callisto -u 1001

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm cache clean --force && \
    npm ci --only=production --prefer-offline --no-audit

# Copy built app from builder
COPY --from=builder /app/dist ./dist

# Change ownership to non-root user
RUN chown -R callisto:callisto /app

# Switch to non-root user
USER callisto

# Expose MCP server port
EXPOSE 3002

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3002/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))" || exit 1

# Start the MCP server
CMD ["node", "dist/index.js"]
