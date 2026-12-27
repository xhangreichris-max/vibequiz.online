// data.js: the words of the New Year cards (message templates per relation, fortunes, music and reveal choices).
export const RELATIONS = ['Mom', 'Dad', 'Friend', 'Love', 'Sibling', 'Colleague', 'Far', 'Funny'];
export const REL_NAME = { Mom: 'Mom', Dad: 'Dad', Friend: 'Friend', Love: 'Love', Sibling: 'Sibling', Colleague: 'Colleague', Far: 'Far away', Funny: 'Funny', Everyone: 'Everyone' };

export const TEMPLATES = {
  Mom: ["Mom, every good thing in me started with you. Here's to a gentle, joyful 2027.",
    'Thank you for every quiet sacrifice, Mom. May this year give back a little of all you give.',
    'Mom, you make every year feel like home. Wishing you health, rest and so much happiness in 2027.'],
  Dad: ['Dad, you taught me to keep going. This year, I hope life gives you every reason to smile.',
    'To the man who fixed everything: may 2027 bring you rest, health and a lot of laughter.',
    "Dad, thank you for always being there. Here's to your best year yet."],
  Friend: ["Another year of terrible ideas and great memories. Let's make 2027 our best chapter yet.",
    'You made 2026 lighter. May this year be loud, bright and full of good surprises.',
    'Thank you for every laugh this year. Happy New Year, my friend!'],
  Love: ["Every year is better because you're in it. Here's to us, and to everything still ahead.",
    'My favourite thing about the new year: I get to spend all of it with you.',
    'New year, same you, and I wouldn’t change a thing. Happy 2027, my love.'],
  Sibling: ['Partner in crime since forever. May 2027 be kinder to you than I was in childhood.',
    "Whatever this year brings, you know I've got your back. Always.",
    'To my first best friend: may 2027 bring you everything you’ve been working for.'],
  Colleague: ['Thank you for making the hard days easier. Wishing you a brilliant, well-deserved 2027.',
    "Here's to new wins, fewer meetings and a year that feels as good as it looks.",
    'It was a pleasure working with you this year. Wishing you a happy and healthy 2027.'],
  Far: ['Miles apart, but you were close every day this year. Counting down to the next hug.',
    "Different skies, same midnight. Wherever you are, I'm wishing for you.",
    'The distance is long, but my wishes travel fast. Happy New Year from afar.'],
  Funny: ['New year, same me… but with better snacks. Happy 2027!',
    'My resolution: stay this awesome. Clearly it’s working. Happy New Year!',
    'Cheers to 2027! May your coffee be strong and your Mondays be short.',
    'Another year older, none the wiser, still twice as fun. Happy New Year!',
    'I planned to be productive in 2027. Then I remembered there’s cake. Happy New Year!',
    'May your Wi-Fi be fast, your battery last and your 2027 a blast!',
    'New year, same us. I checked, and there are still no refunds.'],
  Everyone: ['Wishing all of you a year full of health, laughter and good news. Happy New Year!',
    'Thank you for being part of my 2026. May 2027 be kind, bright and full of little joys.',
    'New year, same gratitude for the people around me. Cheers to all of you!'],
};

export const FORTUNES = ['2027 is your year of big trips. Pack light, say yes more.',
  'Something you started quietly will finally pay off this year.',
  'A new friend arrives in spring and stays for good.',
  'This is the year you stop waiting and simply begin.',
  "More laughter, less overthinking. That's your 2027.",
  'An unexpected yes is coming. Be ready for it.',
  'Your kindness comes back to you, doubled, by summer.',
  "You'll learn a new skill that changes how you see yourself.",
  'A small risk in March turns into your favourite story of the year.',
  '2027 brings calm mornings and good news.',
  "Someone is proud of you. You'll find out this year.",
  'Your best idea of the year arrives on an ordinary Tuesday.'];

export const MUSIC = [
  { id: 'auld', name: 'Auld Lang Syne', d: 'Music box · traditional, 1788' },
  { id: 'bells', name: 'Midnight Bells', d: 'Bells · traditional Ukrainian melody' },
  { id: 'star', name: 'Starlight', d: 'Soft piano glow · original' },
  { id: 'none', name: 'No music', d: 'Only soft sound effects' },
];

