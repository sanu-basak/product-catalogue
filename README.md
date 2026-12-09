# Product Catalogue: proof of concept

Customers browse a catalogue, search it, view products and send an enquiry
that lands in the sales inbox. Product data comes from the
[Fake Store API](https://fakestoreapi.com), always via our own backend.

| | |
|---|---|
| **Client** | React 18 + TypeScript (Vite, React Router) |
| **Backend** | Node.js 20 + TypeScript (Express, zod) |
| **Email (local)** | [Mailpit](https://mailpit.axllent.org/), a fake SMTP inbox in Docker. No accounts needed |

More documents:
[DECISIONS.md](DECISIONS.md) (assumptions, cuts, how it grows) ·
[AI_USAGE.md](AI_USAGE.md) (how AI was used) ·
[AGENTS.md](AGENTS.md) (agent instructions)

---

## Run it (Docker: one command)

Needs Docker Desktop (or Docker Engine with Compose v2).

```bash
docker compose up --build
```

| What | URL |
|---|---|
| Web app | http://localhost:8080 |
| Sales inbox (every enquiry email lands here) | http://localhost:8025 |

The first build takes about 1–2 minutes. Stop it with `Ctrl+C`, then run `docker compose down`.

No configuration is required. To change a default (for example the sales
inbox address), create a `.env` file next to `docker-compose.yml`:

```bash
SALES_INBOX=sales@yourcompany.test
PRODUCT_SOURCE=fixture   # use the bundled product snapshot if fakestoreapi.com is down
```

## Run it without Docker (for development)

Needs Node.js 20+.

```bash
npm install
npm run dev
```

- Web app: http://localhost:5173 (Vite proxies `/api` to the API on :4000)
- Enquiry emails are **printed to the API log** (`EMAIL_TRANSPORT=console`).
  To use a real SMTP server, copy `api/.env.example` to `api/.env` and set the `SMTP_*` values.

## Test it

```bash
npm test            # API (vitest + supertest) and web (vitest + Testing Library)
npm run typecheck
npm run build
```

What the tests cover:

| Acceptance criterion | API test (`api/test/`) | UI test (`web/src/App.test.tsx`) |
|---|---|---|
| Home shows the 5 chosen top-rated products | `api.test.ts` › GET /api/home | Home page |
| Category shows top-rated + additional products | `api.test.ts`, `catalogueService.test.ts` | Category page |
| Search shows only matching products | `api.test.ts`, `text.test.ts` | Search |
| Product tile opens the details page | `api.test.ts` › GET /api/products/:id | Product page |
| Enquiry emails sales and thanks the customer | `api.test.ts` › POST /api/enquiries | Enquiry |

The tests also cover the unhappy paths: validation errors, unknown ids, a
failing product source (served from the stale cache), a failing email provider,
rate limiting and HTML escaping. CI (`.github/workflows/ci.yml`) runs all of
the above. It then starts the real Docker stack and checks that an enquiry
arrives in the Mailpit inbox.

### Manual check of the acceptance criteria

1. http://localhost:8080 shows 5 **Top rated** products.
2. Click **Electronics** to see *Top rated in Electronics* and *More in Electronics*.
3. Type `jacket`, then click **Search**. Only jackets are shown.
4. Click a product tile to open its details page.
5. Click **Enquire**, fill in name and email, then click **Send enquiry**. The page
   shows **Thank you!** and the email appears at http://localhost:8025.

## Configuration

| Where | What |
|---|---|
| `api/.env.example` | Every API environment variable, with its default. All are optional. |
| `api/config/merchandising.json` | The business's chosen **top-rated** products: 5 for the home page, plus optional picks per category. |
| `web/src/styles/theme.css`, `web/src/brand.ts` | Look and feel (design tokens) and brand copy. |

## Why this stack

- **React + TypeScript web** rather than native mobile. A reviewer can run it with
  one command and no simulator, and the entrepreneur can share it as a link.
  The API is a plain JSON API, so a mobile app can reuse it unchanged later.
- **Node.js + TypeScript backend** rather than Laravel. With one language across
  both tiers, a small team can move between them, and TypeScript types document
  the API contract on both sides.
- **Express + zod**: minimal and widely understood. zod validates every
  boundary: HTTP input, the upstream Fake Store payload and configuration.
- **No database.** Nothing in the acceptance criteria needs to be stored. The
  sales inbox is the record of enquiries (see DECISIONS.md).

## Project layout

```
api/
  src/
    domain/          Product, Category and domain errors: our model, not Fake Store's
    products/        ProductRepository port, cached snapshot repository, search
      sources/       Adapters: fakeStore.ts (live API), fixture.ts (local JSON)
    merchandising/   Editorial "top rated" choices (port + JSON-file adapter)
    catalogue/       Use cases: home, category, search, product
    enquiries/       Enquiry validation and the sales email
    email/           EmailSender port + SMTP and console adapters
    http/            Express routes and error mapping
    config.ts        Validated environment configuration
    container.ts     Composition root: picks adapters from config
  config/merchandising.json
  fixtures/          Snapshot of Fake Store products (offline/CI)
  test/
web/
  src/
    api/             Typed API client: the only code that calls the backend
    pages/           Home, Category, Search, Product
    components/      Layout, SearchBar, ProductTile, EnquiryForm, Status
    styles/          theme.css (tokens) + app.css
docker-compose.yml   api + web (nginx) + mailpit
```

## Deploying to AWS (not done, but the design allows it)

Both images are stateless and configured only through environment variables, so they fit
**ECS Fargate** or **App Runner** behind an ALB. Alternatively, the web build can be
served from **S3 + CloudFront**, with `/api/*` routed to the API. For email, set
`EMAIL_TRANSPORT=smtp` with **Amazon SES** SMTP credentials stored in Secrets
Manager. No code changes are needed.
