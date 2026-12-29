# syntax=docker/dockerfile:1.7

# ---------------------------------------------------------------------------
# Tasnim storefront — production image
#
# Multi-stage build producing a non-root, Next.js standalone image with no
# secrets baked in. Configuration is supplied at runtime by the platform
# (see docs/operations/environment.md).
# ---------------------------------------------------------------------------

FROM node:22-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Install exactly what the lockfile pins.
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Optional build-time input: the image CDN allowlist for next/image. Not a secret and
# not required (local images work without it).
ARG BMS_MEDIA_HOSTS=""
ENV BMS_MEDIA_HOSTS=$BMS_MEDIA_HOSTS

# No application configuration is baked into the image: SITE_URL, BMS credentials
# and SESSION_SECRET are supplied at runtime by the platform, so one image can be
# promoted between environments. BMS is contacted for branding/pages during
# prerender and unreachable BMS degrades gracefully, so no key is needed to build.
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Non-root runtime user.
RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 --ingroup nodejs nextjs \
  && apk add --no-cache curl

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

# Liveness only: deep BMS checks would make the container flap during a BMS blip.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
