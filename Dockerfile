FROM node:22-bookworm-slim

ENV NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY index.js openapi.json ./

EXPOSE 3000

USER node

CMD ["node", "index.js"]
