# syntax=docker/dockerfile:1
# wavival-os image (container dependencies standard, engineering-standards).
#   deps     pnpm install from pnpm-lock.yaml, nothing else
#   dev      deps plus git and the source: local and dev (next dev), CI checks
#   build    `pnpm build`: the Next.js standalone server in .next/standalone
#   runtime  the standalone server on node, non-root, read-only files
# Dependencies install only here, when the image is built: a source change
# reuses the dependency layer, only a manifest or lockfile change reinstalls.
#
# NODE_VERSION comes from .nvmrc (Compose and CI pass it). The base image is
# pinned by digest; the deps stage fails when it does not match .nvmrc, so a
# version bump also needs a new digest.
ARG NODE_VERSION

FROM node:${NODE_VERSION}-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS deps
ARG NODE_VERSION
RUN node -e 'const [v, want] = [process.versions.node, process.argv[1]]; if (v !== want && !v.startsWith(want + ".")) { console.error(`node image is ${v}, .nvmrc is ${want}`); process.exit(1) }' "${NODE_VERSION:?NODE_VERSION build argument is required}"
ENV COREPACK_HOME=/opt/corepack \
    NEXT_TELEMETRY_DISABLED=1 \
    TZ=America/Bogota
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS dev
# git and jq: the engineering-standards git and Claude Code hooks, installed
# from the dev container (node_modules/@lumina-w/dev-standards/setup.sh).
RUN apt-get update \
    && apt-get install --yes --no-install-recommends git jq ca-certificates \
    && rm -rf /var/lib/apt/lists/*
# Compose and CI bind-mount the checkout over this copy; node_modules stays
# the image's own (an anonymous volume in Compose).
COPY . .
EXPOSE 3001
CMD ["pnpm", "run", "dev"]

FROM deps AS build
COPY . .
RUN pnpm run build

FROM node:${NODE_VERSION}-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    TZ=America/Bogota \
    HOSTNAME=0.0.0.0 \
    PORT=3001
WORKDIR /app
RUN groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --no-create-home app
# Files stay owned by root and read-only for the app user.
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER app
EXPOSE 3001
# The root sends an unauthenticated request to the sign-in route.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3001/', { redirect: 'manual' }).then((response) => { const signIn = response.status === 307 && response.headers.get('location') === 'http://127.0.0.1:3001/entrar'; process.exit(response.ok || signIn ? 0 : 1); }, () => process.exit(1))"]
CMD ["node", "server.js"]
