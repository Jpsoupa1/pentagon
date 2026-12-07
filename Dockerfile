FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Versão do service worker (sem .git na imagem). O workflow passa o commit.
ARG GIT_SHA
ENV VERCEL_GIT_COMMIT_SHA=${GIT_SHA}
ENV NEXT_OUTPUT=standalone
RUN npm run build
# Migrações + seeds num arquivo só; pg-native é opcional e não existe aqui.
RUN npx esbuild scripts/migrar-docker.ts --bundle --platform=node --format=esm \
      --target=node24 --external:pg-native --outfile=migrar.mjs \
      --banner:js="import { createRequire } from 'module'; const require = createRequire(import.meta.url);"

FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/migrar.mjs ./migrar.mjs
COPY --from=build --chown=nextjs:nodejs /app/drizzle ./drizzle
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/login').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["entrypoint.sh"]
CMD ["node", "server.js"]
