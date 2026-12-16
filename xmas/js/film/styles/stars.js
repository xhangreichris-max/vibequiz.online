// stars ("Constellation of us"): a night sky where the photos become stars of a heart-shaped constellation.
import { cl, lerp, prog, io, sOut, hash } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const SPACE = new THREE.Group(); F.scene.add(SPACE); let spaceMats = [], CON = null, CONPTS = [], STARS = [], dust = null;
  spaceMats.push(P.ptsObj(2600, i => { const r = hash(i + .2); return { p: [(hash(i) - .5) * 60, (hash(i + .5) - .5) * 60, -6 - hash(i + .9) * 40], c: r < .15 ? [.7, .8, 1] : r < .25 ? [1, .85, .7] : [1, 1, 1], h: hash(i + 3) }; }, 260, true, SPACE, 5));
  [['rgba(120,60,200,.35)', -8, 4, -20, 26], ['rgba(40,120,220,.3)', 9, -3, -24, 30], ['rgba(220,90,140,.22)', 0, 9, -18, 22]].forEach(([c, x, y, z, sz]) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.nebTex(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sp.position.set(x, y, z); sp.scale.setScalar(sz); SPACE.add(sp); spaceMats.push(sp.material); });
  const conMat = new THREE.LineBasicMaterial({ color: 0xffd98a, transparent: true, opacity: .85, blending: THREE.AdditiveBlending });
  const HA = P.HA, hParam = (i, n) => n > 1 ? Math.PI + .62 + i / (n - 1) * (Math.PI * 2 - 1.24) : Math.PI * 2, heartPos = (i, n) => HA(hParam(i, n));
  const SHOT = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.starTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); SHOT.visible = false; F.scene.add(SHOT);
  const shotLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(), V3()]), new THREE.LineBasicMaterial({ color: 0xfff2d0, transparent: true, blending: THREE.AdditiveBlending })); shotLine.visible = false; F.scene.add(shotLine);

  function build(n) {
    if (CON) SPACE.remove(CON); STARS.forEach(s => SPACE.remove(s)); STARS = []; CONPTS = [];
    if (dust) { dust.forEach(d => { SPACE.remove(d.obj); spaceMats = spaceMats.filter(m => m !== d.m); }); }
    for (let i = 0; i < n; i++) CONPTS.push(heartPos(i, n));
    const pts = []; for (let k = 0; k <= 300; k++) pts.push(HA(Math.PI + k / 300 * Math.PI * 2)); CON = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), conMat); CON.geometry.setDrawRange(0, 0); SPACE.add(CON);
    /* the heart's gold dust, drawn twice: the approved reference built it on page load and again on Play (two identical
       additive layers), so that is the brightness it was approved at */
    dust = [0, 1].map(() => {
      const m = P.ptsObj(160, i => { const v = HA(Math.PI + hash(i + 1.1) * Math.PI * 2); return { p: [v.x + (hash(i) - .5) * .3, v.y + (hash(i + .3) - .5) * .3, v.z], c: [1, .9, .7], h: 0 }; }, 200, true, SPACE, 10);
      spaceMats.push(m); return { m, obj: SPACE.children[SPACE.children.length - 1] };
    });
    for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.starTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sp.position.copy(CONPTS[i]); SPACE.add(sp); STARS.push(sp); }
  }
  function update(tr, t, c) {
    spaceMats.forEach(m => { if (m.uniforms) { m.uniforms.uT.value = tr; m.uniforms.uGrow.value = 1.1; m.uniforms.uA.value = 1; } else m.opacity = 1; }); conMat.opacity = .85;
    SPACE.position.set(0, 0, 0); const { n, sU, pull } = c;
    if (CON) {
      const a = n > 1 ? hParam(Math.min(n - 1, sU), n) : Math.PI * 2; CON.geometry.setDrawRange(0, Math.floor(lerp((a - Math.PI) / (Math.PI * 2) * 300, 301, pull)));
      STARS.forEach((sp, i) => { const arr = cl((sU - i + .35) / .35), tw = .55 + .2 * Math.sin(tr * 3 + i * 2); sp.scale.setScalar(arr < 1 ? lerp(tw, 3.2, arr * arr) : 0.001 + .5 * pull); sp.material.opacity = (arr < 1 ? 1 - arr * arr * .9 : .35 * pull); });
    }
  }
  function place(p, idx, k, u, tr, t, c) {
    const n = c.n, wp = CONPTS[idx].clone().add(SPACE.position); let sc = (1.7 - c.pull * .3) / Math.max(p.w, p.h); F.PU[idx] = n > 1 ? .06 + .8 * idx / (n - 1) : .5;
    const arr = cl((c.sU - idx + .25) / .3); wp.y += p.h * sc / 2; if (arr <= 0) return null; sc *= sOut(arr);
    return { wp, wy: Math.sin(tr * .6 + idx) * .12, sc, sw: Math.sin(tr * .8 + idx * 1.3) * .04 };
  }
  function seg(c) { const n = c.n, i0 = Math.min(n - 1, Math.floor(c.sU)), i1 = Math.min(n - 1, i0 + 1), fr = io(c.sU - i0); return CONPTS[i0].clone().lerp(CONPTS[i1], fr); }
  const camera = (tr, c) => [seg(c).add(V3(0, 0, 0)).lerp(V3(0, .2, 0), c.pull).add(V3(Math.sin(tr * .5) * .25, -.25, lerp(7.2, 23, c.pull))), seg(c).lerp(V3(0, .2, 0), c.pull).add(V3(0, -.35, 0))];
  function story(tr, c) {
    SHOT.visible = false; shotLine.visible = false;
    const sh = prog(tr, .6, 1.5), sh2 = prog(tr, 25.6, 1.2); const sP = sh > 0 && sh < 1 ? sh : sh2 > 0 && sh2 < 1 ? sh2 : -1;
    if (sP >= 0) {
      const a = sh2 > 0 && sh2 < 1 ? V3(9, 8, -4) : V3(-12, 9, -6), b = sh2 > 0 && sh2 < 1 ? V3(-8, 2, -4) : V3(10, 3, -6); const hp = a.clone().lerp(b, io(sP)), tp = a.clone().lerp(b, Math.max(0, io(sP) - .18));
      SHOT.visible = true; SHOT.position.copy(hp); SHOT.scale.setScalar(2.6); SHOT.material.opacity = 1 - sP * .3; shotLine.visible = true; shotLine.geometry.setFromPoints([tp, hp]); shotLine.material.opacity = 1 - sP;
    }
    const iC = { p: V3(0, 1, lerp(26, 14, io(prog(tr, 0, 6)))), l: V3(0, 1, 0) }; let oC = null;
    if (tr > c.OUT) {
      oC = { p: V3(0, -.5, 31), l: V3(0, -.8, 0) }; F.tp.show(F.txt().to, 8.5, 14, V3(0, 6.9, -.5), prog(tr, 19.3, 2.8), tr, [.85, .9, 1], 420);
      if (tr > 20.2) { F.notes.paintNote('sky', tr, 21.2); F.notes.showNote(F.notes.NB, V3(0, -7.4, 0), 7.6, 9.5, F.qFace()); }
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0; a.noise(t0 + .6, 1.4, 'bandpass', 800, 4000, .2, 4); a.noise(t0 + 25.6, 1.1, 'bandpass', 900, 4200, .16, 4); [0, 1, 2, 3].forEach(i => a.tone(t0 + 19.3 + i * .35, 1318 * (1 + i * .12), 1318 * (1 + i * .12), 1.6, .05)); }
  return { roots: [SPACE, SHOT, shotLine], build, update, place, hang: .12, camera, story, sfx };
}
