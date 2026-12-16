// receiver.js: /xmas/pro/#… → the right card for the link (only the code that card needs is loaded).
//   #f1.<…>  the 3D film (js/film/receive.js)
//   #p3.<…>  the 2D Pro card from before the film (js/pro/card2d.js), kept so old links keep working
// Anything else → "This card link looks incomplete".

const hash = location.hash.replace(/^#/, '');
if (/[?&]debug=1/.test(location.search)) import('../film/debug.js').catch(() => {});   // phone-test overlay (fps, memory, errors)
const broken = () => { document.getElementById('cw').hidden = true; document.getElementById('muteB').hidden = true; document.getElementById('broken').hidden = false; };
const load = rel => import(new URL(rel, import.meta.url).href).catch(() => import(new URL(rel, import.meta.url).href + '?retry=' + Date.now()));

if (/^f1\./.test(hash)) load('../film/receive.js').then(m => m.start()).catch(e => { console.error(e); broken(); });
else if (/^p3\./.test(hash)) load('./card2d.js').then(m => m.start().catch(m.fail)).catch(e => { console.error(e); broken(); });
else broken();
addEventListener('hashchange', () => location.reload());
