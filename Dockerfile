FROM node:24-bookworm-slim AS glass
WORKDIR /app/frontend/liquid-glass
COPY frontend/liquid-glass/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/liquid-glass/ ./
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY . .
COPY --from=glass /app/.italyguksi/liquid-ui /app/.italyguksi/liquid-ui
CMD ["node", "server.js"]
