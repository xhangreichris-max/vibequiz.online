// train: a toy Christmas train carries the photos through a snowy village to "{name}'s Station".
import { cl, lerp, prog, io, hash } from '../timeline.js';

const WL = 2.75, TV = 2.4;
function trainVraw(t) { return TV * io(prog(t, 3.3, 2.6)) * (1 - io(prog(t, 18.7, 3.6))); }
export const trainV = t => trainVraw(t);
const TRV = (() => { const a = [0]; let x = 0; for (let i = 1; i <= 1600; i++) { const t = i * .02; x += trainVraw(t) * .02; a.push(x); } return a; })();
export function trainX(t) { const i = cl(t / .02, 0, 1599), i0 = Math.floor(i); return lerp(TRV[i0], TRV[i0 + 1], i - i0); }

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3, envTex = P.envTex;
  const TRN = new THREE.Group(); F.scene.add(TRN); const trnMats = []; let WAG = [], SCN = [], SLP = [], WHEELS = [], PUFFS = [];
  const tm = (c, o = {}) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: .45, metalness: .2, transparent: true, envMap: envTex, envMapIntensity: .8, ...o }); trnMats.push(m); return m; };
  const mRed = tm(0xb3141c, { roughness: .25, metalness: .35 }), mGrn = tm(0x1f5a36, { roughness: .3, metalness: .3 }), mBlk = tm(0x161214, { roughness: .4, metalness: .5 }), mGold = tm(0xe3bb5c, { metalness: 1, roughness: .22, envMapIntensity: 1.5 }), mSnow = tm(0x7d89a3, { roughness: 1, metalness: 0, envMapIntensity: 0 }), mRail = tm(0x9aa0aa, { metalness: .9, roughness: .3 }), mWood = tm(0x4a2d1a, { roughness: .8, metalness: 0 }), mPine = tm(0x1b4428, { roughness: .85, metalness: 0 }), mHouse = tm(0x5a3322, { roughness: .8, metalness: 0 }), mRoof = tm(0xeef2f8, { roughness: .9, metalness: 0 });
  const mWin = new THREE.MeshBasicMaterial({ color: 0xffc477, transparent: true }); trnMats.push(mWin);
  const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), cyl = (r1, r2, h, m, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
  function wheel(x, z, r = .28) { const w = cyl(r, r, .12, mRed, 24); w.rotation.x = Math.PI / 2; w.position.set(x, r, z); const hub = cyl(r * .35, r * .35, .14, mGold, 12); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); const sp = box(r * 1.7, .05, .13, mGold); sp.position.copy(w.position); WHEELS.push({ sp, r }); return [w, hub, sp]; }
  /* the station */
  const STN = new THREE.Group();
  {
    const pm = new THREE.MeshStandardMaterial({ color: 0x6d6a70, roughness: .9 }), pl = box(16, .55, 2.2, pm); pl.position.set(0, .27, 2.05); STN.add(pl); const ed = box(16, .06, .25, new THREE.MeshStandardMaterial({ color: 0xe3bb5c, metalness: .8, roughness: .3 })); ed.position.set(0, .56, 1.0); STN.add(ed);
    const pst = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: .6, roughness: .4 }); [-2.9, 2.9].forEach(x => { const p2 = box(.14, 4.2, .14, pst); p2.position.set(x, 2.5, 2.6); STN.add(p2); });
    [-6.5, 6.5].forEach(x => { const lp = box(.1, 3.2, .1, pst); lp.position.set(x, 2.1, 2.7); STN.add(lp); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); gl.position.set(x, 3.8, 2.7); gl.scale.setScalar(2.2); STN.add(gl); });
  }
  STN.visible = false; F.scene.add(STN);

  function build(n) {
    while (TRN.children.length) TRN.remove(TRN.children[0]); WAG = []; SCN = []; SLP = []; WHEELS = []; PUFFS.forEach(pf => { const i = trnMats.indexOf(pf.material); if (i >= 0) trnMats.splice(i, 1); }); PUFFS = [];
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), mSnow); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -.02, -10); TRN.add(ground);
    const r1 = box(140, .06, .06, mRail), r2 = box(140, .06, .06, mRail); r1.position.set(-30, .05, .42); r2.position.set(-30, .05, -.42); TRN.add(r1, r2);
    for (let i = 0; i < 70; i++) { const sl = box(.22, .05, 1.15, mWood); sl.position.set(0, .02, 0); TRN.add(sl); SLP.push({ m: sl, b: i * .9 }); }
    /* engine */
    const E = new THREE.Group(); const boil = cyl(.5, .5, 1.9, mRed, 32); boil.rotation.z = Math.PI / 2; boil.position.set(.25, 1.0, 0); E.add(boil);
    [-.45, .2, .85].forEach(x => { const b = cyl(.52, .52, .08, mGold, 32); b.rotation.z = Math.PI / 2; b.position.set(x, 1.0, 0); E.add(b); });
    const front = cyl(.52, .52, .1, mBlk, 32); front.rotation.z = Math.PI / 2; front.position.set(1.22, 1.0, 0); E.add(front);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c0 })); lamp.position.set(1.3, 1.35, 0); E.add(lamp);
    const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); lg.position.copy(lamp.position); lg.scale.setScalar(1.6); E.add(lg); trnMats.push(lg.material);
    const chim = cyl(.17, .12, .55, mBlk, 16); chim.position.set(.85, 1.75, 0); E.add(chim); const chT = cyl(.26, .17, .18, mBlk, 16); chT.position.set(.85, 2.05, 0); E.add(chT); const chB = cyl(.27, .27, .05, mGold, 16); chB.position.set(.85, 2.15, 0); E.add(chB);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mGold); dome.position.set(.1, 1.48, 0); E.add(dome);
    const cab = box(.95, 1.05, 1.05, mGrn); cab.position.set(-1.0, 1.25, 0); E.add(cab); const roof = box(1.2, .12, 1.25, mRed); roof.position.set(-1.0, 1.84, 0); E.add(roof); const rt = box(1.22, .04, 1.27, mGold); rt.position.set(-1.0, 1.77, 0); E.add(rt);
    const cw = box(.42, .36, 1.07, mWin); cw.position.set(-1.0, 1.38, 0); E.add(cw); const chas = box(2.75, .22, .95, mBlk); chas.position.set(.1, .48, 0); E.add(chas); const cowc = box(.3, .3, .9, mRed); cowc.position.set(1.35, .42, 0); cowc.rotation.z = .6; E.add(cowc);
    [[.95, .5, .3], [.2, .5, .3], [-.95, .42, .25]].forEach(([x, z, r]) => { wheel(x, z, r).forEach(m => E.add(m)); wheel(x, -z, r).forEach(m => E.add(m)); });
    E.position.x = WL * .85; TRN.add(E); TRN.userData.engine = E;
    for (let i = 0; i < 8; i++) { const pf = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.nebTex('rgba(235,235,245,.9)'), transparent: true, depthWrite: false })); E.add(pf); PUFFS.push(pf); trnMats.push(pf.material); }
    /* wagons */
    for (let i = 0; i < n; i++) {
      const Wg = new THREE.Group(); const bed = box(WL - .35, .32, 1.05, i % 2 ? mGrn : mRed); bed.position.y = .62; Wg.add(bed); const trim = box(WL - .3, .05, 1.08, mGold); trim.position.y = .8; Wg.add(trim); const trim2 = box(WL - .3, .05, 1.08, mGold); trim2.position.y = .45; Wg.add(trim2);
      const ch = box(WL - .3, .12, .85, mBlk); ch.position.y = .38; Wg.add(ch); [-(WL / 2 - .55), WL / 2 - .55].forEach(x => { wheel(x, .42, .22).forEach(m => Wg.add(m)); wheel(x, -.42, .22).forEach(m => Wg.add(m)); });
      const cp = box(.4, .08, .08, mBlk); cp.position.set(WL / 2 - .05, .42, 0); Wg.add(cp); Wg.position.x = -i * WL; TRN.add(Wg); WAG.push(Wg);
    }
    /* scenery: pines and lit cottages scroll past */
    for (let i = 0; i < 46; i++) {
      const far = i % 3 !== 0, z = far ? -3.5 - hash(i + .4) * 7 : 2.6 + hash(i + .6) * 1.5; const isH = far && hash(i + .9) < .28; let o;
      if (isH) { o = new THREE.Group(); const b = box(1.4, 1, 1.1, mHouse); b.position.y = .5; o.add(b); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.05, .7, 4), mRoof); rf.rotation.y = Math.PI / 4; rf.position.y = 1.35; rf.scale.set(1, 1, .85); o.add(rf); const w1 = box(.28, .3, .02, mWin); w1.position.set(-.3, .55, .56); const w2 = w1.clone(); w2.position.x = .3; o.add(w1, w2); }
      else { o = new THREE.Group(); const h = 1.2 + hash(i + .8) * 1.6; for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (.36 - k * .08), h * .5, 9), mPine); c.position.y = h * (.28 + k * .24); o.add(c); const sn = new THREE.Mesh(new THREE.ConeGeometry(h * (.36 - k * .08) * .55, h * .14, 9), mSnow); sn.position.y = h * (.42 + k * .24); o.add(sn); } }
      o.position.set(0, 0, z); o.scale.setScalar(far ? 1 : .8); TRN.add(o); SCN.push({ o, b: i * 2.6 + hash(i) * 1.4 });
    }
  }
  function update(tr) {
    trnMats.forEach(m => { if (m.userData.keep) return; m.opacity = 1; });
    TRN.position.set(0, 0, 0); const sx = trainX(tr), span = 46 * 2.6;
    SCN.forEach(c => { c.o.position.x = ((c.b - sx) % span + span) % span - span * .62; }); SLP.forEach(c => { c.m.position.x = ((c.b - sx) % 63 + 63) % 63 - 45; });
    WHEELS.forEach(w => { w.sp.rotation.z = -trainX(tr) / w.r; });
    const E = TRN.userData.engine; if (E) PUFFS.forEach((pf, i) => { const ph = ((tr * 1.6 + i / 8) % 1); pf.position.set(.85 - ph * 3.2, 2.2 + ph * 1.6, (hash(i) - .5) * ph); pf.scale.setScalar(.35 + ph * 1.6); pf.material.opacity = (1 - ph) * .55 * trainV(tr) / TV; });
    WAG.forEach((w, i) => { w.position.y = Math.abs(Math.sin(tr * 9 + i * 1.3)) * .015; });
  }
  function place(p, idx, k, u, tr, t, c) {
    const Wg = WAG[idx], sc = Math.min(1.95 / p.w, 1.75 / p.h); F.PU[idx] = c.n > 1 ? .06 + .8 * idx / (c.n - 1) : .5;
    return { wp: V3(Wg ? Wg.position.x : 0, .84 + p.h * sc + (Wg ? Wg.position.y : 0), 0).add(TRN.position), wy: Math.sin(tr * .7 + idx) * .05, sc, sw: Math.sin(tr * 2.2 + idx) * .012 };
  }
  const camX = c => lerp(-Math.min(c.n - 1, c.sU) * WL, -(c.n - 1) * WL / 2 + WL * .4, c.pull);
  const camera = (tr, c) => { const x = camX(c); return [V3(x + 1.3 + Math.sin(tr * .4) * .25, lerp(2.05, 2.9, c.pull), lerp(8.6, 9.5 + c.n * 1.45, c.pull)), V3(x, lerp(1.45, 1.1, c.pull), 0)]; };
  function story(tr, c) {
    const n = c.n, N = F.notes; STN.visible = false;
    if (tr < 4.2) { N.paintTicket(tr); const sl = io(prog(tr, 3.2, .9)); const cp = F.cam.position.clone(), fw = new THREE.Vector3(0, 0, -1).applyQuaternion(F.cam.quaternion); N.showNote(N.NA, cp.clone().add(fw.multiplyScalar(3.4)).add(V3(-sl * 4.5, -.05, 0)), 1.08, .54); }
    const iC = { p: V3(1.4, 2.05, 8.6), l: V3(0, 1.45, 0) }; const des = -(n - 1) * WL / 2 + WL * .4; let oC = null;
    if (tr > 15) { STN.visible = true; STN.position.x = des + (trainX(30) - trainX(tr)); }
    if (tr > c.OUT) {
      oC = { p: V3(des + .3, 3.2, 16.5), l: V3(des, 2.5, 0) }; N.paintSign(); N.showNote(N.NA, V3(STN.position.x, 4.3, 2.62), 2.3, 1.15, F.qFace());
      if (tr > 21.6) { N.paintBoard(tr, 22.2); N.showNote(N.BRD, V3(STN.position.x, 2.45, 2.66), 4.5, 2.28, F.qFace()); }
    }
    return { iC, oC };
  }
  function sfx(a) {
    const t0 = a.t0; a.click(t0 + 2.05); a.noise(t0 + 2.05, .08, 'lowpass', 800, 200, .4, 1);
    [3.2, 21.0].forEach(tt => { a.tone(t0 + tt, 587, 587, 1.3, .12, 'triangle'); a.tone(t0 + tt, 740, 740, 1.3, .1, 'triangle'); a.tone(t0 + tt, 880, 880, 1.3, .08, 'triangle'); });
    for (let tt = 3.4; tt < 22.4; tt += .22) { const v = trainV(tt) / TV; if (v > .05) a.noise(t0 + tt, .12, 'bandpass', 300, 180, .18 * v, 2); }
    a.noise(t0 + 21.8, 1.2, 'highpass', 2500, 1200, .15, 1);
  }
  return { roots: [TRN, STN], build, update, place, hang: 0, camera, story, sfx };
}
