FROM docker.io/docker/dockerfile:1.4 AS build

# Stage 1: Install dependencies + generate Prisma
# Cache buster: 2026-09-29-auth-fix
FROM node:22-alpine@sha256:0a7108bf6c7bf5de370ffb1a3ed6be93d405b43ff159f681a8d18c0e2bc2e402 AS deps

WORKDIR /app

# Copy package files first for better layer caching
COPY package*.json ./

# Copy Prisma schema BEFORE install so prisma generate can find it
COPY prisma/ ./prisma/

# Install deps (includes prisma generate postinstall)
RUN --mount=type=cache,target=/root/.npm \
    npm install --production=false

# Copy full source
COPY . .

# NEXT_PUBLIC_* values are inlined into the server AND client bundles by
# `next build` (auth baseURL/trustedOrigins, email links, sitemap, Cashfree
# checkout mode), so a prebuilt image must receive them here; runtime env vars
# cannot change them afterwards. Pass with --build-arg. Unset/empty args are
# removed from the build env so the code's own `?? fallback` still applies.
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_CASHFREE_APP_ID
ARG NEXT_PUBLIC_CASHFREE_MODE

# Build the Next.js app
RUN for v in NEXT_PUBLIC_APP_URL NEXT_PUBLIC_CASHFREE_APP_ID NEXT_PUBLIC_CASHFREE_MODE; do \
      eval "[ -n \"\${$v:-}\" ]" || unset "$v"; \
    done && \
    npm run build

# Production image
FROM node:22-alpine@sha256:0a7108bf6c7bf5de370ffb1a3ed6be93d405b43ff159f681a8d18c0e2bc2e402 AS runner

WORKDIR /app

# Copy dependencies from build stage
COPY --from=deps /app/node_modules ./node_modules
# Owned by the runtime user at copy time: a later `chown -R` would duplicate
# the whole .next directory (~700 MB) into another layer.
COPY --from=deps --chown=1001:1001 /app/.next ./.next
COPY --from=deps /app/public ./public
COPY --from=deps /app/package.json ./package.json

# Copy Prisma generated client
COPY --from=deps /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps /app/prisma ./prisma
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nodejs && \
    rm -rf /sbin/apk /usr/bin/apk /etc/apk /var/cache/apk /lib/apk && \
    rm -rf /var/lib/apt /usr/bin/apt* /usr/bin/dpkg* 2>/dev/null || true

RUN mkdir -p /app/.next/cache/images && chown -R nodejs:nodejs /app/.next/cache

USER nodejs

EXPOSE 3000

ENV PORT 3000
ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED=1

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npm", "start"]
