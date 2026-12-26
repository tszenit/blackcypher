FROM node:24-bookworm-slim
WORKDIR /app
COPY dist/index.html dist/atlas.png dist/app.webmanifest dist/icon-192.png dist/icon-512.png dist/sobre.jpg ./dist/
COPY dist/assets/ ./dist/assets/
COPY dist/panel/ ./dist/panel/
COPY release/server.mjs ./
RUN chmod -R a+rX /app && mkdir -p /data && chown node:node /data
ENV HOST=0.0.0.0 PORT=3180 DATA_DIR=/data NODE_ENV=production
VOLUME ["/data"]
EXPOSE 3180
USER node
CMD ["node","server.mjs"]
