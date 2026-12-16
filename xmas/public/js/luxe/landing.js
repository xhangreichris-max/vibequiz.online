// landing.js: the /xmas/ landing's own behaviours (shared ones are in common.js).
//   · the hero's sealed letter: tap to open / close (CSS transitions do the motion, so it can be interrupted)
//   · "How it works": the steps arrive once when first seen; the phone's sample reel plays only while visible
import { $, stickyCta } from './common.js';

const env = $('env'), hero = env && env.closest('.hero');
if (env) env.addEventListener('click', () => {
  const open = !hero.classList.contains('is-open');
  hero.classList.toggle('is-open', open);
  env.setAttribute('aria-expanded', open);
  env.setAttribute('aria-label', open ? 'Close the sample card' : 'Open the sample card');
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

stickyCta($('heroCta'));
