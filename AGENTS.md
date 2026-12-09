# AGENTS.md

Instructions for AI coding agents working in this repository. (Committed as part
of the submission: this is the file that steered the AI coding agent while building it.)

## What this is

A product catalogue proof of concept that must grow into the real product.
`api/` is a Node.js + TypeScript (Express) backend; `web/` is a React +
TypeScript (Vite) client. Read `DECISIONS.md` before changing behaviour.

## Architecture rules (do not break these)

- **The client never talks to Fake Store.** All product data goes through
  `api/`. Web code calls the backend only via `web/src/api/client.ts`.
- **Only `api/src/products/sources/*` knows an upstream's data shape.** Everything
  else uses the domain types in `api/src/domain/product.ts`. A new data source
  is a new loader or `ProductRepository` implementation wired in
  `api/src/container.ts`; no other file should change.
- **Email goes through the `EmailSender` port.** A new provider is a new
  adapter plus a case in `container.ts`.
- **"Top rated" is an editorial choice**, configured in
  `api/config/merchandising.json`, not computed from Fake Store ratings (those
  are only a fallback for category pages).
- **Look and feel lives in `web/src/styles/theme.css` (tokens) and
  `web/src/brand.ts` (copy).** Components use CSS variables, never raw colours.
- Configuration comes from environment variables validated in
  `api/src/config.ts`. Never commit secrets; document new variables in
  `api/.env.example`.

## Conventions

- TypeScript strict mode everywhere; no `any`.
- Validate all external input with zod at the boundary (HTTP bodies, query
  params, upstream responses, config).
- Domain errors (`NotFoundError`, `UpstreamError`) are mapped to HTTP in
  `api/src/http/errors.ts`; routes do not build error responses by hand.
- Keep dependencies minimal. Ask before adding a framework.

## Before you say you're done

```bash
npm run typecheck && npm test && npm run build
```

Every acceptance criterion has a test: API behaviour in `api/test/api.test.ts`,
UI flows in `web/src/App.test.tsx`. Add or update a test with every behaviour
change. Do not weaken a test to make it pass.
