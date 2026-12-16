// advent: a 3D advent calendar; each memory hides behind a numbered door, door 25 opens at the end.
import { cl, lerp, prog, io, sOut } from '../timeline.js';
import { CIN } from '../fonts.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const ADV = new THREE.Group(); F.scene.add(ADV); let ADOORS = [], PD = [], advMats = []; const DW = 1.9, DH = 2.2, DG = .26, AC3 = 3, AR = 4;
  const doorCenter = sl => { const c = sl % AC3, r = Math.floor(sl / AC3); return V3((c - 1) * (DW + DG), (1.5 - r) * (DH + DG), 0); };
  function doorTex(num, red, gold) {
    const k = document.createElement('canvas'); k.width = 256; k.height = 296; const x = k.getContext('2d'); x.fillStyle = red ? '#8a1a1c' : '#1f4a2e'; x.fillRect(0, 0, 256, 296);
    const g = x.createLinearGradient(0, 0, 256, 296); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.25)'); x.fillStyle = g; x.fillRect(0, 0, 256, 296);
    x.strokeStyle = '#d9b25a'; x.lineWidth = 6; x.strokeRect(14, 14, 228, 268); x.lineWidth = 2; x.strokeRect(26, 26, 204, 244);
    x.fillStyle = gold ? '#ffe08a' : '#e8c877'; x.font = `800 ${gold ? 118 : 104}px ${CIN}, Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 8; x.fillText(num, 128, 150);
    x.beginPath(); x.arc(214, 150, 9, 0, 7); x.fill(); return P.TX(k);
  }
  function build(n) {
    while (ADV.children.length) ADV.remove(ADV.children[0]); ADOORS = []; advMats = [];
    const back = new THREE.Mesh(new THREE.PlaneGeometry(AC3 * (DW + DG) + .9, AR * (DH + DG) + 1.2), new THREE.MeshStandardMaterial({ color: 0x3a0f10, roughness: .7, transparent: true })); back.position.z = -.35; ADV.add(back); advMats.push(back.material);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(AC3 * (DW + DG) + 1.2, AR * (DH + DG) + 1.5), new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: .85, roughness: .3, transparent: true })); frame.position.z = -.4; ADV.add(frame); advMats.push(frame.material);
    const nums = [7, 15, 3, 22, 10, 18, 1, 13, 20, 5, 9, 24], slots = [1, 3, 5, 7, 9, 11].slice(0, Math.max(1, n)); PD = slots;
    for (let sl = 0; sl < AC3 * AR; sl++) {
      const c = doorCenter(sl), isHero = sl === 10;
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshBasicMaterial({ color: 0x140806, transparent: true })); hole.position.copy(c).add(V3(0, 0, -.3)); ADV.add(hole); advMats.push(hole.material);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); glow.position.copy(c).add(V3(0, 0, -.25)); glow.scale.set(DW * 1.6, DH * 1.6, 1); ADV.add(glow);
      const piv = new THREE.Group(); piv.position.copy(c).add(V3(-DW / 2, 0, 0)); const dm = new THREE.MeshStandardMaterial({ map: doorTex(isHero ? '25' : String(nums[sl]), (sl + Math.floor(sl / AC3)) % 2 === 0, isHero), roughness: .55, transparent: true });
      const side = () => new THREE.MeshStandardMaterial({ color: 0x5a3a22, transparent: true });
      const door = new THREE.Mesh(new THREE.BoxGeometry(DW - .04, DH - .04, .07), [side(), side(), side(), side(), dm, new THREE.MeshStandardMaterial({ color: 0xe9dcc2, transparent: true })]);
      door.position.x = DW / 2; piv.add(door); ADV.add(piv); door.material.forEach(m => advMats.push(m)); ADOORS.push({ piv, glow, sl });
    }
  }
  function update(tr, t, c) {
    advMats.forEach(m => { m.opacity = 1; }); ADV.position.set(0, 0, 0);
    ADOORS.forEach(d => { const pi = PD.indexOf(d.sl), arr = pi < 0 ? 0 : cl((c.sU - pi + .42) / .32); d.piv.rotation.y = -1.85 * sOut(arr); d.glow.material.opacity = arr * (.75 + .25 * Math.sin(tr * 7 + d.sl)); });
  }
  function place(p, idx, k, u, tr, t, c) {
    const dc = doorCenter(PD[idx] ?? 0), sc = Math.min(1.55 / p.w, 1.82 / p.h); F.PU[idx] = c.n > 1 ? .06 + .8 * idx / (c.n - 1) : .5;
    return { wp: dc.clone().add(V3(0, p.h * sc / 2, -.18)).add(ADV.position), wy: 0, sc, sw: 0 };
  }
  function seg(c) { const n = c.n, i0 = Math.min(n - 1, Math.floor(c.sU)), i1 = Math.min(n - 1, i0 + 1), fr = io(c.sU - i0); return doorCenter(PD[i0] ?? 0).lerp(doorCenter(PD[i1] ?? 0), fr).lerp(V3(0, .1, 0), c.pull); }
  const camera = (tr, c) => [seg(c).add(V3(Math.sin(tr * .5) * .3 + .5, -.4, lerp(6.4, 22.5, c.pull))), seg(c).add(V3(0, -.3, 0))];
  function story(tr, c) {
    const d1 = ADOORS.find(d => d.sl === PD[0]); if (d1 && tr < 6.6) d1.piv.rotation.y = Math.sin(tr * 38) * .05 * Math.sin(prog(tr, 3.6, 2.4) * Math.PI);
    const d25 = ADOORS.find(d => d.sl === 10); const o25 = sOut(prog(tr, 19.8, 1.1)); if (d25) { d25.piv.rotation.y = -1.85 * o25; d25.glow.material.opacity = o25; }
    const iC = { p: V3(0, -.3, lerp(28, 16, io(prog(tr, 0, 6)))), l: V3(0, 0, 0) }; let oC = null;
    if (tr > c.OUT) {
      const c25 = doorCenter(10).add(ADV.position); const push = io(prog(tr, 21.0, 1.6)); oC = { p: c25.clone().add(V3(.15, -.05, lerp(8, 4.6, push))), l: c25.clone() };
      if (tr > 20.4) { F.notes.paintNote('letter', tr, 21.6); F.notes.showNote(F.notes.NB, c25.clone().add(V3(0, -.02, -.2)), 1.72, 2.15, F.qFace()); }
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0; [3.7, 4.4, 5.1].forEach(tt => { for (let i = 0; i < 5; i++) a.noise(t0 + tt + i * .05, .04, 'bandpass', 500, 400, .18, 3); }); a.tone(t0 + 19.8, 180, 120, 1.1, .1, 'sawtooth'); [0, 1, 2].forEach(i => a.tone(t0 + 20.4 + i * .15, 1046 * (1 + i * .26), 1046 * (1 + i * .26), 1.5, .06)); }
  return { roots: [ADV], build, update, place, hang: 0, camera, story, sfx };
}
