// polaroid: an instant camera on a candle-lit wooden table; each photo drops as a print and develops.
import { cl, lerp, prog, io, sOut, hash, PSP } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3, box3 = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const TABLE = new THREE.Group(); F.scene.add(TABLE);
  const tableMat = new THREE.MeshStandardMaterial({ map: P.woodTex, roughness: .6, metalness: 0, transparent: true }); const tableMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 40), tableMat); tableMesh.position.set(0, 8, -.05); TABLE.add(tableMesh);
  const CANDLES = [[-2.6, 1.2], [2.7, 5.5], [-2.8, 10.5], [2.5, 15], [-2.4, 19]].map(([x, y]) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); sp.position.set(x, y, .3); sp.scale.setScalar(5.5); TABLE.add(sp); return sp; });
  /* the instant camera */
  const PCAM = new THREE.Group();
  {
    const bm2 = new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: .5, metalness: .3, envMap: P.envTex }), body = box3(2.5, 1.8, 1.0, bm2); PCAM.add(body);
    ['#d9332b', '#f29a2e', '#f5d547', '#3fa34d', '#2f78c4'].forEach((c, i) => { const st = box3(.12, 1.82, 1.02, new THREE.MeshStandardMaterial({ color: c, roughness: .4 })); st.position.x = -.25 + i * .12; PCAM.add(st); });
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.48, .52, .35, 40), new THREE.MeshStandardMaterial({ color: 0x111114, roughness: .3, metalness: .6, envMap: P.envTex })); lens.rotation.x = Math.PI / 2; lens.position.set(.3, -.05, .65); PCAM.add(lens);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(.3, 40), new THREE.MeshStandardMaterial({ color: 0x223355, roughness: .05, metalness: .9, envMap: P.envTex, envMapIntensity: 2 })); glass.position.set(.3, -.05, .83); PCAM.add(glass);
    const fl = box3(.5, .28, .06, new THREE.MeshBasicMaterial({ color: 0xf4f4ff })); fl.position.set(-.8, .62, .51); PCAM.add(fl); PCAM.userData.flash = fl;
    const vf = box3(.35, .25, .08, new THREE.MeshStandardMaterial({ color: 0x0b0b0d })); vf.position.set(.85, .62, .52); PCAM.add(vf);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .08, 20), new THREE.MeshStandardMaterial({ color: 0xd9332b })); btn.rotation.x = Math.PI / 2; btn.position.set(-.95, -.55, .52); PCAM.add(btn);
  }
  PCAM.visible = false; F.scene.add(PCAM);
  const PBLANK = (() => { const g = new THREE.Group(); const c2 = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.5), new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: .85 })); const ph = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshStandardMaterial({ color: 0x9aa3b4, roughness: .5 })); ph.position.set(0, .12, .003); g.add(c2, ph); g.visible = false; F.scene.add(g); return g; })();
  let py0 = 0, py1 = 1; const pxAt = y => Math.sin(y * .5) * .7;

  function update(tr, t, c) {
    tableMat.opacity = 1; CANDLES.forEach((cd, i) => { cd.material.opacity = (.8 + .2 * Math.sin(tr * 9 + i * 2) * Math.sin(tr * 5.3 + i)); });
    py0 = -1.6; py1 = (c.n - 1) * PSP + 1.6; const camY = lerp(py0, py1, c.orb); TABLE.position.set(-pxAt(camY), -camY, 0); TABLE.rotation.z = 0;
  }
  function place(p, idx, k, u, tr) {
    const y = idx * PSP, wp = V3(pxAt(y) + (hash(idx + 9) - .5) * .5, y, 0).add(TABLE.position), sc = 1.65 / Math.max(p.w, p.h), sw = (hash(idx + 11) - .5) * .45; F.PU[idx] = (y - py0) / (py1 - py0);
    const drop = cl((F.ORB - (F.PU[idx] - .11)) / .06), dev = cl((F.ORB - (F.PU[idx] - .06)) / .08), on = tr > 6.5 && drop > 0;
    const base = wp.clone(), z = lerp(2.4, .02, sOut(drop)) + Math.max(0, Math.sin(cl((drop - .75) / .25) * Math.PI)) * .12;
    p.pol.visible = on; p.pol.position.set(base.x, base.y, base.z + z); p.pol.scale.setScalar(sc * 1.0); p.pol.rotation.set((1 - drop) * .6, (1 - drop) * -.4, sw + (1 - drop) * 1.6);
    p.dm.uniforms.uDev.value = dev; p.psh.material.opacity = .7 * drop;
    return null;
  }
  const camera = tr => [V3(Math.sin(tr * .35) * .5, -3.0, 7.2), V3(0, -.55, 0)];
  function story(tr, c) {
    const n = c.n, orb0 = TABLE.position.clone(); PCAM.visible = tr < 7.6; const base = V3(.3, -1.1 - io(prog(tr, 6.2, 1.3)) * 4.5, .5).add(orb0); PCAM.position.copy(base); PCAM.userData.flash.material.color.setScalar(tr > 2.1 && tr < 2.35 ? 3 : 1);
    PBLANK.visible = tr > 2.3 && tr < 6.8; const ej = io(prog(tr, 2.4, 1.3)); PBLANK.position.copy(V3(.3, lerp(-1.1, -2.75, ej), .03 + (1 - ej) * .2).add(orb0)); PBLANK.rotation.set(0, 0, (1 - ej) * .05 + ej * -.12);
    const iC = { p: base.clone().add(V3(Math.sin(tr * .4) * .2, -1.3, lerp(8.6, 9.4, prog(tr, 0, 6)))), l: base.clone().add(V3(0, -.7, 0)) }; let oC = null;
    if (tr > c.OUT) {
      F.PRINTS.forEach((p, i) => {
        const a = n > 1 ? Math.PI + .7 + i / (n - 1) * (Math.PI * 2 - 1.4) : Math.PI * 2, hp = P.HA(a); const dst = V3(hp.x * .6, hp.y * .92 - .3, .12 + i * .03); const ki = io(prog(tr, 19.0 + i * .12, 1.3));
        if (p.pol.visible) { p.pol.position.lerp(dst, ki); p.pol.rotation.set(0, 0, lerp(p.pol.rotation.z, (hash(i + 3) - .5) * .5, ki)); p.pol.scale.setScalar(p.pol.scale.x * lerp(1, .7, ki)); }
      });
      oC = { p: V3(0, -2.4, 16.2), l: V3(0, .2, 0) }; const pop = sOut(prog(tr, 20.4, .8));
      if (pop > 0) { F.notes.paintNote('card', tr, 21.2); F.notes.showNote(F.notes.NB, V3(0, .4, .9), 1.95 * pop, 2.44 * pop, F.qFace(0, 0, -.04)); }
    }
    return { iC, oC };
  }
  /** The camera flash (2.1 s). */
  function overlay(o, tr) { if (tr > 2.1 && tr < 2.7) { o.fillStyle = `rgba(255,255,255,${Math.exp(-(tr - 2.1) * 7)})`; o.fillRect(0, 0, 720, 1280); } }
  function sfx(a) { const t0 = a.t0; a.noise(t0 + 2.1, .12, 'highpass', 2000, 5000, .5, 1); a.tone(t0 + 1.6, 600, 4200, .5, .05); for (let i = 0; i < 10; i++) a.noise(t0 + 2.45 + i * .12, .08, 'bandpass', 900, 700, .12, 3); }
  return { roots: [TABLE, PCAM, PBLANK], update, place, hang: .12, camera, story, overlay, sfx };
}
