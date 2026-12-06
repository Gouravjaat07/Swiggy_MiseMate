# Swiggy MiseMate — production image (web/API + worker share it).
#   web:    node server.mjs
#   worker: node server/jobs/worker.mjs
# Requires at runtime: NODE_ENV=production, MONGODB_URI, MONGODB_DB_NAME,
# SESSION_SECRET (32+ chars). Never bake secrets into this image.

FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
# Full install (devDeps needed for the Vite build). npm ci is deterministic.
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
# Drop dev-only weight for the runtime stage (tests, sources stay for stack
# traces; node_modules pruned to production below in the final stage).

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
COPY --from=build /app/server.mjs ./server.mjs
# The translation cache validator reads the English catalogue at runtime.
COPY --from=build /app/src/i18n/locales ./src/i18n/locales
# Note: deploy-seed/verify scripts import .ts sources via tsx (a devDependency),
# so they run from a checkout or CI job with devDependencies — never from
# this image. See docs/PRODUCTION_DEPLOYMENT.md.
RUN groupadd -r appuser && useradd -r -g appuser appuser \
  && chown -R appuser:appuser /app
USER appuser
EXPOSE 3001
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.mjs"]
