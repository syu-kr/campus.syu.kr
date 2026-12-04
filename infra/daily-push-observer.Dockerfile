FROM node:24.22.1-bookworm-slim AS base
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
COPY vendor/ ./vendor/
RUN npm ci --ignore-scripts --omit=optional --no-audit --no-fund

COPY scripts/observe-daily-push.ts scripts/daily-push-terminal-observation.ts ./scripts/
COPY lib/korea-time.ts ./lib/
COPY lib/server/daily-push-slot.ts ./lib/server/
RUN ./node_modules/.bin/tsc --ignoreConfig --target ES2022 --module NodeNext --strict --skipLibCheck \
    --outDir compiled scripts/observe-daily-push.ts

FROM base AS runtime-dependencies
COPY package.json package-lock.json ./
# Reuse the root lock entries for the observer's only runtime dependency.
RUN node -e 'const fs = require("node:fs"); \
    const { name, version, dependencies } = require("./package.json"); \
    const lock = require("./package-lock.json"); \
    const runtime = { name, version, dependencies: { "google-auth-library": dependencies["google-auth-library"] } }; \
    lock.packages[""] = runtime; \
    fs.writeFileSync("package.json", JSON.stringify(runtime)); \
    fs.writeFileSync("package-lock.json", JSON.stringify(lock));' \
    && npm ci --omit=optional --ignore-scripts --no-audit --no-fund

FROM base
COPY --from=runtime-dependencies /app/node_modules ./node_modules
COPY --from=build /app/compiled ./compiled
USER node
ENTRYPOINT ["node", "compiled/scripts/observe-daily-push.js"]
