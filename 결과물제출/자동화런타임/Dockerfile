FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY core.mjs store.mjs images.mjs engine.mjs server.mjs notion-config.json ./
COPY fixture.mjs fixture-server.mjs test-seeds.json ./
ENV NODE_ENV=production MISSION43_DATA=/data MISSION43_BIND=0.0.0.0 PORT=8787
USER node
CMD ["node","server.mjs"]
