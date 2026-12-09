# Phase F: Razorpay payments, status (9 Dec 2026)

Branch `xmas-card`. Nothing is on main and nothing is pushed. All of it is in one local WIP commit.
Razorpay **TEST mode** only: no real money moved.

## Results

**Test-mode checkout, end to end** (`xmas/tools/test_checkout.mjs`, full run): **6 / 6 passed**

| # | Scenario | Result |
|---|---|---|
| 1 | Pro ₹49: checkout → test card → test bank "Success" | ✅ "Pro unlocked for this card", a signed token for that card, 👑 badge, voice + song + 6 photos on |
| 2 | Cancel: open checkout, close it | ✅ "Payment cancelled. Nothing was charged", the card stays free |
| 3 | Failed: test bank "Failure" | ✅ "The payment didn't go through … Nothing was unlocked", nothing stored |
| 4 | Fake signature: a real test payment, but the browser sends a forged signature | ✅ Worker refuses → "Payment not confirmed", no token |
| 5 | Family Pack ₹99, then a 2nd card from the pack | ✅ "9 of 10 cards left" → 2nd card unlocked → "8 of 10 left"; printable QR card button shown |
| 6 | Restore on a "new phone" (fresh browser) with the payment ID | ✅ "Purchase restored", the paid card is Pro again |

**Server checks** (`worker/test_api.mjs`, against Razorpay test mode): **15 / 15 passed**
- the price is set on the server (a browser asking for ₹1 still gets a ₹49 order)
- the key secret never leaves the server
- fake signature → 400
- a correctly signed but unpaid order → 400
- forged Family Pack token → 400
- unknown restore → 404
- webhook with a bad signature → 400; a signed webhook with the wrong amount is ignored
- CORS only for vibequiz.online and localhost

**Regression checks:** all still pass
- the voice + song suite (`test_pro_audio.mjs`, with the new paid unlock)
- the site SEO check
- old card links (6/6)

## What I fixed today

All of today's fixes are in the test harness, not the app.
- **Typing into checkout:** checkout sometimes dropped keystrokes when a field wasn't ready yet. The test now checks each field's value and retypes it.
- **Page loading:** a fresh test browser sometimes didn't start the first page load. The test now verifies the page and retries.
- **Changing screens:** Razorpay serves different checkout screens from run to run ("Save your card?", "Skip OTP", "Pay on bank's page"). The test now reacts to whichever screen appears instead of following a fixed script.
- **Closing checkout:** the close helper finds the real back arrow and answers "Are you sure you want to exit? → Yes, exit".

Earlier app-side changes (yesterday): the Worker now writes to Cloudflare KV only for paid orders, so spamming "create order" can't use up the free plan.

## Deploy status (9 Dec, evening)

| # | Step | Status |
|---|---|---|
| 1 | Cloudflare account (`vibequiz`) | ✅ done (you) |
| 2 | `wrangler login` | ✅ done. The `ETARGET ws@8.23.1` error came from `prefer-offline=true` in `~/.npmrc` (a stale cached package list). Fix: wrangler 4.172.1 installed once into `worker/` with `--prefer-online`. Your global setting is unchanged. |
| 3 | KV namespace `ORDERS` | ✅ created; its id is in `wrangler.toml` |
| 4 | Deploy | ✅ **https://vibequiz-pay.vibequiz.workers.dev** (`workers_dev = true`, `preview_urls = false`) |
| 5 | Secrets (4) | ✅ piped from `.env` by `put-secrets.mjs`, never displayed |
| 6 | Site → live Worker | ✅ `PAY_API_LIVE` set in `site.js`. On localhost only, `localStorage vq-pay-api = "live"` tests the deployed Worker. |
| 7 | Checks against the **deployed** Worker | ✅ server checks 15/15 (the webhook secret matches `.env`); real test payments: Pro + cancel + restore passed, through Cloudflare KV |
| 8 | **Razorpay webhook** | ⏳ **you** (dashboard, Test mode): URL `https://vibequiz-pay.vibequiz.workers.dev/webhook`, secret = the `RAZORPAY_WEBHOOK_SECRET` value in your `.env`, event `payment.captured` |
| 9 | **Your own test payment** | ⏳ **you** (steps below; works locally now, or live after the merge) |
| 10 | **OK to merge** to main + push | ⏳ **you decide** |

### Your own test payment (test mode: no real money)

This works locally today (I can start the two local servers), or on the live site after the merge.
1. Open the sender: http://localhost:8765/xmas/pro/make.html (local) or https://vibequiz.online/xmas/pro/make.html (live).
2. Type two names, then go to **5 🎙️ Voice 🔒** and tap **👑 Pro ₹49 for this card**, then **Pro for this card**.
3. In Razorpay: enter your mobile number. Dummy numbers like 9999999999 are rejected.
4. Tap Continue, choose **Cards**, and enter **5267 3181 8797 5449**, expiry **12/30**, CVV **123**. Tap Continue.
5. If it asks to save the card, tap **Maybe later**. If it asks for an OTP, tap **Pay on bank's page** (or "Skip OTP").
6. A "Razorpay … Bank" test page opens. Tap **Success**.
7. You should see **"✓ Pro unlocked for this card"**, and the voice recorder and own song become available.
8. To test a failure, tap **Failure** on that page instead. Checkout shows "Payment failed"; close it, and Vibequiz says nothing was unlocked.

## Decisions / blocked

Decided on 9 Dec:
- **UPI:** you check it in the dashboard.
- **Secrets:** piped from `.env` by `worker/put-secrets.mjs` (`TOKEN_SECRET` and the webhook secret were generated into `.env`, never displayed).
- **Browser-side unlock limit:** handled after launch.
- **Test audio files:** the 2 leftover test files were deleted from Cloudinary; your 4 live-link files were kept.

**Still needed from you:** steps 1–2 (Cloudflare account and `npx wrangler login`). Wrangler isn't installed or logged in on this PC yet.

### Earlier notes (for reference)

1. **UPI isn't offered on this Razorpay test account** (only Cards, EMI, Netbanking, Wallet, Pay Later). For Indian customers UPI matters most. Please check Dashboard → Payment Methods (and later for Live) that UPI is enabled. If it's missing in Live, contact Razorpay support. Nothing in our code limits methods.
2. **Secrets:** you said you'd paste them yourself, so I won't touch them. Alternative if you prefer: once you're logged in, I could pipe the two Razorpay keys from `.env` straight into `wrangler secret put` without them ever being displayed. Your call.
3. **Known limit: the unlock lives in the browser.** The site is static, so Pro is unlocked in the browser with a signed token. Payments can't be faked: a token only comes from a verified Razorpay payment. But someone technical could fake a token on their own phone to use Pro features locally. Proposal for later: the Worker signs voice/song uploads only for paid cards, which closes the gap for the uploaded parts.
4. **Cloudinary:** 2 test audio files from yesterday's voice/song test run are still in `xmas/audio/`. OK to delete them? I'd keep the 4 files behind your two live test links.
5. **Placeholders until step 6:** `PAY_API_LIVE` in `site.js` and the KV `id` in `wrangler.toml`. I fill them in after your deploy, before any merge.
6. **Test phone number:** the automated test uses your published contact number (9863227018), because Razorpay rejects dummy numbers. Test mode doesn't charge or message it, as far as these runs show. If you'd rather use another number, set `TEST_CONTACT`.
7. **Live keys** come later (KYC / account activation). Switching is only `wrangler secret put` with the `rzp_live_…` keys plus a Live-mode webhook; no code changes.
