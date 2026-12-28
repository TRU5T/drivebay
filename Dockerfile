FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY src ./src
COPY public ./public
ENV NODE_ENV=production DATA_DIR=/data CONFIG_DIR=/config PORT=8080 UV_THREADPOOL_SIZE=16
RUN mkdir -p /data /config
VOLUME /config
EXPOSE 8080
HEALTHCHECK --interval=60s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Starts as root only to take on PUID:PGID, then drops root before serving.
CMD ["node", "src/server.js"]
