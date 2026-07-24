# ---- Base image ----
FROM node:22-alpine

# Create app directory
WORKDIR /usr/src/app

# Install production dependencies first (better layer caching)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy application source
COPY . .

# Run as the built-in non-root user for safety
USER node

ENV NODE_ENV=production
EXPOSE 3000

# Basic container healthcheck hitting the /health endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
