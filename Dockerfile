# syntax=docker/dockerfile:1.7

ARG NODE_VERSION=22

###############################################################
# Dependencies
###############################################################

FROM node:${NODE_VERSION}-alpine AS deps

RUN apk add --no-cache \
    libc6-compat \
    openssl \
    python3 \
    make \
    g++

WORKDIR /app

COPY package.json package-lock.json* ./

RUN npm install --no-audit --no-fund

###############################################################
# Builder
###############################################################

FROM deps AS builder

WORKDIR /app

COPY . .

RUN npx prisma generate

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

#
# Build Arguments
#
# Required because Next.js validates env variables during build.
#

ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_RAZORPAY_KEY_ID=

ARG DATABASE_URL=postgresql://build:build@localhost:5432/build?schema=public
ARG AUTH_SECRET=build-placeholder
ARG APP_ENCRYPTION_KEY=build-placeholder
ARG AUTH_URL=http://localhost:3000

ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_RAZORPAY_KEY_ID=$NEXT_PUBLIC_RAZORPAY_KEY_ID

ENV DATABASE_URL=$DATABASE_URL
ENV AUTH_SECRET=$AUTH_SECRET
ENV APP_ENCRYPTION_KEY=$APP_ENCRYPTION_KEY
ENV AUTH_URL=$AUTH_URL

RUN npm run build

###############################################################
# Production
###############################################################

FROM node:${NODE_VERSION}-alpine AS runner

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN apk add --no-cache libc6-compat openssl

RUN addgroup -S nodejs -g 1001 \
    && adduser -S nextjs -u 1001 -G nodejs

WORKDIR /app

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/scripts ./scripts

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME=0.0.0.0

CMD ["node","server.js"]