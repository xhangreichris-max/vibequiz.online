// garland: a fairy-light garland with wooden pegs; the camera glides along it past each photo.
import { lerp, prog, io, sOut, hash, SPc } from '../timeline.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const GARL = new THREE.Group(); F.scene.add(GARL);
  const GY = 1.75, SAG = .42; let garlMats = [], PEGS = [], gx0 = 0, gx1 = 1;
  const pegMat = new THREE.MeshStandardMaterial({ color: 0xb88a5a, roughness: .7, transparent: true });
  const gy = x => { const u = (x + SPc / 2) / SPc; return GY - SAG * Math.pow(Math.sin(Math.PI * u), 2); };

  function build(n) {
    while (GARL.children.length) GARL.remove(GARL.children[0]); garlMats = []; PEGS = [];
    const x0 = -SPc * 1.2, x1 = (n - 1) * SPc + SPc * 1.2, L = x1 - x0;
    const pts = []; for (let x = x0; x <= x1; x += .08) pts.push(V3(x, gy(x), Math.sin(x * .7) * .08));
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x6b5236, transparent: true })); GARL.add(wire); garlMats.push({ uniforms: null, line: wire.material });
    const nb = Math.floor(L / .26);
    garlMats.push(P.ptsObj(nb, i => { const x = x0 + i * .26 + .05, k = hash(i + 3.3); const c = k < .5 ? [1, .78, .4] : k < .65 ? [1, .3, .22] : k < .8 ? [.4, 1, .55] : k < .92 ? [.45, .6, 1] : [1, .95, .85]; return { p: [x, gy(x) - .06, Math.sin(x * .7) * .08 + .02], c, h: (x - x0) / L }; }, 950, true, GARL, 34));
    /* a second, out-of-focus garland far behind for depth */
    const nb2 = Math.floor((L + 12) / .4);
    garlMats.push(P.ptsObj(nb2, i => { const x = x0 - 6 + i * .4, u = (x + 2) / 4.2; return { p: [x, 3.1 - .7 * Math.pow(Math.sin(Math.PI * u), 2), -4.5], c: [1, .75, .4], h: (x - x0) / L }; }, 1300, true, GARL, 40));
    garlMats.push(P.ptsObj(260, i => ({ p: [x0 - 6 + hash(i) * (L + 12), -3 + hash(i + .4) * 6.5, -9 - hash(i + .8) * 3], c: [1, .65 + hash(i + 1) * .2, .35], h: hash(i + 2) }), 2600, true, GARL, 60));
    for (let i = 0; i < n; i++) { const peg = new THREE.Mesh(new THREE.BoxGeometry(.08, .26, .06), pegMat); peg.position.set(i * SPc, gy(i * SPc) - .06, .06); GARL.add(peg); PEGS.push(peg); }
  }
  function update(tr, t, c) {
    garlMats.forEach(m => { if (m.line) { m.line.opacity = prog(tr, .6, .5); return; } m.uniforms.uT.value = tr; m.uniforms.uGrow.value = prog(tr, 1.0, 3.4) * 1.1; m.uniforms.uA.value = 1; }); pegMat.opacity = 1;
    const n = c.n; gx0 = -1.3; gx1 = (n - 1) * SPc + 1.3; const camX = lerp(lerp(gx0, gx1, c.orb), (n - 1) * SPc / 2, io(prog(tr, 18.8, 1.6))); GARL.position.set(-camX, 0, 0);
  }
  function place(p, idx, k, u, tr) {
    const x = idx * SPc; F.PU[idx] = (x - gx0) / (gx1 - gx0); if (PEGS[idx]) PEGS[idx].visible = true;
    return { wp: V3(x, gy(x) - .1, Math.sin(x * .7) * .08 + .03).add(GARL.position), wy: Math.sin(tr * .9 + idx) * .12, sc: 1.75 / Math.max(p.w, p.h), sw: Math.sin(tr * 1.5 + idx * 1.7) * .06 };
  }
  const camera = tr => [V3(-.7, .6 + Math.sin(tr * .6) * .12, 7.6), V3(.35, .45, 0)];
  function story(tr, c) {
    const iC = { p: V3(-.9, .3, lerp(4.4, 7.6, io(prog(tr, .4, 5.4)))), l: V3(.35, .45, 0) }; let oC = null;
    if (tr > c.OUT) {
      oC = { p: V3(0, .9, 13.5), l: V3(0, 1.0, 0) };
      F.tp.show(F.txt().to, 6.2, 8, V3(0, 3.9, -.4), prog(tr, 19.1, 2.6), tr, [1, .75, .4], 260);
      const sw = Math.sin(tr * 1.4) * .04, pop = sOut(prog(tr, 19.6, .9));
      if (pop > 0) { F.notes.paintNote('kraft', tr, 20.6); F.notes.showNote(F.notes.NB, V3(0, -1.25 - (1 - pop) * 3, 1.6), 2.5 * pop, 3.12 * pop, F.qFace(0, 0, sw)); }
    }
    return { iC, oC };
  }
  function sfx(a) { a.click(a.t0 + .8); for (let i = 0; i < 8; i++) a.noise(a.t0 + 1.0 + i * .42, .04, 'highpass', 4000, 7000, .08 + .02 * i); }
  return { roots: [GARL], build, update, place, hang: .12, camera, story, sfx };
}
