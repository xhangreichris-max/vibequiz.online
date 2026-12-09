# vibequiz-pay (Cloudflare Worker)

Razorpay payments for vibequiz.online/xmas: Pro ₹49 per card, Family Pack ₹99 (10 cards).
Prices are fixed in `src/index.js`. The browser never sends an amount, and never sees the key secret.

| Route | What it does |
|---|---|
| `POST /order` | Creates a Razorpay order for `{plan, card}` (₹49 / ₹99, set on the server). |
| `POST /verify` | Checks the checkout signature, asks Razorpay that the payment is real, and returns signed unlock tokens. |
| `POST /claim` | Takes a Family Pack token and a card, and returns a token for that card (max 10). |
| `POST /restore` | Takes a payment ID (`pay_…`) and re-issues the tokens from KV. |
| `POST /webhook` | Backup for `/verify`: on `payment.captured`, checks the webhook signature and marks the order paid. |

## Deploy (one time)

Run these yourself, from the `worker/` folder. The first `npx wrangler` downloads wrangler (about 50 MB).

```sh
cd worker
npx wrangler login                          # opens the browser: allow access to your Cloudflare account
npx wrangler kv namespace create ORDERS     # prints an id: paste it into wrangler.toml (id = "…")
npx wrangler deploy                         # prints the URL: https://vibequiz-pay.<your-subdomain>.workers.dev
```

Then set the four secrets. Either run `node worker/put-secrets.mjs`, which copies them from the repo-root `.env` through stdin without displaying them, or set each one by hand: each command asks you to paste the value, and the value is never written to a file.

```sh
npx wrangler secret put RAZORPAY_KEY_ID          # rzp_test_… (from the Razorpay dashboard, Test mode, API keys)
npx wrangler secret put RAZORPAY_KEY_SECRET      # the matching key secret
npx wrangler secret put TOKEN_SECRET             # a long random string, e.g. from:
                                                 #   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET  # another random string: use the SAME value in the Razorpay webhook below
```

Check that it runs: opening `https://vibequiz-pay.<your-subdomain>.workers.dev/` should show `vibequiz-pay ok`.

Send the URL to Claude, who sets `PAY_API_LIVE` in `xmas/public/js/core/site.js`.

### Razorpay webhook (backup for /verify)

In the Razorpay Dashboard, in Test mode, go to Account & Settings → Webhooks → Add new webhook.
- **URL:** `https://vibequiz-pay.<your-subdomain>.workers.dev/webhook`
- **Secret:** the same value as `RAZORPAY_WEBHOOK_SECRET`
- **Active event:** `payment.captured`

## Local testing (no npm)

```sh
RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/dev.mjs 8787     # in-memory KV, TEST keys from ../.env
RAZORPAY_WEBHOOK_SECRET=whsec_local_test_only node worker/test_api.mjs     # server-side checks
```

Pages served from `localhost` call `http://localhost:8787` automatically (see `PAY_API` in `site.js`).

## Going live later

1. Replace the two key secrets with the live keys (`rzp_live_…`): `npx wrangler secret put RAZORPAY_KEY_ID`, then `npx wrangler secret put RAZORPAY_KEY_SECRET`.
2. Add the same webhook in Live mode.

Nothing in the site's code changes: checkout gets the key id from `/order`.
