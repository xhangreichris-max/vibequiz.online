// prices.js: THE price config for what the Worker charges. Change prices HERE (and redeploy the Worker).
// Amounts are in the currency's smallest unit (paise / cents). The visitor's currency is decided by the Worker from
// Cloudflare's country (request.cf.country): India pays INR, everyone else USD. The browser never chooses.
// build.py checks the frontend fallback (xmas/public/js/core/prices.js: the INR prices + FAMILY_CARDS) against this
// file and stops the build if they differ; the USD prices reach the site only through GET /price.
export const PRICES = {
  INR: { symbol: '₹', pro: 4900, family: 19900 },  // India: ₹49 / ₹199
  USD: { symbol: '$', pro: 299, family: 999 },     // everyone else: $2.99 / $9.99
};
export const FAMILY_CARDS = 10;

// Only used while USD charging is OFF (wrangler.toml USD_CHARGE = "off"): visitors outside India are charged in INR
// and see the INR price with an approximate dollar amount next to it (₹49 ≈ $0.58 at 85).
export const APPROX_INR_PER_USD = 85;
