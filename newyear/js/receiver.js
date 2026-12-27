// receiver.js: /newyear/c/#n1.<card> — the wrapped card, its reveal (ribbon / gold foil / midnight), then the
// 2027 fortune, Save & share, Send one back and Replay. Music starts only after the first touch. ?now=… mocks the clock.
import { $, toast, clock } from './ui.js';
import { loadCards, applyTheme } from './cards.js';
import { Card } from './card.js';
import { FORTUNES } from './data.js';
import { decode, makerUrl } from './payload.js';
import * as A from './audio.js';
import { photoUrl } from '/xmas/js/core/site.js';
import { mount, chips, sticky } from './ads.js';

const c = decode(location.hash);
const cards = await loadCards();
const card = c && (cards.find(x => x.id === c.card) || cards[0]);
if (!c || !card) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'vBad'));
} else {
  if (c.from) document.title = `${c.from} sent you a New Year gift 🎁`;
  applyTheme(card);
  const rx = Card($('rxStage'), { live: true, now: clock(), onOpen: () => { $('after').classList.add('on'); mount(document.querySelector('[data-ad-slot="ny-rx-after"]')); chips($('after')); }, onHint: () => toast('Pull the ribbon, hold it, or tap once more') });
  rx.set(c, card, c.photo ? photoUrl(c.photo) : '');
  rx.reset();
  sticky($('stick'), $('rxStage'));

  // sound: nothing before the first touch; then the music follows the card
  let touched = false;
  addEventListener('pointerdown', () => {
    if (touched) return; touched = true; A.ensure();
    if (rx.state === 'open' && A.soundOn() && !A.playing()) A.playMusic(c.music);
  }, { capture: true });
  $('mute').onclick = e => {
    A.ensure(); const on = !A.soundOn(); A.setSound(on);
    e.currentTarget.textContent = on ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', String(!on));
    if (on && rx.state === 'open') A.playMusic(c.music);
  };

  $('fortBtn').onclick = () => {
    const f = $('fort'); f.classList.remove('flip'); void f.offsetWidth; f.classList.add('flip');
    setTimeout(() => { $('fortTxt').textContent = FORTUNES[Math.floor(Math.random() * FORTUNES.length)]; A.bell(1046.5, 0, 0.06); }, 400);
    $('fortBtn').hidden = true;
  };
  $('replay').onclick = () => { A.stopMusic(); $('after').classList.remove('on'); rx.reset(); scrollTo({ top: 0, behavior: 'smooth' }); };
  $('saveRx').onclick = async () => (await import('./save.js')).openSave({ cfg: c, card, photoSrc: c.photo ? photoUrl(c.photo) : '', text: 'My New Year card 🎁 Make yours: https://vibequiz.online/newyear/', formats: ['video', 'image', 'gif'] });

  // Send one back: same card, names swapped, straight into the maker (an Everyone wish → make your own)
  const back = $('sendBack');
  if (c.who === 'all') { back.textContent = 'Make your own card'; back.href = `/newyear/make/?card=${encodeURIComponent(card.id)}`; }
  else {
    back.textContent = `Send one back to ${c.from || 'them'}`;
    const rel = ['Mom', 'Dad'].includes(c.rel) ? 'Friend' : c.rel;      // the sender is not their Mom/Dad: let them choose
    back.href = makerUrl({ card: card.id, who: 'one', to: c.from, from: c.to, rel, note: '', mode: c.mode, midnight: c.midnight, ribbon: c.ribbon, fabric: c.fabric, music: c.music });
  }
}