// How the card opens: a wrapping (ribbon, cloth bundle, curtain, gold foil), and Midnight, which locks any wrapping
// until 1 January 2027, 00:00 in the receiver's time. Festive Loom: our own handloom-inspired ribbon and cloths.
export const MODES = [
  { id: 'ribbon', name: 'Ribbon', d: 'Pull to untie', ic: '<path d="M14 14c-3-5-9-5-9-1s6 4 9 1zm0 0c3-5 9-5 9-1s-6 4-9 1zM14 14l-4 9M14 14l4 9" stroke="#f3dca0" fill="none" stroke-width="1.6"/>' },
  { id: 'bundle', name: 'Cloth bundle', d: 'Tap the knot', ic: '<path d="M4 6l10 8 10-8M4 22l10-8 10 8" stroke="#f3dca0" fill="none" stroke-width="1.6"/><circle cx="14" cy="14" r="2.6" fill="#f3dca0"/><path d="M13 16l-2 7M15 16l2 7" stroke="#f3dca0" stroke-width="1.4"/>' },
  { id: 'curtain', name: 'Curtain', d: 'Swipe to open', ic: '<path d="M4 4h20M6 4c0 7 3 14 7 20M22 4c0 7-3 14-7 20" stroke="#f3dca0" fill="none" stroke-width="1.6"/>' },
  { id: 'foil', name: 'Gold foil', d: 'Scratch to open', ic: '<rect x="4" y="7" width="20" height="14" rx="2" stroke="#f3dca0" fill="none" stroke-width="1.6"/><path d="M8 16c3-3 5 1 8-2s3-1 4-2" stroke="#f3dca0" stroke-width="2.4" fill="none" stroke-linecap="round"/>' },
  { id: 'midnight', name: 'Midnight', d: 'Opens at 12', ic: '<circle cx="14" cy="14" r="10" stroke="#f3dca0" fill="none" stroke-width="1.6"/><path d="M14 8v6l4 3" stroke="#f3dca0" stroke-width="1.6" fill="none"/>' },
];
export const MODE_IDS = MODES.map(m => m.id);
export const WRAPS = ['ribbon', 'bundle', 'curtain', 'foil'];
export const RIBBON_SETS = { satin: 'Satin', loom: 'Festive Loom' };
export const FABRICS = { sunrise: 'Sunrise', ember: 'Ember', heritage: 'Raivat Heritage', 'heritage-border': 'Raivat Heritage' };
// which cloth each wrapping offers (Raivat Heritage: the full cloth for the bundle, the bordered one for the curtain)
export const FABRIC_FOR = { bundle: ['sunrise', 'ember', 'heritage'], curtain: ['sunrise', 'ember', 'heritage-border'] };
export const FABRIC_NOTE = { heritage: 'inspired by the Tangkhul Raivat Kachon', 'heritage-border': 'inspired by the Tangkhul Raivat Kachon' };
export const HINTS = { ribbon: 'PULL THE RIBBON · OR HOLD', bundle: 'TAP THE KNOT', curtain: 'SWIPE TO OPEN' };
export const MUSIC_IDS = MUSIC.map(m => m.id);

/** WhatsApp / share text: short and warm (Chris, 26 Dec). */
export const shareText = (c, link) => (c.who === 'all'
  ? `🎁 ${c.from || 'Someone'} sent you all a New Year wish. Tap to open: ${link}`
  : `🎁 ${c.from || 'Someone'} sent you a New Year gift. Tap to open: ${link}`);

/** photo layouts (step 4 of the maker); "full" is the default when a photo is added, "scene" on a realistic scene card */
export const LAYOUT_NAMES = { scene: 'Scene photo', full: 'Full photo', arch: 'Arch', polaroid: 'Polaroid' };
export const SCENE_SHARP_PX = 560;   // the Scene photo is ~56% of the card wide, so it is happy with a smaller photo
export const SHARP_PX = 900;          // a photo narrower than this gets the Arch layout (Full photo needs a sharper one)
