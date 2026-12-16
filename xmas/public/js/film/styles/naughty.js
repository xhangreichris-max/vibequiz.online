// naughty (hidden, no chip): "Santa's Naughty List": case files, a rubber stamp and a verdict.
import { cl, lerp, prog, io, hash } from '../timeline.js';
import { COR, UI } from '../fonts.js';

export const FUNNY = 'Caught eating the last piece of cake 🍰\nProfessional nap champion of 2026\nSaid "just 5 more minutes" 400 times\nDanced like nobody was watching (everybody was)\nStill owes me ₹200 😤\nForgot my birthday. Again. 🙄';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3;
  const NL = new THREE.Group(); F.scene.add(NL); const nlMats = []; let NLF = [], NLST = null, NLV = null, NLFOLD = null, nShake = 0; const FW2 = 2.7, FH2 = 3.5;
  const nm = m => { nlMats.push(m); return m; };
  function stampTex(txt, col, w = 512, h = 200) {
    const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.strokeStyle = col; x.fillStyle = col; x.lineWidth = 12; x.strokeRect(10, 10, w - 20, h - 20); x.lineWidth = 4; x.strokeRect(24, 24, w - 48, h - 48);
    let fs = 110; x.font = `900 ${fs}px ${UI}`; while (x.measureText(txt).width > w - 70 && fs > 30) { fs -= 4; x.font = `900 ${fs}px ${UI}`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, w / 2, h / 2 + 4);
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(0,0,0,${hash(i) * .8})`; x.fillRect(hash(i + 1) * w, hash(i + 2) * h, 2 + hash(i + 3) * 4, 2 + hash(i + 4) * 3); }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function caseTex(i, to) {
    const k = document.createElement('canvas'); k.width = 540; k.height = 700; const x = k.getContext('2d'); x.fillStyle = '#f3ead2'; x.fillRect(0, 0, 540, 700); for (let j = 0; j < 2500; j++) { x.fillStyle = `rgba(120,90,40,${hash(j + i) * .06})`; x.fillRect(hash(j + 1 + i) * 540, hash(j + 2) * 700, 3, 3); }
    x.fillStyle = '#8a1a1c'; x.fillRect(0, 0, 540, 64); x.fillStyle = '#fff3d6'; x.font = `800 28px ${UI}`; x.textAlign = 'center'; x.fillText("🎅 SANTA'S NAUGHTY LIST", 270, 43);
    x.fillStyle = '#2a1a10'; x.textAlign = 'left'; x.font = '700 22px "Courier New", monospace'; x.fillText(`CASE FILE #00${i + 1}`, 34, 104); x.fillText(`SUSPECT: ${to.toUpperCase()}`, 34, 136); x.fillText('EVIDENCE:', 34, 174);
    x.font = '600 18px "Courier New", monospace'; x.fillStyle = '#5a4630'; x.fillText('Reviewed by: S. Claus, North Pole', 34, 662); x.strokeStyle = '#2a3a8a'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(380, 640); for (let j = 0; j < 12; j++) x.lineTo(390 + j * 10, 640 + Math.sin(j * 1.7) * 10); x.stroke();
    x.strokeStyle = 'rgba(60,40,20,.25)'; x.lineWidth = 1; for (let y = 190; y < 620; y += 32) { x.beginPath(); x.moveTo(34, y); x.lineTo(506, y); x.stroke(); } return P.TX(k);
  }
  function verdictTex(to) {
    const k = document.createElement('canvas'); k.width = 540; k.height = 700; const x = k.getContext('2d'); x.fillStyle = '#f6efdb'; x.fillRect(0, 0, 540, 700); x.fillStyle = '#1f5a36'; x.fillRect(0, 0, 540, 64); x.fillStyle = '#fff3d6'; x.font = `800 28px ${UI}`; x.textAlign = 'center'; x.fillText('OFFICIAL VERDICT', 270, 43);
    x.fillStyle = '#2a1a10'; x.font = '700 26px "Courier New", monospace'; x.fillText(to.toUpperCase(), 270, 140); x.font = '600 22px "Courier New", monospace'; ['After careful review of', 'all the evidence,', 'Santa has decided you are…'].forEach((l, j) => x.fillText(l, 270, 220 + j * 36));
    x.font = `italic 600 30px ${COR}, Georgia`; x.fillText('Still on the NICE list…', 270, 470); x.fillText('barely 😏', 270, 512); x.font = '600 18px "Courier New", monospace'; x.fillStyle = '#5a4630'; x.fillText('— S. Claus', 380, 640); return P.TX(k);
  }
  const clipM = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 1, roughness: .25, envMap: P.envTex, transparent: true });
  function build(n) {
    const to = F.txt().to; while (NL.children.length) NL.remove(NL.children[0]); NLF = []; nlMats.length = 0; nlMats.push(clipM);
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), nm(new THREE.MeshStandardMaterial({ map: P.woodTex, roughness: .55, transparent: true }))); desk.rotation.x = -Math.PI / 2; NL.add(desk);
    const blot = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), nm(new THREE.MeshStandardMaterial({ color: 0x3b1012, roughness: .9, transparent: true }))); blot.rotation.x = -Math.PI / 2; blot.position.y = .005; NL.add(blot);
    NLFOLD = new THREE.Group(); NLFOLD.position.set(-FW2 / 2 - .05, .02, 0); const fc = document.createElement('canvas'); fc.width = 540; fc.height = 700;
    { const x = fc.getContext('2d'); x.fillStyle = '#8a1a1c'; x.fillRect(0, 0, 540, 700); x.strokeStyle = '#e3bb5c'; x.lineWidth = 6; x.strokeRect(28, 28, 484, 644); x.fillStyle = '#f0cf78'; x.textAlign = 'center'; x.font = `900 64px ${UI}`; x.fillText('NAUGHTY', 270, 300); x.fillText('LIST', 270, 375); x.font = `700 26px ${UI}`; x.fillText('TOP SECRET · 2026', 270, 450); x.font = '90px serif'; x.fillText('🎅', 270, 180); }
    const red = () => nm(new THREE.MeshStandardMaterial({ color: 0x7a1416, transparent: true }));
    const fcv = new THREE.Mesh(new THREE.BoxGeometry(FW2 + .2, .04, FH2 + .25), [red(), red(), nm(new THREE.MeshStandardMaterial({ map: P.TX(fc), roughness: .55, transparent: true })), nm(new THREE.MeshStandardMaterial({ color: 0xd9c39a, transparent: true })), red(), red()]); fcv.position.x = (FW2 + .2) / 2; NLFOLD.add(fcv); NL.add(NLFOLD);
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(); const pap = new THREE.Mesh(new THREE.PlaneGeometry(FW2, FH2), nm(new THREE.MeshStandardMaterial({ map: caseTex(i, to), roughness: .9, transparent: true }))); pap.rotation.x = -Math.PI / 2; g.add(pap);
      const st = new THREE.Mesh(new THREE.PlaneGeometry(1.9, .75), nm(new THREE.MeshBasicMaterial({ map: stampTex('GUILTY', '#c4161c'), transparent: true, depthWrite: false }))); st.rotation.set(-Math.PI / 2, 0, .25 + (hash(i) - .5) * .3); st.position.set(.25, .014, 1.05); g.add(st);
      const clip = new THREE.Mesh(new THREE.BoxGeometry(.12, .03, .5), clipM); clip.position.set(-.55, .02, -.75); g.add(clip); NL.add(g); NLF.push({ g, st });
    }
    NLV = new THREE.Group(); const vp = new THREE.Mesh(new THREE.PlaneGeometry(FW2, FH2), nm(new THREE.MeshStandardMaterial({ map: verdictTex(to), roughness: .9, transparent: true }))); vp.rotation.x = -Math.PI / 2; NLV.add(vp);
    const vs = new THREE.Mesh(new THREE.PlaneGeometry(2.1, .8), nm(new THREE.MeshBasicMaterial({ map: stampTex('NICE-ISH', '#1f7a3e'), transparent: true, depthWrite: false }))); vs.rotation.set(-Math.PI / 2, 0, -.18); vs.position.set(0, .014, 1.15); NLV.add(vs); NLV.userData.st = vs; NL.add(NLV);
    NLST = new THREE.Group(); const sb = new THREE.Mesh(new THREE.BoxGeometry(1.2, .22, .55), nm(new THREE.MeshStandardMaterial({ color: 0x8a1a1c, roughness: .5, transparent: true }))); sb.position.y = .11; const sh2 = new THREE.Mesh(new THREE.CylinderGeometry(.13, .18, .9, 16), nm(new THREE.MeshStandardMaterial({ color: 0x5a3520, roughness: .45, transparent: true }))); sh2.position.y = .65;
    const kn = new THREE.Mesh(new THREE.SphereGeometry(.28, 20, 14), nm(new THREE.MeshStandardMaterial({ color: 0x5a3520, roughness: .4, transparent: true }))); kn.position.y = 1.2; NLST.add(sb, sh2, kn); NL.add(NLST);
    const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); cg.position.set(-3.2, .6, -2); cg.scale.setScalar(5); NL.add(cg); nm(cg.material);
  }
  const pu = (k, n) => n > 1 ? .06 + .8 * k / (n - 1) : .5;
  function update(tr, t, c) {
    nlMats.forEach(m => { m.opacity = 1; }); nShake = 0; const n = c.n, ORB = F.ORB;
    NL.position.set(0, 0, 0); NLFOLD.rotation.z = io(cl((ORB - (pu(0, n) - .075)) / .03)) * Math.PI * .97;
    let stx = 4, sty = 3.2, stz = 1.6;
    NLF.forEach((f, k) => {
      const sl = io(cl((ORB - (pu(k, n) - .065)) / .025)), down = cl((ORB - (pu(k, n) - .03)) / .008), up = cl((ORB - (pu(k, n) - .018)) / .012);
      f.g.position.set(lerp(6, (hash(k + 2) - .5) * .3, sl), .02 + k * .035, lerp(-1, (hash(k + 4) - .5) * .25, sl)); f.g.rotation.y = lerp(-.6, (hash(k + 6) - .5) * .16, sl); f.g.visible = sl > 0;
      const sp = up > 0 ? io(1 - up) : io(down); if (down > 0 && up < 1) { stx = .3; sty = lerp(1.6, .12, sp); stz = 1.0; }
      const imp = down >= 1 ? 1 : 0; f.st.scale.setScalar(imp ? 1 : 0.001); if (imp && up < 1) { const e = cl((ORB - (pu(k, n) - .022)) / .006); nShake = Math.max(nShake, (1 - e) * .08); }
    });
    const vsl = io(cl((ORB - .88) / .03)), vd = cl((ORB - .93) / .008), vu = cl((ORB - .945) / .012); NLV.position.set(lerp(-6, 0, vsl), .04 + n * .035, lerp(1, .05, vsl)); NLV.rotation.y = lerp(.6, -.04, vsl); NLV.visible = vsl > 0; NLV.userData.st.scale.setScalar(vd >= 1 ? 1 : .001);
    if (vd > 0 && vu < 1) { stx = 0; sty = lerp(1.6, .12, vu > 0 ? io(1 - vu) : io(vd)); stz = 1.15; }
    NLST.position.set(stx, sty + .05, stz); NLST.rotation.z = sty > 1.5 ? -.3 : 0;
  }
  function place(p, idx, k, u, tr, t, c) {
    const f = NLF[idx]; F.PU[idx] = pu(idx, c.n); const sc = Math.min(1.9 / p.w, 1.55 / p.h); if (!f || !f.g.visible) return null;
    const c0 = V3(-.05, .008, -.05).applyAxisAngle(V3(0, 1, 0), f.g.rotation.y).add(f.g.position).add(NL.position);
    p.g.visible = true; p.g.position.copy(c0); p.g.scale.setScalar(sc); p.g.rotation.set(-Math.PI / 2, 0, f.g.rotation.y); return null;
  }
  const camera = (tr, c) => [V3(Math.sin(tr * .3) * .2 + (hash(Math.floor(tr * 40)) - .5) * nShake, lerp(8.2, 10.5, c.pull), lerp(3.6, 4.2, c.pull) + (hash(Math.floor(tr * 40) + 7) - .5) * nShake), V3(0, 0, lerp(.15, .2, c.pull))];
  const story = () => ({});
  function sfx(a) {
    const t0 = a.t0, n = a.n;
    for (let k = 0; k <= n; k++) {
      const o2 = k < n ? (n > 1 ? .06 + .8 * k / (n - 1) : .5) - .022 : .938, at = t0 + a.orbToT(o2); a.noise(at, .25, 'lowpass', 400, 80, .9, 1); a.thud(at);
      if (k < n) a.noise(t0 + a.orbToT((n > 1 ? .06 + .8 * k / (n - 1) : .5) - .065), .35, 'bandpass', 2500, 900, .12, 1.5);
    }
  }
  return { roots: [NL], build, update, place, hang: .12, camera, story, sfx };
}
