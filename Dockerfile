FROM oven/bun:1-alpine

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY src ./src

RUN mkdir -p /data && chown bun:bun /data
USER bun

ENV DB_PATH=/data/games.db
VOLUME /data

CMD ["bun", "src/bot.ts"]
