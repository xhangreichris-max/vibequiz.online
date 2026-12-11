// styles.js: the film styles shown as chips (tiny, so the maker can list them without loading the engine).
// Free users get tree; Pro unlocks the other 9. dinner = the Family Pack film. naughty stays in the code, no chip.
export const STYLES = [
  { id: 'tree', label: '🎄 Ornament tree', free: true }, { id: 'garland', label: '✨ Fairy-light garland' }, { id: 'polaroid', label: '📷 Polaroid develop' },
  { id: 'carousel', label: '🎠 Starlight carousel' }, { id: 'stars', label: '💫 Constellation of us' }, { id: 'advent', label: '🚪 Advent calendar' },
  { id: 'globe', label: '🔮 Snow globe' }, { id: 'train', label: '🚂 Christmas train' }, { id: 'lanterns', label: '🏮 Wish lanterns' }, { id: 'book', label: '📖 Pop-up storybook' }];
export const FAMILY_STYLE = { id: 'dinner', label: '🍽️ Dinner table · Family Pack' };
export const FREE_STYLE = 'tree';
export const STYLE_IDS = [...STYLES.map(s => s.id), 'dinner', 'naughty'];
/** Preview animation for a style chip (built by xmas/tools/film_previews.mjs). */
export const previewUrl = id => new URL(`../../art/film/previews/${id}.webp`, import.meta.url).href;
