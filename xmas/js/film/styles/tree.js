// tree: a glowing 3D Christmas tree; the photos hang as ornaments and the camera spirals up past each one.
import { lerp, prog, io, sOut, hash } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const TREE = new THREE.Group(); F.scene.add(TREE); const TH = 6.2, TB = 2.35, TY0 = -3.1;
  const treeR = y => TB * (1 - (y - TY0) / TH);
  const treeMats = [
    P.ptsObj(4200, i => { const y = TY0 + Math.pow(hash(i), .8) * TH, a = hash(i + .3) * 6.283, r = treeR(y) * (.55 + .45 * Math.sqrt(hash(i + .6))); const g = .12 + hash(i + .9) * .22; return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: [g * .25, g, g * .45], h: (y - TY0) / TH }; }, 95, false, TREE),
    P.ptsObj(900, i => { const y = TY0 + Math.pow(hash(i + 7), .85) * TH, a = hash(i + 7.3) * 6.283, r = treeR(y) * (.9 + hash(i + 7.6) * .15); const k = hash(i + 8); const c = k < .62 ? [1, .78, .42] : k < .8 ? [1, .35, .25] : k < .92 ? [1, .95, .85] : [.5, .7, 1]; return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c, h: (y - TY0) / TH }; }, 190, true, TREE),
    P.ptsObj(520, i => { const u = i / 520, y = TY0 + .2 + u * (TH - .6), a = u * 6.283 * 5.5, r = treeR(y) + .05; return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: [1, .85, .5], h: (y - TY0) / TH }; }, 150, true, TREE)];
  const STAR = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.starTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); STAR.position.set(0, TY0 + TH + .25, 0); STAR.scale.setScalar(1.5); TREE.add(STAR);
  const th0 = -.4, thE = th0 + Math.PI * 2 * .78; let th = 0, hh2 = 0, Rr = 0;

  function update(tr, t, c) {
    TREE.position.set(0, 0, 0); TREE.rotation.y = tr * .045; const grow = prog(tr, 1.9, 3.0);
    treeMats.forEach(m => { m.uniforms.uT.value = tr; m.uniforms.uGrow.value = grow * 1.08; m.uniforms.uA.value = 1; });
    STAR.material.opacity = prog(tr, 4.7, .5); STAR.material.rotation = tr * .3; STAR.scale.setScalar(1.4 + .15 * Math.sin(tr * 3)); P.ribbonMat.opacity = 1;
    th = lerp(th0, thE, c.orb); hh2 = lerp(-2.4, 2.3, c.orb); Rr = lerp(9.6, 8.2, Math.sin(c.orb * Math.PI));
  }
  function place(p, idx, k, u, tr) {
    const ty = TREE.rotation.y, y = lerp(-2.0, 1.9, u), phi = lerp(th0, thE, lerp(.1, .92, u)) - ty, r = treeR(y) * .92 + .55;
    F.PU[idx] = lerp(.1, .92, u);
    return { wp: V3(Math.sin(phi) * r, y, Math.cos(phi) * r).applyAxisAngle(V3(0, 1, 0), ty).add(TREE.position), wy: phi + ty, sc: 1.3 / Math.max(p.w, p.h), sw: Math.sin(tr * 1.3 + idx * 1.3) * .07 };
  }
  const camera = () => [V3(Math.sin(th) * Rr, hh2 + .3, Math.cos(th) * Rr), V3(0, hh2 * .92 - .85, 0)];
  function story(tr, c) {
    const SEED = F.SEED; SEED.visible = tr < 2.6; const fall = io(prog(tr, .3, 1.6)); SEED.position.set(0, lerp(7, -3.0, fall), 0);
    SEED.scale.setScalar(tr < 1.9 ? .9 : .9 + io(prog(tr, 1.9, .6)) * 5); SEED.material.opacity = tr < 1.9 ? 1 : 1 - prog(tr, 1.9, .7);
    const iC = { p: V3(0, lerp(-1.8, -.8, prog(tr, 0, 6)), lerp(16, 12, io(prog(tr, 0, 6)))), l: V3(0, lerp(-2.4, .2, io(prog(tr, 1.6, 4.2))), 0) }; let oC = null;
    if (tr > c.OUT) {
      oC = { p: V3(0, .5, 16.5), l: V3(0, .8, 0) }; const fl = prog(tr, 19.0, .5); STAR.scale.setScalar(1.6 + Math.sin(fl * Math.PI) * 4 + (tr > 19.5 ? .4 : 0));
      const pop = sOut(prog(tr, 21.0, .9)); if (pop > 0) { F.notes.paintNote('tag', tr, 21.8); F.notes.showNote(F.notes.NB, V3(.9, -2.35, 4.2), 2.2 * pop, 2.75 * pop, F.qFace(0, -.1, .06 + Math.sin(tr * 1.3) * .03)); }
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0; a.tone(t0 + .3, 2400, 900, 1.5, .05); a.noise(t0 + 1.9, 1.2, 'bandpass', 600, 3000, .18, 2); [0, 1, 2].forEach(i => a.tone(t0 + 19 + i * .12, 1568 * (1 + i * .25), 1568 * (1 + i * .25), 1.4, .06)); }
  return { roots: [TREE], update, place, hang: .28, ribbon: true, camera, story, sfx };
}
