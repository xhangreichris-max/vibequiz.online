// landing.js: the /xmas/ landing's own behaviours (shared ones are in common.js).
//   · the hero's sealed letter: tap to open / close (CSS transitions do the motion, so it can be interrupted)
//   · "How it works": the steps arrive once when first seen; the phone's sample reel plays only while visible
//   · the intro's Read more; the film style previews load only when their row comes near the screen
import { $, stickyCta } from './common.js';
import { applyPrices } from '../core/prices.js';

const env = $('env'), hero = env && env.closest('.hero');
if (env) env.addEventListener('click', () => {
  const open = !hero.classList.contains('is-open');
  hero.classList.toggle('is-open', open);
  env.setAttribute('aria-expanded', open);
});

const io = new IntersectionObserver(entries => {
  for (const en of entries) {
    const el = en.target;
    if (el.classList.contains('steps')) {   // also when a jump (anchor, fast fling) skipped past it
      if (en.isIntersecting || en.boundingClientRect.top < 0) { el.classList.add('in'); io.unobserve(el); }
    }
    else el.classList.toggle('play', en.isIntersecting);   // the phone reel: run only on screen
  }
}, { threshold: .25 });
document.querySelectorAll('.steps, .phone').forEach(el => io.observe(el));

const fold = document.querySelector('.lede-fold');
if (fold) fold.querySelector('.lede-more').addEventListener('click', e => {
  const open = fold.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', open); e.currentTarget.textContent = open ? 'Show less' : 'Read more';
});

/* film style previews (animated WebP, ~50-100 KB each): nothing loads until the row is near; then the ones near the
   visible part of the row, as it is scrolled sideways */
const row = document.querySelector('.style-row');
if (row) {
  const load = img => { if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute('data-src'); } };
  const near = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { load(en.target); near.unobserve(en.target); } }),
    { root: row, rootMargin: '0px 160px' });
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); row.querySelectorAll('img[data-src]').forEach(i => near.observe(i)); } },
    { rootMargin: '300px 0px' }).observe(row);
  // the first sideways swipe loads the rest (a quick fling would otherwise skip the middle of the row)
  row.addEventListener('scroll', () => { near.disconnect(); row.querySelectorAll('img[data-src]').forEach(load); }, { once: true, passive: true });
}

stickyCta();

/* the Free / Pro / Family Pack cards: this visitor's prices (USD outside India, from the Worker; the HTML has the ₹) */
const pr = document.querySelector('.prices');
if (pr) new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); applyPrices(pr); } }, { rootMargin: '600px 0px' }).observe(pr);
