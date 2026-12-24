// ads.js: the window card's two ad places, now switched at runtime by /xmas/ads.json (js/core/adslots.js):
//   the sender's share step → "window_share" (one 320x50 banner, lazy)
//   after the card has ended on the recipient side → "card_end" (off: not chosen)
// Never between the gate and the end of the card, never on kids screens, no popunders.
import { adSlot } from './adslots.js';

/** Fill this page's ad place for the named slot (nothing shows when its switch is off). */
export function mountAds(slot, name) {
  if (!slot || !name || slot.dataset.adMounted) return;
  slot.classList.add('ad-slot'); slot.dataset.adSlot = name; slot.dataset.adSizes = '320x50,300x250';
  slot.setAttribute('data-ad-tight', ''); slot.setAttribute('data-ad-manual', ''); slot.hidden = false;
  adSlot(slot, name);
}
