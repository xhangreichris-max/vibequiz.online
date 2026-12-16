// carousel: a golden carousel rises out of a music box; the photos ride it on gold poles.
import { cl, lerp, prog, io } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3, box3 = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const CAR = new THREE.Group(); F.scene.add(CAR); const RC = 3.0, carMats = []; const goldM = P.goldM; carMats.push(goldM);
  {
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(RC + .5, 1.3, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x8e1a1d, roughness: .5, side: THREE.DoubleSide, transparent: true })); canopy.position.y = 2.75; CAR.add(canopy); carMats.push(canopy.material);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RC + .5, .06, 8, 64), goldM); rim.rotation.x = Math.PI / 2; rim.position.y = 2.1; CAR.add(rim);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(RC + .55, RC + .7, .3, 48), new THREE.MeshStandardMaterial({ color: 0x5a1214, roughness: .45, transparent: true })); base.position.y = -2.35; CAR.add(base); carMats.push(base.material);
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(RC + .6, .05, 8, 64), goldM); rim2.rotation.x = Math.PI / 2; rim2.position.y = -2.2; CAR.add(rim2);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 5, 16), new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb040, emissiveIntensity: .35, metalness: .6, roughness: .3, transparent: true })); pil.position.y = .1; CAR.add(pil); carMats.push(pil.material);
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.starTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); tip.position.set(0, 3.7, 0); tip.scale.setScalar(1.3); CAR.add(tip); carMats.push(tip.material);
  }
  const carLights = [P.ptsObj(140, i => { const a = i / 140 * 6.283; return { p: [Math.cos(a) * (RC + .5), 2.1, Math.sin(a) * (RC + .5)], c: i % 2 ? [1, .8, .45] : [1, .95, .85], h: i / 140 }; }, 420, true, CAR, 26),
    P.ptsObj(150, i => { const a = i / 150 * 6.283; return { p: [Math.cos(a) * (RC + .62), -2.2, Math.sin(a) * (RC + .62)], c: i % 3 ? [1, .78, .4] : [1, .35, .25], h: i / 150 }; }, 420, true, CAR, 26),
    P.ptsObj(90, i => { const a = i / 90 * 6.283; return { p: [Math.cos(a) * 1.1, 3.25, Math.sin(a) * 1.1], c: [1, .85, .5], h: i / 90 }; }, 300, true, CAR, 20)];
  /* the music box */
  const MBOX = new THREE.Group(); const mbW = new THREE.MeshStandardMaterial({ color: 0x4a2814, roughness: .4, metalness: .1, envMap: P.envTex, envMapIntensity: .5 }), mbG = new THREE.MeshStandardMaterial({ color: 0xe0b85c, metalness: 1, roughness: .25, envMap: P.envTex, envMapIntensity: 1.4 });
  {
    const S2 = 9.2, Hh = 2.6, Y = -3.5;
    [[0, Y, S2 / 2, S2, Hh, .3], [0, Y, -S2 / 2, S2, Hh, .3], [S2 / 2, Y, 0, .3, Hh, S2], [-S2 / 2, Y, 0, .3, Hh, S2]].forEach(([x, y, z, w, h, d]) => { const b = box3(w, h, d, mbW); b.position.set(x, y, z); MBOX.add(b); });
    const bot = box3(S2, .2, S2, mbW); bot.position.y = Y - Hh / 2; MBOX.add(bot);
    [[0, Y + Hh / 2, S2 / 2], [0, Y + Hh / 2, -S2 / 2]].forEach(([x, y, z]) => { const t2 = box3(S2 + .1, .08, .36, mbG); t2.position.set(x, y, z); MBOX.add(t2); });
    [[S2 / 2, Y + Hh / 2, 0], [-S2 / 2, Y + Hh / 2, 0]].forEach(([x, y, z]) => { const t2 = box3(.36, .08, S2 + .1, mbG); t2.position.set(x, y, z); MBOX.add(t2); });
    const lid = new THREE.Group(); lid.position.set(0, Y + Hh / 2, -S2 / 2); const lb = box3(S2 + .2, .3, S2 + .2, mbW); lb.position.set(0, .15, S2 / 2); lid.add(lb); const lt = box3(S2 - .6, .06, S2 - .6, mbG); lt.position.set(0, .31, S2 / 2); lid.add(lt);
    const mir = new THREE.Mesh(new THREE.PlaneGeometry(S2 - 1, S2 - 1), new THREE.MeshStandardMaterial({ color: 0x8a8f99, metalness: 1, roughness: .08, envMap: P.envTex, envMapIntensity: 1.4, side: THREE.DoubleSide })); mir.rotation.x = Math.PI / 2; mir.position.set(0, -.02, S2 / 2); lid.add(mir); MBOX.add(lid); MBOX.userData.lid = lid;
    const key = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .7, 12), mbG); sh.rotation.z = Math.PI / 2; sh.position.x = .35; const bow = new THREE.Mesh(new THREE.TorusGeometry(.35, .09, 10, 24), mbG); bow.position.x = .75; bow.rotation.y = Math.PI / 2; key.add(sh, bow); key.position.set(S2 / 2 + .15, Y, 0); MBOX.add(key); MBOX.userData.key = key;
  }
  F.scene.add(MBOX);
  let cRot = 0;

  function update(tr, t, c) {
    carMats.forEach(m => { m.opacity = 1; }); carLights.forEach(m => { m.uniforms.uT.value = tr; m.uniforms.uGrow.value = prog(tr, 3.0, 1.6) * 1.1; m.uniforms.uA.value = 1; });
    const n = c.n; cRot = n > 1 ? -(cl((c.orb - .08) / .84)) * (n - 1) * 6.283 / n : 0; CAR.position.set(0, 0, 0); CAR.rotation.y = cRot;
  }
  function place(p, idx, k, u, tr, t, c) {
    const n = c.n, a = idx * 6.283 / n; const bob = Math.sin(tr * 1.3 + idx * 1.7) * .18;
    const wp = V3(Math.sin(a) * RC, 1.0 + bob, Math.cos(a) * RC).applyAxisAngle(V3(0, 1, 0), cRot).add(CAR.position);
    F.PU[idx] = n > 1 ? .08 + .84 * idx / (n - 1) : .5;
    p.pole.visible = tr > 6.5 && t < 12; p.pole.position.set(wp.x, (wp.y + 2.1) / 2, wp.z); p.pole.scale.y = Math.max(.01, 2.1 - wp.y);
    return { wp, wy: a + cRot, sc: 1.9 / Math.max(p.w, p.h), sw: Math.sin(tr * .9 + idx) * .03 };
  }
  const camera = tr => [V3(Math.sin(tr * .4) * .6, 1.6, 12.8), V3(0, -.15, 0)];
  function story(tr, c) {
    MBOX.visible = true; const lid = MBOX.userData.lid; const close = io(prog(tr, 27.4, 1.4)); lid.rotation.x = -1.9 * io(prog(tr, .9, 1.6)) * (1 - close); MBOX.userData.key.rotation.x = tr < 3 ? tr * 4 : 12;
    const rise = io(prog(tr, 2.4, 3.0)) * (1 - io(prog(tr, 19.0, 1.5))); CAR.position.y = lerp(-5.6, 0, rise);
    F.PRINTS.forEach(p => { if (p.g.visible) p.g.position.y += CAR.position.y; if (p.pole.visible) p.pole.position.y += CAR.position.y; });
    if (tr > 20.6) F.PRINTS.forEach(p => { p.g.visible = false; p.pole.visible = false; });
    const iC = { p: V3(0, lerp(13, 5, prog(tr, 0, 6)), lerp(20, 15, io(prog(tr, 0, 6)))), l: V3(0, lerp(-3, -.3, io(prog(tr, 1.8, 4))), 0) }; let oC = null;
    if (tr > c.OUT) {
      lid.updateWorldMatrix(true, false); const lp = lid.localToWorld(V3(0, -.06, 4.6)); const q = lid.getWorldQuaternion(new THREE.Quaternion()).multiply(F.qFace(Math.PI / 2, 0, 0));
      const nrm = V3(0, 0, 1).applyQuaternion(q), back = io(prog(tr, 26.4, 1.6)); oC = { p: lp.clone().add(nrm.clone().multiplyScalar(17)).lerp(V3(0, 6, 17), back), l: lp.clone().lerp(V3(0, -2.5, 0), back) };
      if (tr > 19.4 && close < .5) { F.notes.paintNote('mirror', tr, 20.4); F.notes.showNote(F.notes.NB, lp, 5.8, 7.25, q); }
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0; a.noise(t0 + .9, 1.4, 'lowpass', 500, 200, .2, 1); for (let i = 0; i < 9; i++) a.click(t0 + .2 + i * .28); a.noise(t0 + 27.4, 1.2, 'lowpass', 400, 120, .25, 1); a.noise(t0 + 28.6, .15, 'lowpass', 300, 60, .6, 1); }
  return { roots: [CAR, MBOX], update, place, hang: 0, camera, story, sfx };
}
