FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run generate && npm run build

FROM build AS production-deps
RUN npm prune --omit=dev

FROM node:22-bookworm AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/package.json ./package.json
EXPOSE 3001
CMD ["node", "dist/main.js"]
