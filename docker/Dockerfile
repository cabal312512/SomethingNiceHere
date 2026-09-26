FROM node:24-alpine AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1
RUN npm install --prefix /tooling pnpm@11.19.0
ENV PATH="/tooling/node_modules/.bin:${PATH}"
COPY . .
RUN pnpm install --frozen-lockfile && pnpm build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV APP_ENV=production HOST=0.0.0.0 PORT=8787
COPY --from=build --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=node:node /app/apps/web/dist ./apps/web/dist
USER node
EXPOSE 8787
CMD ["node", "apps/api/dist/server.js"]
