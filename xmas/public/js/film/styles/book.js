// book: a pop-up storybook; pages turn and each memory pops up off the page.
import { cl, lerp, prog, io, sOut, hash } from '../timeline.js';
import { CIN, COR } from '../fonts.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const BOOK = new THREE.Group(); F.scene.add(BOOK); const bookMats = []; let FLIPS = [], COVER = null, PTREES = [], bPop = []; const PW = 2.6, PDp = 3.4, PY = .16;
  const bm = m => { bookMats.push(m); return m; };
  function pageTex() {
    const k = document.createElement('canvas'); k.width = 520; k.height = 680; const x = k.getContext('2d'); x.fillStyle = '#f6efdd'; x.fillRect(0, 0, 520, 680); const g = x.createRadialGradient(260, 340, 100, 260, 340, 420); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,80,30,.18)'); x.fillStyle = g; x.fillRect(0, 0, 520, 680);
    x.strokeStyle = '#c9a24a'; x.lineWidth = 5; x.strokeRect(26, 26, 468, 628); x.lineWidth = 1.5; x.strokeRect(38, 38, 444, 604);
    for (const [cx, cy] of [[38, 38], [482, 38], [38, 642], [482, 642]]) { x.fillStyle = '#9e1f1a'; x.beginPath(); x.arc(cx, cy, 7, 0, 7); x.fill(); x.fillStyle = '#1f5a36'; x.beginPath(); x.ellipse(cx + 14 * (cx < 260 ? 1 : -1), cy, 10, 5, .5, 0, 7); x.fill(); }
    return P.TX(k);
  }
  function coverTex(to) {
    const k = document.createElement('canvas'); k.width = 540; k.height = 700; const x = k.getContext('2d'); x.fillStyle = '#7c1418'; x.fillRect(0, 0, 540, 700); for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${hash(i) * .12})`; x.fillRect(hash(i + 1) * 540, hash(i + 2) * 700, 2, 2); }
    x.strokeStyle = '#e3bb5c'; x.lineWidth = 6; x.strokeRect(30, 30, 480, 640); x.lineWidth = 2; x.strokeRect(44, 44, 452, 612); x.fillStyle = '#f0cf78'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 40px ${CIN}, Georgia`; x.fillText('OUR', 270, 250); x.font = `800 52px ${CIN}, Georgia`; x.fillText('CHRISTMAS', 270, 310); x.fillText('STORY', 270, 372);
    x.font = `italic 600 40px ${COR}, Georgia`; x.fillText('for ' + to, 270, 470); x.beginPath(); x.moveTo(170, 420); x.lineTo(370, 420); x.stroke(); return P.TX(k);
  }
  const treeCut = (() => {
    const k = document.createElement('canvas'); k.width = 200; k.height = 300; const x = k.getContext('2d'); x.fillStyle = '#1f5a36'; x.beginPath(); x.moveTo(100, 10);
    for (let i = 0; i < 4; i++) { const y = 60 + i * 55, w = 40 + i * 26; x.lineTo(100 + w, y + 20); x.lineTo(100 + w * .45, y + 10); }
    x.lineTo(115, 250); x.lineTo(115, 290); x.lineTo(85, 290); x.lineTo(85, 250);
    for (let i = 3; i >= 0; i--) { const y = 60 + i * 55, w = 40 + i * 26; x.lineTo(100 - w * .45, y + 10); x.lineTo(100 - w, y + 20); }
    x.closePath(); x.fill(); x.strokeStyle = '#e3bb5c'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#ffd27a'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(70 + hash(i) * 60, 60 + hash(i + 1) * 180, 4, 0, 7); x.fill(); }
    x.fillStyle = '#ffe08a'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 16, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(100 + Math.cos(a) * r, 12 + Math.sin(a) * r); } x.fill(); return new THREE.CanvasTexture(k);
  })();
  function build(n) {
    const to = F.txt().to; while (BOOK.children.length) BOOK.remove(BOOK.children[0]); FLIPS = []; PTREES = []; bookMats.length = 0;
    const table = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), bm(new THREE.MeshStandardMaterial({ map: P.woodTex, roughness: .6, transparent: true }))); table.rotation.x = -Math.PI / 2; table.position.y = -.01; BOOK.add(table);
    const back = new THREE.Mesh(new THREE.BoxGeometry(PW * 2 + .22, .08, PDp + .22), bm(new THREE.MeshStandardMaterial({ color: 0x6e1216, roughness: .55, transparent: true }))); back.position.y = .04; BOOK.add(back);
    const pt = pageTex(), cream = () => bm(new THREE.MeshStandardMaterial({ color: 0xeae0c8, transparent: true })), red = () => bm(new THREE.MeshStandardMaterial({ color: 0x6e1216, transparent: true }));
    [-1, 1].forEach(sg => { const blk = new THREE.Mesh(new THREE.BoxGeometry(PW, .07, PDp), [cream(), cream(), bm(new THREE.MeshStandardMaterial({ map: pt, roughness: .85, transparent: true })), cream(), cream(), cream()]); blk.position.set(sg * PW / 2, .115, 0); BOOK.add(blk); });
    for (let k = 0; k < Math.max(0, n - 1); k++) { const piv = new THREE.Group(); piv.position.y = PY + k * .004; const pg = new THREE.Mesh(new THREE.PlaneGeometry(PW, PDp), bm(new THREE.MeshStandardMaterial({ map: pt, roughness: .85, side: THREE.DoubleSide, transparent: true }))); pg.rotation.x = -Math.PI / 2; pg.position.x = PW / 2; piv.add(pg); BOOK.add(piv); FLIPS.push(piv); }
    COVER = new THREE.Group(); COVER.position.y = PY + .03 + n * .004;
    const cv2 = new THREE.Mesh(new THREE.BoxGeometry(PW + .1, .06, PDp + .2), [red(), red(), bm(new THREE.MeshStandardMaterial({ map: coverTex(to), roughness: .5, metalness: .1, transparent: true })), bm(new THREE.MeshStandardMaterial({ map: pt, roughness: .85, transparent: true })), red(), red()]); cv2.position.x = (PW + .1) / 2; COVER.add(cv2); BOOK.add(COVER);
    const tm2 = bm(new THREE.MeshStandardMaterial({ map: treeCut, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .8 }));
    [[.42, .55], [2.25, .5]].forEach(([x, h]) => { const piv = new THREE.Group(); piv.position.set(x, PY + .02, -.55); const tr2 = new THREE.Mesh(new THREE.PlaneGeometry(.75 * h * 1.6, 1.1 * h * 1.6), tm2); tr2.position.y = .55 * h * 1.6; piv.add(tr2); BOOK.add(piv); PTREES.push(piv); });
    [[-3.4, -1.2], [3.6, 1.4]].forEach(([x, z]) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sp.position.set(x, .5, z); sp.scale.setScalar(4); BOOK.add(sp); bm(sp.material); });
  }
  const pu = (k, n) => n > 1 ? .06 + .8 * k / (n - 1) : .5;
  function update(tr, t, c) {
    bookMats.forEach(m => { m.opacity = 1; }); BOOK.position.set(0, 0, 0); const n = c.n, ORB = F.ORB;
    const co = io(cl((ORB - (pu(0, n) - .07)) / .035)); COVER.rotation.z = co * Math.PI * .985;
    FLIPS.forEach((f, j) => { const k = j + 1, a = io(cl((ORB - (pu(k, n) - .075)) / .035)); f.rotation.z = a * Math.PI * .98; f.position.y = a > .5 ? COVER.position.y + .035 + j * .004 : PY + (n - 1 - j) * .004; });
    bPop = []; for (let k = 0; k < n; k++) { const up = cl((ORB - (pu(k, n) - .04)) / .03), down = k < n - 1 ? cl((ORB - (pu(k + 1, n) - .085)) / .015) : cl((tr - 19) / .6); bPop[k] = sOut(up) * (1 - down); }
    const cur = bPop.reduce((m, v, i) => v > bPop[m] ? i : m, 0), pv = bPop[cur]; PTREES.forEach(tp => { tp.rotation.x = -Math.PI / 2 * (1 - pv); });
  }
  function place(p, idx, k, u, tr, t, c) {
    F.PU[idx] = pu(idx, c.n); const sc = Math.min(2.3 / p.w, 2.2 / p.h), pop = bPop[idx] || 0, th = -Math.PI / 2 * (1 - pop), hh = p.h * sc / 2;
    if (pop < .01) return null;
    const piv = V3(PW / 2, PY + .03, .05).add(BOOK.position); p.g.visible = true;
    p.g.position.copy(piv.clone().add(V3(0, hh * Math.cos(th), hh * Math.sin(th)))); p.g.scale.setScalar(sc); p.g.rotation.set(th, 0, 0);
    return null;
  }
  const camera = (tr, c) => [V3(lerp(.85, 0, c.pull) + Math.sin(tr * .3) * .2, lerp(7.2, 10.2, c.pull), lerp(8.4, 9.2, c.pull)), V3(lerp(.9, 0, c.pull), lerp(.6, .2, c.pull), lerp(-.5, -.3, c.pull))];
  function story(tr, c) {
    const n = c.n; const iC = { p: V3(.85, lerp(13, 7.2, io(prog(tr, 0, 6))), lerp(11, 8.4, io(prog(tr, 0, 6)))), l: V3(1.2, .3, 0) }; let oC = null;
    if (tr < 6.6) { const SEED = F.SEED; SEED.visible = true; SEED.position.set(lerp(.3, 2.6, io(prog(tr, 1.6, 2.6))), PY + .35, lerp(-.4, .6, prog(tr, 1.6, 2.6))); SEED.scale.setScalar(2.2); SEED.material.opacity = Math.sin(prog(tr, 1.6, 2.6) * Math.PI) * .8; }
    if (tr > c.OUT) {
      const cl2 = io(prog(tr, 26.6, 1.6)); FLIPS.forEach(f => { f.rotation.z *= (1 - cl2); }); COVER.rotation.z *= (1 - cl2);
      const pop = prog(tr, 19.6, .6); if (pop > 0 && cl2 < .3) { F.notes.paintNote('page', tr, 20.4); F.notes.showNote(F.notes.NB, V3(PW / 2, COVER.position.y + .04 + n * .004, 0).add(BOOK.position), 2.35, 2.94, F.qFace(-Math.PI / 2, 0, 0)); }
      const back = io(prog(tr, 26.6, 1.8)); oC = { p: V3(1.3, 6.4, 2.9).lerp(V3(.6, 9.5, 9.5), back), l: V3(1.3, .2, -.25).lerp(V3(.8, 0, .3), back) };
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0; [6.6, 19.6].forEach(tt => a.noise(t0 + tt, .5, 'bandpass', 1800, 700, .2, 1.2)); a.noise(t0 + 26.7, .6, 'bandpass', 1500, 500, .2, 1.2); a.noise(t0 + 28.2, .15, 'lowpass', 400, 80, .5, 1); }
  return { roots: [BOOK], build, update, place, hang: .12, camera, story, sfx };
}
