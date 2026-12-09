# AI usage

## Tools and models

| Tool | Used for |
|---|---|
| **Claude Code** (desktop app, Code tab) running **Claude Opus 5.5** (`claude-opus-5-5`) | Reading the brief (PDF), planning, writing the code, tests and docs, running tests and builds, and driving the app in a built-in browser for a manual check of the acceptance criteria |

No other AI tools were used.

## Agent instruction files

- [`AGENTS.md`](AGENTS.md) holds the architecture rules and conventions the agent
  must follow in this repo: client never calls Fake Store, upstream shapes stay
  in `sources/`, email through the port, tokens for styling, zod at every
  boundary, and "typecheck + test + build before saying done". It doubles as
  onboarding notes for the next engineer, human or AI.

## The plan

The agent was given the full challenge brief and told to complete it end to end.
Before writing any code it produced this plan, which the build followed:

1. **Stack:** React + TS (Vite) web, Node + TS (Express) API, npm workspaces.
   Web over mobile for reviewer setup time.
2. **Make the three named change-points into seams:** a `ProductRepository`
   port with Fake Store as one adapter, design tokens for styling, and an
   `EmailSender` port.
3. **Treat "I have chosen 5 top-rated products" as editorial config,** not
   the Fake Store rating. Use rating only as the category-page fallback.
4. **Get real email with no accounts:** SMTP to Mailpit in Docker Compose,
   console transport without Docker.
5. **Make one test per acceptance criterion at both layers:** supertest
   for the API, Testing Library for the UI. Fake only the network.
6. **Docker Compose up = whole stack.** Since Docker wasn't available on the
   build machine, verify it in CI with a smoke test that sends a real enquiry
   and checks the Mailpit inbox.
7. **Docs last:** README, DECISIONS.md, this file, and the PR description.

## Key prompts and moments that shaped the solution

1. **"Complete this task"**, given the full brief PDF. The most important
   steering came from the brief itself. The agent was told to treat the
   *"data source, look and feel, and email provider are all expected to
   change"* sentence as the main design requirement. Each one became an
   explicit seam (see DECISIONS.md, "How the design supports growth").
2. **Reading "GIVEN I have chosen 5 products"** literally led to the
   merchandising config, instead of the obvious-but-wrong "sort by Fake Store
   rating". The same reasoning decided not to top up the home page when an id
   is missing (assumption A2).
3. **No local Docker.** Rather than ship an unverified `docker compose up`,
   the agent added a CI job that runs exactly the README command. It then
   asserts that the home page has 5 products, search works, the SPA fallback
   works, and an enquiry reaches the Mailpit inbox.
4. **Manual run-through in a real browser** against the live Fake Store API,
   clicking through each acceptance criterion. This is what caught the search
   bug below.

## Where the AI got things wrong, and how it was caught

| What went wrong | How it was caught | Fix |
|---|---|---|
| **Search used substring matching**, so searching `men` also returned four *women's* clothing products (and `women jacket` was only right by luck). The unit tests passed because they never tested this case. | Manual browser run-through of the search criterion. | Changed to word-prefix matching and added a regression test: "does not match men inside women". |
| **Serving stale data on upstream failure retried the upstream on every request.** Each request would wait for the 5 s timeout while Fake Store was down. | Code review of `SnapshotProductRepository` before writing its tests. | After a failed refresh, keep serving the stale snapshot and back off for another TTL. Tested. |
| **Wrong pino type import** (`pino.Logger` under NodeNext ESM). | `npm run typecheck`. Vitest doesn't typecheck, so the tests had passed. | Import the `Logger` type directly. This is why the AGENTS.md "done" check includes typecheck, not just tests. |
| **Dockerfiles copied only one workspace's `package.json`** before `npm ci`. With a shared workspace lockfile this risks `npm ci` failing on the missing workspace. | Review of the Dockerfiles, since they couldn't be run locally. | Copy both manifests in both images. The CI smoke job is the real check. |
| Minor: an Express caching middleware was needlessly wrapped in the async error handler; React Router v7 deprecation warnings appeared in test output. | Code review; test output. | Simplified the middleware; opted in to the v7 flags. |

## Ownership

All code, tests and documentation in this repository were generated with
Claude Code and then reviewed by me. I can explain and defend each decision,
including those the AI proposed. The decision log is in [DECISIONS.md](DECISIONS.md).
