FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY --chown=node:node package.json events.js server.js seed.js ./
COPY --chown=node:node public ./public
ENV HOST=0.0.0.0 PORT=3000 DB_PATH=/data/openvenue.sqlite
USER node
EXPOSE 3000
CMD ["node", "server.js"]
