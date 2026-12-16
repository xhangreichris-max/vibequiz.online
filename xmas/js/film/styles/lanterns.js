// lanterns: wish lanterns; the first is lit by a match, then every photo glows on a paper lantern rising
// into the night with hundreds of others.
import { lerp, prog, io, hash } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const LAN = new THREE.Group(); F.scene.add(LAN); const lanMats = []; let BGL = [];
  /* the photo lanterns rise slowly; during the pull back (18.7..20.9 s) the column settles lower, so the top lantern stays
     clear of the name written above it */
  const rise = tr => (tr - 6.5) * .22 - 2.2 * io(prog(tr, 18.7, 2.2));
  const lanPos = (i, n, tr) => V3(Math.sin(i * 1.9 + .4) * 1.5, (i - (n - 1) / 2) * 2.9 + rise(tr), -i * .9);
  for (let i = 0; i < 240; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.lanTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); const z = -4 - hash(i + .3) * 34, sz = .5 + hash(i + .6) * .7; sp.scale.set(sz, sz * 1.3, 1); LAN.add(sp); BGL.push({ sp, x: (hash(i) - .5) * (22 + (-z) * .9), y0: (hash(i + .9) - .5) * 36, z, v: .25 + hash(i + 1.2) * .35, ph: hash(i + 2) * 6.3 }); lanMats.push(sp.material); }
  const hills = new THREE.Mesh(new THREE.PlaneGeometry(90, 14), new THREE.MeshBasicMaterial({ color: 0x07060c, transparent: true })); hills.position.set(0, -16, -24); LAN.add(hills); lanMats.push(hills.material);
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(90, 40), new THREE.MeshBasicMaterial({ color: 0x0b0c1a, transparent: true })); lake.rotation.x = -Math.PI / 2; lake.position.set(0, -12, -10); LAN.add(lake); lanMats.push(lake.material);
  /* the first lantern, lit by a match */
  const FL1 = new THREE.Group();
  { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.lanTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.set(.9, 1.2, 1); FL1.add(sp); const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fl.scale.setScalar(.9); fl.position.y = -.65; FL1.add(fl); FL1.userData = { sp, fl }; }
  FL1.visible = false; F.scene.add(FL1);

  function update(tr) {
    lanMats.forEach(m => { m.opacity = 1; });
    BGL.forEach(b => { const y = ((b.y0 + b.v * tr + 18) % 36 + 36) % 36 - 18; b.sp.position.set(b.x + Math.sin(tr * .4 + b.ph) * .3, y, b.z); b.sp.material.opacity = (.65 + .35 * Math.sin(tr * 3 + b.ph * 5)); });
    LAN.position.set(0, 0, 0);
  }
  function place(p, idx, k, u, tr, t, c) {
    const n = c.n, lp = lanPos(idx, n, tr); F.PU[idx] = n > 1 ? .06 + .8 * idx / (n - 1) : .5;
    p.lan.visible = tr > 6.3; p.lan.position.copy(lp).add(LAN.position); p.lan.rotation.set(0, Math.sin(tr * .5 + idx) * .18, Math.sin(tr * .8 + idx * 1.4) * .05);
    p.lanM.forEach((m, j) => { m.opacity = (j === 0 ? .9 : j === 3 ? (.5 + .15 * Math.sin(tr * 11 + idx) * Math.sin(tr * 6.7 + idx)) : 1); });
    p.lan.children[2].visible = true;
    return null;
  }
  function seg(c, tr) { const n = c.n, i0 = Math.min(n - 1, Math.floor(c.sU)), i1 = Math.min(n - 1, i0 + 1), fr = io(c.sU - i0); return lanPos(i0, n, tr).lerp(lanPos(i1, n, tr), fr); }
  const camera = (tr, c) => [seg(c, tr).lerp(V3(0, (tr - 6.5) * .22, -2), c.pull).add(V3(Math.sin(tr * .3) * .6 + .3, lerp(-1.5, -3, c.pull), lerp(8.4, 19, c.pull))), seg(c, tr).lerp(V3(0, (tr - 6.5) * .22 + 1, -4), c.pull).add(V3(0, -.35, 0))];
  function story(tr, c) {
    const lit = prog(tr, 1.0, .9), rise = io(prog(tr, 2.6, 4.2)); FL1.visible = tr < 7.2; FL1.position.set(.2, lerp(-10.3, -5.5, rise), 3);
    FL1.userData.sp.material.opacity = lit * (1 - prog(tr, 6.4, .8)); FL1.userData.fl.material.opacity = (tr > .9 ? 1 : 0) * (1 - prog(tr, 6.4, .8)) * (.7 + .3 * Math.sin(tr * 13)); FL1.userData.fl.scale.setScalar(tr < 1.4 ? .4 + prog(tr, .9, .5) * 1.4 : .9);
    const fa = prog(tr, 2.4, 3.4); BGL.forEach(b => { b.sp.material.opacity *= fa; });
    const iC = { p: V3(.3, lerp(-9.2, -5.0, rise), lerp(12.5, 9.5, rise)), l: FL1.position.clone().add(V3(0, .8, 0)) }; let oC = null;
    if (tr > c.OUT) {
      oC = { p: V3(0, 4, 29), l: V3(0, 4.2, -2) }; F.tp.show(F.txt().to, 9.5, 16, V3(0, 11.2, -4), prog(tr, 19.4, 2.8), tr, [1, .62, .3], 520);
      if (tr > 20.6) { F.notes.paintNote('sky', tr, 21.6); F.notes.showNote(F.notes.NB, V3(0, -1.2, 2), 6.6, 8.25, F.qFace()); }
    }
    return { iC, oC };
  }
  function sfx(a) { a.noise(a.t0 + .9, .35, 'bandpass', 2500, 900, .4, 1.5); a.noise(a.t0 + 1.2, 1.4, 'lowpass', 700, 300, .12, 1); }
  return { roots: [LAN, FL1], update, place, hang: .12, camera, story, sfx };
}
