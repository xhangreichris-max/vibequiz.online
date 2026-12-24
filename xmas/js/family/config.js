// config.js: Family Express (paid, part of the Family Pack) settings in one place.
// Ported from the approved demo (xmas/tools/ref/family/index.html, not deployed). Slot coordinates elsewhere are in
// pixels of the 948×1659 stills, exactly as in the demo.

/** Pace: every story wait is multiplied by SP (the demo's .6). */
export const SP = 0.6;

export const ART = new URL('../../art/family/', import.meta.url).href;
/** Scenes with a camera-locked video loop (art/family/vid/<name>.mp4, 720×1260, 9 s, silent). */
export const VIDS = new Set(['wallet', 'door', 'compartment', 'tag', 'corridor', 'lounge', 'dome', 'portrait', 'clock']);

export const MIN_PAX = 2, MAX_PAX = 6;
export const SEATS = 'ABCDEF';
export const LIMITS = { fam: 22, from: 16, name: 12, role: 12, line: 80, xName: 16, cap: 40, letter: 300, mem: 4 };

/** The ready-made letter (frozen: a link stores 0 for "this letter"; to change it, add a new one). */
export const LETTER_1 = 'To my favourite people: thank you for every ordinary day that turned into a memory. Wherever 2027 takes us, we ride together.';

/* Cloudinary (the site's unsigned preset xmas_cards, folder xmas/; ids only in the link) */
const CL = 'https://res.cloudinary.com/b1zugz3r/image/upload';
export const faceUrl = id => `${CL}/c_fill,g_face,w_480,h_480,f_auto,q_auto/xmas/${id}`;      // portraits, ornaments, avatars
export const memUrl = id => `${CL}/c_fill,g_auto,w_600,h_800,f_auto,q_auto/xmas/${id}`;       // memory photos (vertical)
export const familyUrl = id => `${CL}/c_fill,g_faces,w_720,h_840,f_auto,q_auto/xmas/${id}`;   // the family portrait

/** The sample family (fictional AI people: always labelled SAMPLE). */
export const SAMPLE = {
  fam: 'The Carters', from: 'Mum',
  m: [
    { n: 'Jack', role: 'DAD', line: 'Built the treehouse. Burnt the pancakes. Still our hero.', photo: 's/jack.webp' },
    { n: 'Emma', role: 'MUM', line: 'Held us all together, one hug at a time.', photo: 's/emma.webp' },
    { n: 'Lily', role: 'AGE 9', line: 'Rode without stabilisers. Never looked back.', photo: 's/lily.webp' },
    { n: 'Max', role: 'AGE 6', line: 'Lost two teeth. Found one very real dinosaur bone.', photo: 's/max.webp' },
  ],
  x: { n: 'Grandma Rose', line: 'Always a seat for you, wherever you are.', photo: 's/grandma.webp' },
  famPhoto: 's/family.webp',
  mem: [{ photo: 's/mem1.webp', cap: 'Summer at the lake' }, { photo: 's/mem2.webp', cap: "Lily's first recital" },
    { photo: 's/mem3.webp', cap: 'The great pancake disaster' }, { photo: 's/mem4.webp', cap: 'First snow of 2026' }],
  letter: LETTER_1,
};
