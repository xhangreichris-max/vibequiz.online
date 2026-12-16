// landing.js: the small behaviours on /xmas/ (no libraries).
//   · the hero's sealed letter: tap to open / close (CSS transitions do the motion, so it can be interrupted)
//   · 📋 Copy buttons + toast
//   · "How it works": the steps arrive once when first seen; the phone's sample reel plays only while visible
//   · the sticky "Make your free card" bar: shown once the hero button has scrolled away, hidden over the footer
const $ = id => document.getElementById(id);
document.documentElement.classList.add('js');

/* the sealed letter */
const env = $('env'), hero = env && env.closest('.hero');
if (env) env.addEventListener('click', () => {
  const open = !hero.classList.contains('is-open');
  hero.classList.toggle('is-open', open);
  env.setAttribute('aria-expanded', open);
  env.setAttribute('aria-label', open ? 'Close the sample card' : 'Open the sample card');
});

/* copy */
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copied. Paste it anywhere.'); }
  catch (err) { toast('Press and hold the text to copy it.'); }
});

/* sections that react to being seen */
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

/* sticky CTA */
const bar = $('stickyCta'), heroCta = $('heroCta'), foot = document.querySelector('.foot');
if (bar && heroCta) {
  let heroSeen = true, footSeen = false;
  const set = () => { const on = !heroSeen && !footSeen; bar.classList.toggle('on', on); bar.setAttribute('aria-hidden', !on); bar.querySelector('a').tabIndex = on ? 0 : -1; };
  new IntersectionObserver(([en]) => { heroSeen = en.isIntersecting || en.boundingClientRect.top > 0; set(); }).observe(heroCta);
  if (foot) new IntersectionObserver(([en]) => { footSeen = en.isIntersecting; set(); }).observe(foot);
}
