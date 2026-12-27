// bands.js: the ad bands of /newyear/wallpapers/ and /newyear/vision-board/. Each band keeps its space from the start and
// is removed when its switch in /xmas/ads.json is off. Banners run sandboxed: they can open a tab, never move this page.
import { mount, isOn } from './ads.js';
document.querySelectorAll('.adband').forEach(async b => {
  const s = b.querySelector('[data-ad-slot]');
  if (s && await isOn(s.dataset.adSlot)) mount(s); else b.hidden = true;
});
