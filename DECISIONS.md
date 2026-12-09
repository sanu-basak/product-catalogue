# Decisions and assumptions

## Assumptions (where the acceptance criteria were unclear)

| # | Question left open | Assumption | Why |
|---|---|---|---|
| A1 | *"I have chosen 5 products to be top rated"*: chosen how? | "Top rated" is an **editorial choice by the business**. The product ids are listed in `api/config/merchandising.json` and shown in that order. It is not the Fake Store `rating` field. | The wording says *I have chosen*. Curation also needs to survive a change of data source, and the new source may have no ratings. |
| A2 | What if a chosen product no longer exists? | It is skipped and a warning is logged. The home page still renders the rest. The list is not topped up with other products. | Showing products nobody chose would contradict "I see *those* 5". A broken home page is worse than a shorter list. |
| A3 | Category page: *"top rated products for that category"*: how many and which? | Up to **3** per category (configurable). Products pinned for that category in `merchandising.json` come first. The rest is filled with the highest **customer-rated** products in the category. All remaining products appear under *"More in …"*. Each product appears once. | Editors can pin products where they care, and every category still works on day one without curation. |
| A4 | What does "text matching the search term" mean? | Case-insensitive. **Every** word of the query must match the **start of a word** in the title, description or category name. So `jack` finds "Jacket", and `men` does **not** find "Women's". | Plain substring matching returned women's products for "men" (found during manual testing; see AI_USAGE.md). Requiring all words narrows results, which matches *"only see products that…"*. |
| A5 | Empty search | The client asks for a term and does not call the API. The API rejects a blank `q` with a 400. | Searching for nothing is not a useful result page. |
| A6 | Enquiry form fields | **Name** and **email** are required. Phone and message are optional. | Email is enough for sales to reply, and fewer required fields means fewer abandoned forms. The email's `Reply-To` is the customer, so sales can just press reply. |
| A7 | Where enquiries go | Emailed to `SALES_INBOX` and **not stored** in a database. | The criterion only requires that the inbox receives an email. A database would add infrastructure the PoC doesn't need yet (see "Next"). |
| A8 | "Sales inbox will receive an email" when run locally, with no paid accounts | Locally the email goes to **Mailpit**, a fake inbox in Docker at :8025. Without Docker it is logged to the console. | This shows that real SMTP delivery works, with nothing for the reviewer to sign up for. The same SMTP adapter works with SES in production. |
| A9 | Currency | Fake Store doesn't state one, so prices are assumed to be **USD**. Currency is carried in the model and formatted with `Intl`. | Avoids hard-coding `$` in the UI. |
| A10 | Product images | The backend returns image URLs, and the browser loads them as static images from Fake Store's CDN. **All product data** (JSON) goes through our API. | Rule 2 is about product *data*. Proxying images would add latency and code for no benefit now. When the real source arrives, images move to our own storage (S3 + CloudFront) behind the same `imageUrl` field. |
| A11 | Web or mobile | Web | See README "Why this stack". |

## Requirements dropped or simplified

- **No admin UI for choosing top-rated products.** It is a JSON config file.
  Building an admin UI properly needs auth, which is outside the PoC. The
  `Merchandising` interface lets a CMS or admin-backed implementation replace
  the file without changes elsewhere.
- **No persistence of enquiries.** See A7. The trade-off: if the email provider
  is down, the customer sees an error ("please try again") and the enquiry is
  not queued. The form keeps their input so retrying is easy.
- **Search runs in the API's memory** over a cached snapshot of products. That
  is fine for 20 products. It is behind `ProductRepository.search()`, so a real
  catalogue can push it down to a database or search index.
- **No pagination.** With 20 products it would only add UI with nothing to page through.
- **No end-to-end browser tests (Playwright).** UI tests drive the real
  components and API client with only `fetch` faked, and CI starts the real
  Docker stack and checks that an enquiry reaches the inbox. I checked the full
  browser flow by hand. Playwright is first on the "next" list.
- **Design is deliberately plain.** The creative work is in progress, so I
  invested in making it replaceable (design tokens) rather than in visuals.

## How the design supports growth beyond the PoC

The brief names three things expected to change. Each one has a seam:

| Expected change | Where it plugs in | What changes |
|---|---|---|
| **Product data source** | `ProductRepository` port (`api/src/products/productRepository.ts`). Fake Store knowledge is confined to `products/sources/fakeStore.ts`, which validates and maps into our own `Product` model. | A new adapter plus one line in `container.ts`. The HTTP contract and the client are untouched. A second source (`fixture`) already proves the swap: `PRODUCT_SOURCE=fixture`. |
| **Look and feel** | `web/src/styles/theme.css` (design tokens), `web/src/brand.ts` (copy). Components reference CSS variables only. | The creative agency's output becomes a new token file. |
| **Email provider** | `EmailSender` port with SMTP and console adapters. | Any SMTP provider (including SES) is just config. A provider with an HTTP API (SES SDK, SendGrid API) is one new adapter. |

Other choices that keep it from becoming a throwaway:

- **Clear boundaries.** Client → our API → source. The browser never sees Fake
  Store's shape, so mobile apps can reuse the same API.
- **Validated config** (`config.ts`): it fails fast at startup with a readable
  message instead of failing on the first request.
- **Resilience:** product data is cached for 5 minutes. Concurrent requests
  share one upstream call. If the source goes down, the last good data keeps
  being served.
- **Security basics:** helmet headers, a CORS allow-list, a 10 KB body limit,
  zod validation with length limits, HTML-escaped email content, subject-line
  newline stripping (header injection), rate limiting on enquiries, a non-root
  container user, and no secrets in the repo.
- **A consistent error contract** `{ error: { code, message, fields? } }`, which
  the client maps to friendly messages and field errors.
- **AWS-ready:** stateless containers configured by env vars (see README, "Deploying to AWS").

## What I'd do next with another day

1. **Playwright end-to-end tests** of the five acceptance criteria against `docker compose`, run in CI.
2. **A shared API contract**: an OpenAPI spec (or a shared `contracts` package of
   zod schemas) to generate the client types, so `web/src/api/types.ts` can't
   drift from the API.
3. **Store enquiries, then send email from a queue** (Postgres/DynamoDB plus SQS).
   No enquiry is lost if email is down, and sales gets a CRM trail.
4. **Spam protection** on the enquiry form: a honeypot field or a free CAPTCHA
   such as Cloudflare Turnstile.
5. **Infrastructure as code** (CDK or Terraform) for ECS Fargate, CloudFront,
   SES and Secrets Manager, plus a deploy pipeline.
6. Product images through our own CDN. Observability: request IDs, structured
   access logs and metrics on upstream latency and failures.
7. Accessibility audit (axe) and an SEO plan. The catalogue is client-rendered,
   so if organic search matters, consider SSR (for example Next.js).

## Time spent

> **Candidate to complete honestly before submitting.** Record your real time
> split across planning, building, testing and reviewing, including the time
> you spend reviewing this AI-generated code and docs.

| Phase | Time |
|---|---|
| Planning (reading the brief, directing the AI's plan) | _fill in_ |
| Building (AI-driven implementation) | _fill in_ |
| Testing (automated + manual run-through) | _fill in_ |
| Reviewing (reading every file, docs, PR description) | _fill in_ |
| **Total** | _fill in_ |
