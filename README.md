# Panna Intelligence

A responsive Stripe Checkout storefront deployed as a Cloudflare Pages site. Product data and active prices are loaded from Stripe at runtime; no product names, prices, or price IDs are maintained in the frontend.

The same repository can serve separate Pages projects and Stripe accounts. Each deployment keeps its own environment variables, Stripe webhook, KV namespace, and optional storefront branding. The branding middleware uses the original Panna Intelligence copy and theme when no branding variables are set.

## What is included

- `index.html`, `styles.css`, and `app.js`: responsive landing page, catalog filters, and hosted Checkout redirect.
- `functions/api/products.js`: paginates Stripe's active Prices catalog and groups prices under active products.
- `functions/api/checkout-session.js`: validates a selected active price on the server and derives `payment` or `subscription` mode from Stripe.
- `functions/api/webhook.js`: verifies Stripe webhook signatures, filters billing events, and stores a minimal event record in Cloudflare KV before acknowledging it.
- `success.html` and `success.js`: success page that verifies the Checkout Session server-side before showing a confirmed payment.

Checkout uses Stripe's hosted page by default. The API key is only used in Pages Functions and is never sent to the browser. The browser only submits a Stripe Price ID; price status, product status, and payment mode are checked again server-side before a Checkout Session is created.

## Stripe setup

1. In Stripe, create or select products and active prices. Products with no active prices are not shown.
2. Start with a Stripe **test-mode** secret key. Never put a secret key in source code, a client-side variable, or a committed `.env` file.
3. Configure these Cloudflare Pages variables for both Preview and Production as appropriate:

   | Variable | Required | Description |
   | --- | --- | --- |
   | `STRIPE_SECRET_KEY` | Yes | Stripe secret API key. Use a test key while `STRIPE_MODE=test`. |
   | `STRIPE_MODE` | No | `test` (default) or `live`; key prefix and webhook `livemode` are checked against it. |
   | `SITE_URL` | Yes | Canonical site origin. For production, set this to `https://v4u.ai`. |
   | `SUCCESS_URL` | No | Override success return URL. Defaults to `/success.html?session_id={CHECKOUT_SESSION_ID}` on `SITE_URL`. |
   | `CANCEL_URL` | No | Override cancellation return URL. Defaults to `/?checkout=cancelled` on `SITE_URL`. |
   | `STRIPE_API_VERSION` | No | Stripe API version sent with requests. The env template pins `2026-11-18.endive`; remove it to use the account default. |
   | `STRIPE_WEBHOOK_SECRET` | Webhook only | Signing secret (`whsec_...`) for this environment's Stripe webhook endpoint. |
   | `BRAND_NAME`, `BRAND_MARK`, `BRAND_HERO_MARK`, `BRAND_HEADER_PRIMARY`, `BRAND_HEADER_SECONDARY`, `BRAND_THEME`, `BRAND_THEME_COLOR` | No | Optional deployment-specific brand name, header/hero marks, header text split, theme (`panna` or `nova`), and browser theme color. |
   | `BRAND_DESCRIPTION`, `BRAND_EYEBROW`, `BRAND_HERO_*`, `BRAND_META_*`, `BRAND_CATALOG_*` | No | Optional metadata and landing-page copy overrides. |

   Store `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` as encrypted Cloudflare secrets, not plain-text build variables. For local development, use a local-only `.dev.vars` file and do not commit it.

The repository includes `.env.example` and a local `.env` template. The `.env` file is ignored by Git and contains only non-secret settings (`SITE_URL`, `STRIPE_MODE`, and `STRIPE_API_VERSION`), so it is safe to import in Cloudflare Pages. Add `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` separately through Cloudflare's encrypted Secret fields; do not put real credentials in the import file. `STRIPE_EVENTS` is configured as a KV binding, not imported as an environment variable.

4. In Stripe's Developers → Webhooks, add `https://v4u.ai/api/webhook` for Production and subscribe to:
   - `checkout.session.completed`
   - `invoice.paid`
   - `invoice.payment_failed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy that endpoint's signing secret into `STRIPE_WEBHOOK_SECRET` in Cloudflare.

The webhook writes a compact billing-event record under `stripe-event:<event-id>` in the bound KV namespace. Bind a Cloudflare KV namespace to the Pages project using the binding name **`STRIPE_EVENTS`** in both Preview and Production. Duplicate event IDs are acknowledged without a second write. This endpoint provides verified, durable event intake; application-specific fulfillment, entitlement changes, customer notifications, or reconciliation still need to be implemented for the business workflow.

For a move to live mode, configure the live Stripe key, set `STRIPE_MODE=live`, use the live webhook signing secret, and verify `SITE_URL` and return URLs. Do not mix test and live credentials or webhook secrets.

## Cloudflare Pages deployment

1. Push this project to the `agmm4u/panna-intellegence` GitHub repository.
2. In Cloudflare, create a Pages project and connect that repository. Set the production branch to the repository's production branch (commonly `main`).
3. Use the repository root as the project root, no build command, and `.` as the build output directory. Pages automatically deploys the `functions/` directory alongside the static site.
4. Add the environment variables/secrets and the `STRIPE_EVENTS` KV binding described above for Preview and Production.
5. Attach the custom domain in Pages → Custom domains and wait for Cloudflare to provision HTTPS. Set `SITE_URL` to the final HTTPS origin.
6. Configure separate test and live Stripe webhook endpoints if both Pages environments are used. Set `SITE_URL` separately for Preview if using Pages Preview URLs.

For a separate Nova Pulse AI deployment, use its own Cloudflare Pages project and test-mode Stripe account. Configure `BRAND_NAME=Nova Pulse AI`, `BRAND_MARK=NP`, `BRAND_HERO_MARK=NP`, and `BRAND_THEME=nova`, then set the optional `BRAND_*` copy variables as desired. Configure that project's own `SITE_URL`, Stripe test key, webhook secret, and `STRIPE_EVENTS` KV binding. These values do not need source changes and do not alter the Panna project when its environment remains unchanged.

Subsequent pushes to the production branch trigger automatic production deployments; other branches and pull requests use Pages Preview deployments.

## Local development

Install Wrangler if it is not already available, then run `npx wrangler pages dev .`. Put local values in `.dev.vars` (ignored locally; do not commit it), and create or bind a development KV namespace named `STRIPE_EVENTS` if testing webhooks. Never use live credentials for local testing.
