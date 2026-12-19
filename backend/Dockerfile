FROM node:24-alpine AS build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --ignore-scripts
COPY backend/ ./
COPY docs/ /app/docs/
RUN npm run prisma:generate && npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --omit=dev --ignore-scripts \
    && mkdir -p uploads && chown node:node uploads
COPY --from=build /app/backend/dist ./dist
COPY --from=build /app/docs /app/docs
COPY --from=build /app/backend/prisma ./prisma
COPY --from=build /app/backend/node_modules/.prisma ./node_modules/.prisma
# Prisma CLI needs both engines for offline migrations as the node user.
COPY --from=build /app/backend/node_modules/@prisma/engines/ ./node_modules/@prisma/engines/
USER node
EXPOSE 3000
CMD ["sh", "-c", "if [ -n \"$DATABASE_HOST\" ]; then export DATABASE_URL=\"mysql://${DATABASE_USER:-app_user}:${MYSQL_PASSWORD}@${DATABASE_HOST}:${DATABASE_PORT:-3306}/${DATABASE_NAME:-for_her_fashion_dev}\"; fi; npm run prisma:migrate:deploy && npm run start:prod"]
