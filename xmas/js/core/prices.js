// prices.js: the ONE place the frontend writes the prices (₹, whole rupees).
// The Worker (worker/src/index.js PLANS, in paise) is what is actually charged; build.py reads both and stops the build
// if they differ, so the labels can never drift from the real amounts. pages/pricing.html gets them via {{PRICE_*}}.
export const PRICES = {
  pro: 49,          // Pro: one card
  family: 99,       // Family Pack
  familyCards: 10,  // cards in a Family Pack
};

/** "₹49" */
export const inr = n => '₹' + n;
