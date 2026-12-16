// dinner (Family Pack): a Christmas dinner table with a place card for every family member; the camera
// glides along the table, the glasses meet in a toast, and it ends on the receiver's seat.
// state.fam = { name: 'Shangrei', members: ['Mom', 'Dad', …] } (max 10, the receiver is added if missing).
import { cl, lerp, prog, io, sOut, hash } from '../timeline.js';
import { PIN, COR, UI } from '../fonts.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3, envTex = P.envTex;
  const DIN = new THREE.Group(); F.scene.add(DIN); let DSEAT = [], DGL = [], DCAND = [], DREC = 0, DMEM = []; const DSP = 2.4;
  const dWood = new THREE.MeshStandardMaterial({ color: 0x3a2014, roughness: .5, metalness: .1, envMap: envTex, envMapIntensity: .4 }), dCloth = new THREE.MeshStandardMaterial({ color: 0x7c1418, roughness: .85 }), dRun = new THREE.MeshStandardMaterial({ color: 0xd9b25a, roughness: .5, metalness: .6, envMap: envTex }), dPlate = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: .25, metalness: .05, envMap: envTex, envMapIntensity: .8 }), dGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: .32, envMap: envTex, envMapIntensity: 2, clearcoat: 1 }), dWax = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: .6 }), dWall = new THREE.MeshStandardMaterial({ color: 0x3a0e10, roughness: .95 });
  const mPine = new THREE.MeshStandardMaterial({ color: 0x1b4428, roughness: .85, metalness: 0, transparent: true, envMap: envTex, envMapIntensity: .8 });
  function placeCard(name, rec) {
    const k = document.createElement('canvas'); k.width = 360; k.height = 180; const x = k.getContext('2d'); x.fillStyle = rec ? '#fff6dc' : '#f7f1e2'; x.fillRect(0, 0, 360, 180); x.strokeStyle = rec ? '#d9a441' : '#9e1f1a'; x.lineWidth = rec ? 8 : 4; x.strokeRect(10, 10, 340, 160);
    x.fillStyle = rec ? '#8a5a10' : '#5a1414'; x.textAlign = 'center'; x.textBaseline = 'middle'; const lat = /^[\x00-\x7F]*$/.test(name); let fs = lat ? 86 : 60; const f = z => lat ? `${z}px ${PIN}, cursive` : `600 ${z}px ${F.NF.fam}`; x.font = f(fs); while (x.measureText(name).width > 310 && fs > 24) { fs -= 4; x.font = f(fs); }
    x.fillText(name, 180, 96); return P.TX(k);
  }
  /** Members list with the receiver in it (added first if missing), max 10. */
  function family() {
    const to = F.txt().to; const fam = F.state.fam || {}; let mem = (fam.members || []).map(x => String(x).trim()).filter(Boolean).slice(0, 10);
    let r = mem.findIndex(x => x.toLowerCase() === to.toLowerCase()); if (r < 0) { mem = [to, ...mem].slice(0, 10); r = 0; }
    return { members: mem, rec: r, name: (fam.name || '').trim() || 'Family' };
  }
  function build() {
    const { members, rec, name } = family(); while (DIN.children.length) DIN.remove(DIN.children[0]); DSEAT = []; DGL = []; DCAND = []; DMEM = members; DREC = rec; const M = members.length, L = (M - 1) * DSP;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(L + 140, 24), dWall); wall.position.set(L / 2, 3, -4.2); DIN.add(wall);
    const top = new THREE.Mesh(new THREE.BoxGeometry(L + 3.2, .14, 3.4), dCloth); top.position.set(L / 2, -.07, 0); DIN.add(top); const run = new THREE.Mesh(new THREE.BoxGeometry(L + 3.2, .01, .5), dRun); run.position.set(L / 2, .006, .55); DIN.add(run);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(L + 3.2, 1.6, .05), dCloth); skirt.position.set(L / 2, -.85, 1.72); DIN.add(skirt);
    P.ptsObj(Math.floor((L + 30) / .35), i => { const x = -15 + i * .35, u = ((x + 15) % 4) / 4; return { p: [x, 4.6 - .6 * Math.pow(Math.sin(Math.PI * u), 2), -4.1], c: hash(i) < .6 ? [1, .78, .4] : hash(i) < .8 ? [1, .35, .25] : [.5, 1, .6], h: hash(i + 3) }; }, 900, true, DIN, 26);
    for (let j = 0; j < M; j++) {
      const x = j * DSP, g = new THREE.Group(); g.position.x = x;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, .16), dWood); ch.position.set(0, 1.0, -2.15); g.add(ch);
      const pl = new THREE.Mesh(new THREE.CylinderGeometry(.55, .48, .04, 40), dPlate); pl.position.set(0, .03, -.55); g.add(pl); const pl2 = new THREE.Mesh(new THREE.TorusGeometry(.5, .015, 6, 40), dRun); pl2.rotation.x = Math.PI / 2; pl2.position.set(0, .05, -.55); g.add(pl2);
      const gl = new THREE.Group(); const cup = new THREE.Mesh(new THREE.CylinderGeometry(.13, .07, .32, 20, 1, true), dGlass); cup.position.y = .48; const stem = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .3, 8), dGlass); stem.position.y = .17; const ft = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .015, 16), dGlass); ft.position.y = .01;
      const wine = new THREE.Mesh(new THREE.CylinderGeometry(.115, .09, .14, 20), new THREE.MeshStandardMaterial({ color: 0x7a0e18, roughness: .2, transparent: true, opacity: .85 })); wine.position.y = .43; gl.add(cup, stem, ft, wine); gl.position.set(.72, 0, -.15); g.add(gl); DGL.push({ gl, x });
      const pc = new THREE.Group(); const tex = placeCard(members[j], j === rec); const a = new THREE.Mesh(new THREE.PlaneGeometry(.78, .39), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 })); a.rotation.x = -.32; a.position.set(0, .19, .06); pc.add(a); pc.position.set(0, 0, .05); g.add(pc);
      DIN.add(g); DSEAT.push({ g, pc, x });
    }
    for (let j = 0; j <= M; j++) {
      const x = (j - .5) * DSP, c = new THREE.Group(); const st = new THREE.Mesh(new THREE.CylinderGeometry(.17, .21, .08, 20), dRun); st.position.y = .04; const cd = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .6, 14), dWax); cd.position.y = .38;
      const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); fl.position.y = .78; fl.scale.set(.55, .8, 1);
      c.add(st, cd, fl); for (let k2 = 0; k2 < 3; k2++) { const cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .3, 8), mPine); cone.position.set(Math.cos(k2 * 2.1) * .32, .1, Math.sin(k2 * 2.1) * .2); c.add(cone); } c.position.set(x, 0, .6); DIN.add(c); DCAND.push({ c, fl });
    }
    DIN.userData = { L, M, fam: name };
  }
  function update(tr, t, c) {
    if (!DIN.userData.M) return; const n = c.n, sxD = n > 1 ? lerp(0, (n - 1) * DSP, cl((c.orb - .06) / .8)) : 0;
    DIN.position.set(-lerp(sxD, (DIN.userData.M - 1) * DSP / 2, io(prog(tr, 18.8, 1.6))), 0, 0);
  }
  function place(p, idx, k, u, tr, t, c) {
    const seat = DSEAT[idx]; F.PU[idx] = c.n > 1 ? .06 + .8 * idx / (c.n - 1) : .5; const sc = Math.min(1.5 / p.w, 1.35 / p.h); if (!seat) return null;
    return { wp: V3(seat.x, .04 + p.h * sc, -1.25).add(DIN.position), wy: 0, sc, sw: 0 };
  }
  const camera = tr => [V3(Math.sin(tr * .4) * .3 + .6, 2.1, 6.6), V3(0, .75, -.8)];
  function story(tr, c) {
    if (!DIN.userData.M) return {}; const M = DIN.userData.M, L = (M - 1) * DSP;
    DCAND.forEach((cd, j) => { const on = prog(tr, .8 + j * .32, .25); cd.fl.material.opacity = on * (.8 + .2 * Math.sin(tr * 11 + j * 3) * Math.sin(tr * 7.3 + j)); cd.fl.scale.set(.55 * on, .8 * on, 1); }); F.AMBK = .18 + .82 * io(prog(tr, 1.0, (M + 1) * .32 + .6));
    const iC = { p: V3(-4.6 + DIN.position.x, 2.4, .9), l: V3(L * .6 + DIN.position.x, .4, -.3) }; let oC = null;
    if (tr > c.OUT) {
      const ch = io(prog(tr, 20.0, .9)), dn = io(prog(tr, 22.2, .8)), cx2 = L / 2;
      DGL.forEach(d => { const toC = (cx2 - d.x) / Math.max(1, L / 2); d.gl.position.y = .9 * ch * (1 - dn); d.gl.position.x = .72 + toC * .25 * ch * (1 - dn); d.gl.rotation.z = -toC * .35 * ch * (1 - dn); });
      F.notes.paintBanner(DIN.userData.fam); const bp = sOut(prog(tr, 19.3, 1.0)); F.notes.showNote(F.notes.NA, V3(L * .62 + DIN.position.x, 3.1 + (1 - bp) * 3, -2.2), 3.4, 1.7);
      const rs = DSEAT[DREC], rx = rs ? rs.x + DIN.position.x : 0, push = io(prog(tr, 22.6, 1.6)), back = io(prog(tr, 27.0, 1.4));
      const dx = DIN.position.x, wP = V3(-4.2 + dx, 2.7, 2.2), wL = V3(L * .55 + dx, .6, -.7); oC = { p: wP.clone().lerp(V3(rx + .2, 1.85, 4.9), push * (1 - back)), l: wL.clone().lerp(V3(rx, .75, -.5), push * (1 - back)) };
      if (rs) { rs.pc.children[0].material.emissive = new THREE.Color(.5, .35, .05); rs.pc.children[0].material.emissiveIntensity = push * (1 - back); }
      if (tr > 23.0) { F.notes.paintNote('card', tr, 23.6); F.notes.showNote(F.notes.NB, V3(rx - .05, .55, .5), .82, 1.02, F.qFace(-.3, 0, 0)); }
    }
    return { iC, oC };
  }
  /** "This Christmas, the … family sent love to …" over the keepsake. */
  function overlay(o, tr) {
    if (!DMEM.length) return; const a = prog(tr, 27.3, .8); if (a <= 0) return; const W = 720, H = 1280;
    o.save(); o.globalAlpha = a; const y = H * .78; const g = o.createLinearGradient(0, y - 120, 0, y + 130); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, y - 120, W, 250);
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillStyle = '#ffe3a3'; o.font = `italic 600 34px ${COR}`; o.fillText(`This Christmas, the ${DIN.userData.fam} family sent love to`, W / 2, y - 40);
    o.font = `700 30px ${UI}`; o.fillStyle = '#fff3dc'; const nm = DMEM.join('  ·  '); let fs = 30; while (o.measureText(nm).width > W - 60 && fs > 16) { fs -= 2; o.font = `700 ${fs}px ${UI}`; } o.fillText(nm, W / 2, y + 12);
    o.font = `600 22px ${UI}`; o.fillStyle = '#ffe3a3'; o.fillText(`${DMEM.length} cards · Family Pack ❤`, W / 2, y + 58); o.restore();
  }
  function sfx(a) { const t0 = a.t0, M2 = Math.min(10, ((F.state.fam && F.state.fam.members || []).filter(x => String(x).trim()).length || 6) + 1); for (let j = 0; j <= M2; j++) a.noise(t0 + .8 + j * .32, .18, 'bandpass', 2200, 800, .18, 1.5); [0, .05, .11, .18].forEach((d, i) => a.tone(t0 + 21.0 + d, 2093 * (1 + i * .13), 2093 * (1 + i * .13), 1.2, .05)); a.noise(t0 + 20.9, .06, 'highpass', 4000, 7000, .25); }
  return { focusUp: .2, focusW: .52, roots: [DIN], build, update, place, hang: 0, camera, story, overlay, sfx };
}
