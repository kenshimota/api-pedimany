FROM node:24-alpine AS builder

ARG VERSION=dev
LABEL org.opencontainers.image.version=$VERSION

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-alpine AS runtime

ARG VERSION=dev
LABEL org.opencontainers.image.version=$VERSION

ENV NODE_ENV=production

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/.sequelizerc ./.sequelizerc
COPY --from=builder /app/src/config/sequelize.cjs ./src/config/sequelize.cjs
COPY --from=builder /app/src/database/migrations ./src/database/migrations
COPY --from=builder /app/src/database/seeders ./src/database/seeders
COPY --from=builder /app/scripts/create-database.js ./scripts/create-database.js
COPY --from=builder /app/scripts/create-super-admin.js ./scripts/create-super-admin.js
COPY --from=builder /app/scripts/super-admin.prompts.js ./scripts/super-admin.prompts.js

USER node

EXPOSE 3000

CMD ["node", "dist/server.js"]
