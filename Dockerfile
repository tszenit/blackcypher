FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm run bundle

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/release/server.mjs ./
ENV HOST=0.0.0.0 PORT=3180 DATA_DIR=/data NODE_ENV=production
EXPOSE 3180
# El disco puede llegar con dueño root: se entrega al usuario node y se sigue sin privilegios.
CMD ["sh","-c","mkdir -p /data && chown -R node:node /data && exec setpriv --reuid=node --regid=node --init-groups node server.mjs"]
