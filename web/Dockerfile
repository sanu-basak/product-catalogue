# Build context is the repository root (npm workspaces share one lockfile).
FROM node:20-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY web/package.json web/
RUN npm ci --workspace web
COPY web web
RUN npm run build --workspace web

# Static files + reverse proxy for /api, so the browser only talks to one origin.
FROM nginx:1.27-alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/web/dist /usr/share/nginx/html
EXPOSE 80
