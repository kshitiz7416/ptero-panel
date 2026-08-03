FROM node:22-alpine

RUN apk add --no-cache bash

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server.js ./
COPY public ./public

ENV PORT=3000
ENV DATA_DIR=/ptero-panel/data
VOLUME ["/ptero-panel/data"]

EXPOSE 3000
CMD ["node", "server.js"]