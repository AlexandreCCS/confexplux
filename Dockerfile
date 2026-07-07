# [26/06/2026 - Alexandre Carvalho] Container unico: builda o front (Vite) e roda o backend Node
# servindo o build estatico + /api. Consome o MEGA Lux via REST postprocedure.

# 1) build do frontend
FROM node:20-alpine AS fe
WORKDIR /fe
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2) runtime backend
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY backend/ ./
COPY --from=fe /fe/dist ./public
EXPOSE 5191
CMD ["node", "server.js"]
