// assets.js (film): theme data and art (themes.json, the theme's background + corner), cached.
import { loadImg } from './photos.js';

export const THEME_IDS = ['velvet', 'goldnight', 'snowy', 'kraft', 'nativity'];
const ART = new URL('../../art/themes/', import.meta.url);
let TJp = null;
export const themesJson = () => TJp || (TJp = fetch(new URL('themes.json', ART)).then(r => r.json()));
const artCache = {};
export const loadArt = id => artCache[id] || (artCache[id] = Promise.all([loadImg(new URL(`${id}/bg.webp`, ART).href), loadImg(new URL(`${id}/corner.webp`, ART).href)]).then(([bg, co]) => ({ bg, co })));
