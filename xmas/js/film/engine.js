// engine.js: "The Card That Comes Alive", the 30-second 3D Christmas film.
// createFilm({ canvas, state }) → film. film.frame(tr) renders time tr (0..30 s) and is a pure function of tr
// (same tr → same picture), which the MP4 export relies on. Layers, back to front:
//   sky canvas (fireworks) → WebGL scene → 2D overlays (transitions, captions, kit, keepsake, cover).
// Three.js is loaded here (dynamic import), after the page has painted the cover.
//
// state = { to, from, msg, captions: [one line per photo], style, theme, fam: { name, members[] }, photos: [drawable] }
// Port of the approved reference (xmas/_ref/film-reference/index.html), split into modules.

import { W, H, DUR, NAME_MAX, ST, cl, lerp, prog, io, sOut, hash, orbAt, TKs, focusAt } from './timeline.js';
import { createProps } from './props.js';
import { createNotes } from './notes.js';
import { enterEnding } from './endings.js';
import { createSky } from './fireworks.js';
import { createMG } from './mg/kits.js';
import { createCaptions } from './captions.js';
import { fontFor, loadFilmFonts, LATIN, CIN, UI } from './fonts.js';
import { enhance, placeholder } from './photos.js';
import { THEME_IDS, themesJson, loadArt } from './assets.js';

export { STYLES, FAMILY_STYLE, STYLE_IDS } from './styles.js';
const LOAD = {
  garland: () => import('./styles/garland.js'), tree: () => import('./styles/tree.js'), polaroid: () => import('./styles/polaroid.js'), carousel: () => import('./styles/carousel.js'),
  stars: () => import('./styles/stars.js'), advent: () => import('./styles/advent.js'), globe: () => import('./styles/globe.js'), train: () => import('./styles/train.js'),
  lanterns: () => import('./styles/lanterns.js'), book: () => import('./styles/book.js'), dinner: () => import('./styles/dinner.js'), naughty: () => import('./styles/naughty.js'),
};
export { THEME_IDS };
let THREEp = null;
const loadThree = () => THREEp || (THREEp = import('../../vendor/three.module.min.js'));

/**
 * scale: { x, y } output size relative to 720×1280 (the MP4 export: 480p / 720p / 1080p); the 2D layers are drawn at the
 * output size (sharp text), the 3D layer is rendered at 720×1280 and scaled. lite: fewer particles (low-memory devices).
 * promo: the "Make yours free · vibequiz.online/xmas" pill on the final card: ONLY the Free video export sets it
 * (export.js, tier free); Pro videos, the receiver and the maker's preview never show it.
 */
export async function createFilm({ canvas, state, scale = { x: 1, y: 1 }, lite = false, promo = false }) {
  canvas.width = Math.round(W * scale.x); canvas.height = Math.round(H * scale.y); const o = canvas.getContext('2d');
  const base = () => o.setTransform(scale.x, 0, 0, scale.y, 0, 0);
  const THREE = await loadThree();
  const glc = document.createElement('canvas'); glc.width = W; glc.height = H;
  let R = null;
  try { R = new THREE.WebGLRenderer({ canvas: glc, alpha: true, antialias: !lite, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W, H, false); R.setClearColor(0x000000, 0); R.outputColorSpace = THREE.SRGBColorSpace; } catch (e) { R = null; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, W / H, .1, 100);
  const F = {
    THREE, R, scene, cam, glc, o, lite, lost: false, state: { ...state }, PRINTS: [], PH: [], PU: [], MEM: [], ORB: 0, AMBK: 1, NF: LATIN, MF: LATIN, SF: LATIN,
    TJ: await themesJson(), ART: {}, theme: state.theme || 'velvet', style: state.style || 'tree', ok: !!R,
    txt() { const s = F.state; return { to: String(s.to || '').trim().slice(0, NAME_MAX), from: String(s.from || '').trim().slice(0, NAME_MAX), msg: String(s.msg || '').trim() }; },
    qFace: (rx = 0, ry = 0, rz = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    mod: () => mods[F.style],
  };
  const P = F.P = createProps(THREE, R, { lite }); const V3 = P.V3;
  F.notes = createNotes(F); F.sky = createSky({ lite });
  /* the GPU took the WebGL context back (out of graphics memory…): frames stop; the export reports it */
  glc.addEventListener('webglcontextlost', e => { e.preventDefault(); F.lost = true; });
  const mods = {};

  /* lights + snow with real depth */
  const amb = new THREE.AmbientLight(0xfff1dd, 1.25), key = new THREE.DirectionalLight(0xfff0d8, 1.7); key.position.set(-3, 4, 7); const rim = new THREE.PointLight(0xffc27a, 25, 30); rim.position.set(3, 2, 4); scene.add(amb, key, rim);
  const SN = lite ? 540 : 900, sp = new Float32Array(SN * 3), ss = new Float32Array(SN), sph = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { sp[i * 3] = (hash(i) - .5) * 16; sp[i * 3 + 1] = (hash(i + .5) - .5) * 12; sp[i * 3 + 2] = (hash(i + .7) - .5) * 14 - 1; ss[i] = .25 + hash(i + .9) * .6; sph[i] = hash(i + 1.3) * 6.28; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('sp', new THREE.BufferAttribute(ss, 1)); sg.setAttribute('ph', new THREE.BufferAttribute(sph, 1));
  const snowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: 'attribute float sp;attribute float ph;uniform float uT;varying float vA;void main(){vec3 p=position;p.y=mod(p.y-uT*sp+6.,12.)-6.;p.x+=sin(uT*.5+ph)*.35;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(90.*sp/-mv.z,1.,26.);vA=clamp(1.2-(-mv.z-4.)/22.,.15,1.);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform float uA;varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=smoothstep(.5,.1,d);gl_FragColor=vec4(1.,1.,1.,a*vA*.8*uA);}',
  });
  scene.add(new THREE.Points(sg, snowMat));

  /* particles that fly together into the name (garland, stars, lanterns endings) */
  const TPN = lite ? 1100 : 1500, tpS = new Float32Array(TPN * 3), tpT = new Float32Array(TPN * 3), tpD = new Float32Array(TPN); const tpG = new THREE.BufferGeometry();
  tpG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TPN * 3), 3)); tpG.setAttribute('aS', new THREE.BufferAttribute(tpS, 3)); tpG.setAttribute('aT', new THREE.BufferAttribute(tpT, 3)); tpG.setAttribute('aD', new THREE.BufferAttribute(tpD, 1));
  const tpMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(1, .8, .45) }, uSz: { value: 160 }, uA: { value: 1 } },
    vertexShader: `attribute vec3 aS;attribute vec3 aT;attribute float aD;uniform float uK;uniform float uT;uniform float uSz;varying float vA;void main(){float k=clamp((uK-aD*.45)/.55,0.,1.);k=k*k*(3.-2.*k);vec3 p=mix(aS,aT,k);p+=vec3(sin(uT*1.7+aD*40.),cos(uT*1.3+aD*30.),0.)*.25*(1.-k);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(uSz/-mv.z,1.,22.);vA=(aD<0.?0.:1.)*(.55+.45*sin(uT*4.+aD*50.));gl_Position=projectionMatrix*mv;}`,
    fragmentShader: 'uniform vec3 uC;uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(1.),uC,.6),pow(smoothstep(.5,0.,d),1.5)*vA*uA);}',
  });
  const TPO = new THREE.Points(tpG, tpMat); TPO.frustumCulled = false; TPO.visible = false; TPO.renderOrder = 9; scene.add(TPO); let TPKEY = '';
  /* the name in particles: one line, or two (split at the space nearest the middle) when one line would be small;
     TPEXT = its extent in TPO's own space, so tpFit() can keep it inside the frame every frame */
  let TPEXT = null; const KW = 900, KH = 400;
  function tpBuild(name, width, spread) {
    const NF = F.NF, k2 = name + '|' + width + '|' + spread + '|' + NF.fam; if (k2 === TPKEY) return; TPKEY = k2;
    const kc = document.createElement('canvas'); kc.width = KW; kc.height = KH; const x = kc.getContext('2d', { willReadFrequently: true });
    const f = NF.latin ? `800 SZpx ${CIN}, Georgia` : `700 SZpx ${NF.fam}`, fit = (ls, fs) => { x.font = f.replace('SZ', fs); while (Math.max(...ls.map(l => x.measureText(l).width)) > 820 && fs > 40) { fs -= 6; x.font = f.replace('SZ', fs); } return fs; };
    let lines = [name], fs = fit(lines, 200); const sp = [...name.matchAll(/\s/g)].map(m => m.index);
    if (fs < 120 && sp.length) { const mid = name.length / 2, at = sp.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a)); lines = [name.slice(0, at).trim(), name.slice(at + 1).trim()]; fs = fit(lines, 170); }
    const lh = fs * 1.08, up = (lines.length - 1) * lh / 2; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';   // 2 lines grow upward: the last line sits where one line would
    lines.forEach((l, i) => x.fillText(l, KW / 2, KH / 2 + (i - (lines.length - 1) / 2) * lh));
    const d = x.getImageData(0, 0, KW, KH).data, pts = [];
    for (let y = 0; y < KH; y += 5) for (let xx = 0; xx < KW; xx += 5) if (d[(y * KW + xx) * 4 + 3] > 140) pts.push([xx, y]);
    const step = Math.max(1, pts.length / TPN), E = { x0: 0, x1: 0, y0: 0, y1: 0 };
    for (let i = 0; i < TPN; i++) {
      const q = pts[Math.floor(i * step)]; const a = hash(i * 1.3) * 6.283, r = spread * (.4 + hash(i * 2.1) * .6); tpS.set([Math.cos(a) * r, Math.sin(a) * r * .6, (hash(i * 3.7) - .5) * spread * .4], i * 3);
      if (q && i * step < pts.length) { const X = (q[0] - KW / 2) / KW * width, Y = (KH / 2 + up - q[1]) / KW * width; tpT.set([X, Y, 0], i * 3); tpD[i] = hash(i * .77); E.x0 = Math.min(E.x0, X); E.x1 = Math.max(E.x1, X); E.y0 = Math.min(E.y0, Y); E.y1 = Math.max(E.y1, Y); } else { tpT.set([0, 0, 0], i * 3); tpD[i] = -1; }
    }
    TPEXT = E; tpG.attributes.aS.needsUpdate = true; tpG.attributes.aT.needsUpdate = true; tpG.attributes.aD.needsUpdate = true;
  }
  F.tp = { show(name, width, spread, pos, uK, uT, col, size) { TPO.visible = true; tpBuild(name, width, spread); TPO.position.copy(pos); TPO.quaternion.identity(); TPO.scale.setScalar(1); tpMat.uniforms.uK.value = uK; tpMat.uniforms.uT.value = uT; tpMat.uniforms.uC.value.setRGB(col[0], col[1], col[2]); tpMat.uniforms.uSz.value = size; } };
  /** After the camera is final: shrink the particle name (about its centre) so it stays inside 5 %…95 % of the frame
      width and below the top 4 % (any name length, any camera). */
  const _e = new THREE.Vector3();
  function tpFit() {
    if (!TPO.visible || !TPEXT) return; cam.updateMatrixWorld(); const px = (vx, vy) => { _e.set(vx, vy, 0).add(TPO.position).project(cam); return [(_e.x + 1) / 2 * W, (1 - _e.y) / 2 * H]; };
    const [cx, cy] = px(0, 0), [L] = px(TPEXT.x0, 0), [R] = px(TPEXT.x1, 0), [, T] = px(0, TPEXT.y1); let s = 1;
    if (L < W * .05 && cx > L) s = Math.min(s, (cx - W * .05) / (cx - L));
    if (R > W * .95 && R > cx) s = Math.min(s, (W * .95 - cx) / (R - cx));
    if (T < H * .04 && cy > T) s = Math.min(s, (cy - H * .04) / (cy - T));
    TPO.scale.setScalar(cl(s, .2, 1));
  }
  const SEED = F.SEED = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.starTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); SEED.visible = false; scene.add(SEED);
  F.mg = createMG(F); const memories = createCaptions(F);

  /* --- photo prints: gold edge, polaroid, carousel pole and paper lantern for each photo --- */
  function makePrints() {
    F.PRINTS.forEach(p => { scene.remove(p.g); scene.remove(p.rb); scene.remove(p.pol); scene.remove(p.pole); scene.remove(p.lan); p.tex.dispose(); });
    const { LRB, LRT, LH } = P;
    F.PRINTS = F.PH.map(img => {
      const asp = img.width / img.height, g = new THREE.Group(); const t = P.TX(img);
      const w = asp >= 1 ? 1 : asp, hh = asp >= 1 ? 1 / asp : 1, b = .035; const edge = new THREE.Mesh(new THREE.PlaneGeometry(w + b * 2, hh + b * 2), new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: .85, roughness: .3 }));
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(w + b * .7, hh + b * .7), new THREE.MeshStandardMaterial({ color: 0xfbf6ea, roughness: .6 })); inner.position.z = .002;
      const ph = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshStandardMaterial({ map: t, roughness: .55 })); ph.position.z = .004;
      const sh = new THREE.Mesh(new THREE.PlaneGeometry((w + b * 2) * 1.4, (hh + b * 2) * 1.3), new THREE.MeshBasicMaterial({ map: P.shadowTex, transparent: true, depthWrite: false, opacity: .6 })); sh.position.set(.06, -.08, -.03);
      g.add(sh, edge, inner, ph); g.visible = false; scene.add(g); const rb = new THREE.Mesh(new THREE.PlaneGeometry(.035, .55), P.ribbonMat); rb.visible = false; scene.add(rb);
      const pol = new THREE.Group(), pw = w + .12, ph2 = hh + .36; const card = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph2), new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: .85 })); card.position.y = -.12;
      const dm = P.devMat(t), pp = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), dm); pp.position.z = .003; const psh = new THREE.Mesh(new THREE.PlaneGeometry(pw * 1.35, ph2 * 1.3), new THREE.MeshBasicMaterial({ map: P.shadowTex, transparent: true, depthWrite: false, opacity: .7 })); psh.position.set(.08, -.22, -.01);
      pol.add(psh, card, pp); pol.visible = false; scene.add(pol); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 10), P.goldM); pole.visible = false; scene.add(pole);
      const lan = new THREE.Group(), paper = new THREE.MeshBasicMaterial({ color: 0xff9a45, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }); const body = new THREE.Mesh(new THREE.CylinderGeometry(LRT, LRB, LH, 4, 1, true), paper); body.rotation.y = Math.PI / 4; lan.add(body);
      const rimT = new THREE.Mesh(new THREE.TorusGeometry(LRT * .72, .03, 6, 4), new THREE.MeshBasicMaterial({ color: 0x6b3a1a, transparent: true })); rimT.rotation.set(Math.PI / 2, 0, Math.PI / 4); rimT.position.y = LH / 2; lan.add(rimT);
      const sc2 = Math.min(1.25 / w, 1.85 / hh), phM = new THREE.MeshBasicMaterial({ map: t, color: 0xffe9cc, transparent: true, depthWrite: false }); const lp = new THREE.Mesh(new THREE.PlaneGeometry(w * sc2, hh * sc2), phM); lp.position.set(0, .05, (LRB + LRT) / 2 * .707 + .012); lp.rotation.x = -Math.atan((LRT - LRB) * .707 / LH); lan.add(lp);
      /* the candle's glow: low in the lantern, around the flame, never over the photo (a big glow at the centre washed the photo out white on phones) */
      const lglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffc070 })); lglow.scale.set(2.2, 1.5, 1); lglow.position.y = -LH / 2 + .3; lan.add(lglow);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffe0 })); flame.scale.set(.6, .9, 1); flame.position.y = -LH / 2 + .15; lan.add(flame);
      lan.visible = false; scene.add(lan);
      return { g, rb, pol, dm, psh, pole, lan, lanM: [paper, phM, rimT.material, lglow.material, flame.material], lanS: sc2, w: w + b * 2, h: hh + b * 2, asp, img, tex: t };
    });
  }

  async function useStyle(id) {
    if (!LOAD[id]) id = 'tree';
    if (!mods[id] && F.ok) mods[id] = (await LOAD[id]()).default(F);
    F.style = id; F.fwStyle = '';
  }
  let built = '';
  /** (Re)build everything that depends on the state: fonts, captions, photos, the style's world, cover and keepsake. */
  async function prep() {
    const s = F.state, { to, from, msg } = F.txt();
    await loadFilmFonts([to, from, msg, ...(s.captions || [])]);
    F.theme = THEME_IDS.includes(s.theme) ? s.theme : 'velvet'; F.ART[F.theme] = await loadArt(F.theme);
    F.PH = (s.photos && s.photos.length ? s.photos : [placeholder()]).slice(0, 12);
    const caps = (s.captions || []).map(x => String(x || '').trim());
    F.MEM = await Promise.all(F.PH.map(async (_, i) => ({ text: caps[i] || '', f: await fontFor(caps[i] || 'a') })));
    [F.NF, F.MF, F.SF] = await Promise.all([fontFor(to), fontFor(msg), fontFor(from)]);
    await useStyle(s.style);
    F.sky.buildShowFor(F.style, to, F.NF); F.fwStyle = F.style;
    F.notes.paintCover(); F.notes.paintKeep();
    if (!F.ok) return;
    makePrints(); const m = mods[F.style]; if (m.build) m.build(F.PH.length);
    built = F.style;
  }

  /* ================= one frame = a pure function of time ================= */
  const OUT = 18.7;
  function update(t, tr) {
    const n = F.PRINTS.length, M = mods[F.style];
    Object.values(mods).forEach(m => m.roots.forEach(r => { r.visible = m === M; }));
    const orb = F.ORB = orbAt(tr, F.style, n), sU = n > 1 ? cl((orb - .06) / .8) * (n - 1) : 0, pull = io(cl((orb - .86) / .12)); const c = { n, orb, sU, pull, OUT };
    M.update(tr, t, c);
    F.PRINTS.forEach(p => { p.g.visible = false; p.rb.visible = false; p.pol.visible = false; p.pole.visible = false; p.lan.visible = false; });
    F.PRINTS.forEach((p, idx) => {
      const k = idx, u = n > 1 ? k / (n - 1) : .5; const r = M.place(p, idx, k, u, tr, t, c); if (!r) return;
      const { wp, wy, sc, sw } = r, vis = tr > 6.5; p.g.visible = vis; p.rb.visible = !!M.ribbon && vis; if (!vis) return;
      const pop = M.ribbon ? sOut(prog(tr, 6.7 + u * 1.5, .6)) : sOut(prog(tr, 6.6 + u * .8, .7));
      const ry = ((wy % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      p.g.position.copy(wp.clone().add(V3(0, -p.h * sc / 2 - M.hang, 0))); p.g.scale.setScalar(sc * pop); p.g.rotation.set(0, ry, sw);
      p.rb.position.copy(wp.clone().add(V3(0, -.12, 0))); p.rb.rotation.set(0, ry, sw * .5); p.rb.scale.y = pop;
    });
    const [cpos, ctar] = focus(tr, n, ...M.camera(tr, c)); cam.position.copy(cpos); cam.lookAt(ctar); story(tr, c, ctar);
    snowMat.uniforms.uT.value = tr; snowMat.uniforms.uA.value = 1 - .45 * prog(t, 12, 2);
  }
  /* the memories close-up: while a photo is held (timeline.js focusAt) the camera moves in along its own line of sight
     until the photo fills ~70 % of the frame width (62 % of the height for tall photos), a little above the centre so the
     caption below stays clear; during the quick move it glides to the next photo */
  const TANV = Math.tan(35 / 2 * Math.PI / 180), TANH = TANV * W / H, _fc = new THREE.Vector3(), _fs = new THREE.Vector3(), _fq = new THREE.Quaternion();
  const photoMesh = p => (p.pol.visible ? p.pol.children[2] : p.lan.visible ? p.lan.children[2] : p.g.visible ? p.g.children[3] : null);
  function focusOn(p, cpos) {
    const m = p && photoMesh(p); if (!m || !m.geometry.parameters) return null; m.updateWorldMatrix(true, false);
    m.getWorldPosition(_fc); m.getWorldScale(_fs); const gp = m.geometry.parameters, pw = gp.width * Math.abs(_fs.x), ph = gp.height * Math.abs(_fs.y); if (pw < .05) return null;
    const fw = (mods[F.style] && mods[F.style].focusW) || .70, d = Math.max(pw / (fw * 2 * TANH), ph / (fw * .886 * 2 * TANV)), dir = cpos.clone().sub(_fc);
    const nrm = V3(0, 0, 1).applyQuaternion(m.getWorldQuaternion(_fq)); if (nrm.dot(dir) < 0) nrm.negate();
    dir.normalize().lerp(nrm, .35).normalize();   // a little more face-on, so the whole photo is seen
    const look = _fc.clone(); look.y -= d * TANV * ((mods[F.style] && mods[F.style].focusUp) || .1); return [_fc.clone().addScaledVector(dir, d), look];
  }
  function focus(tr, n, cpos, ctar) {
    if (!n || tr < 6.2 || tr > 19) return [cpos, ctar];
    const { k, k2, f, w } = focusAt(tr, F.style, n), M = mods[F.style]; if (w <= 0 || M.noFocus) return [cpos, ctar];
    const a = focusOn(F.PRINTS[k], cpos), b = k2 !== k ? focusOn(F.PRINTS[k2], cpos) : null, t = a && b ? [a[0].lerp(b[0], f), a[1].lerp(b[1], f)] : a || b;
    if (!t) return [cpos, ctar];
    return [cpos.clone().lerp(t[0], w), ctar.clone().lerp(t[1], w)];
  }
  /* the story director: each style's own opening and ending, blended with the middle */
  function story(tr, c, midLook) {
    F.notes.hide(); TPO.visible = false; SEED.visible = false; F.AMBK = 1;
    const { iC, oC } = mods[F.style].story(tr, c) || {};
    let Pp = cam.position.clone(), Lk = midLook.clone();
    if (iC) { const w = 1 - io(prog(tr, 5.6, 1.1)); Pp = Pp.clone().lerp(iC.p, w); Lk = Lk.clone().lerp(iC.l, w); }
    if (oC) { const w = io(prog(tr, OUT - .3, 1.3)); Pp = Pp.clone().lerp(oC.p, w); Lk = Lk.clone().lerp(oC.l, w); }
    cam.position.copy(Pp); cam.lookAt(Lk); F.mg.camPunch(tr, TKs(F.style, c.n));
  }
  function overlay2(tr) {
    const M = mods[F.style]; if (M && M.overlay) M.overlay(o, tr);
    const vg = o.createRadialGradient(W / 2, H * .5, H * .35, W / 2, H * .5, H * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); o.fillStyle = vg; o.fillRect(0, 0, W, H);
    const k2 = io(prog(tr, 27.6, .9));
    if (k2 > 0) {
      if (!enterEnding(F.style, o, W, H, F.notes.KEEPC, k2, tr)) {   // a Pro style's own entrance (endings.js), else the theme card's
        o.save(); o.globalAlpha = k2; const sc = lerp(.9, 1, k2); o.translate(W / 2, H / 2); o.scale(sc, sc); o.translate(-W / 2, -H / 2); o.shadowColor = 'rgba(0,0,0,.6)'; o.shadowBlur = 40; o.drawImage(F.notes.KEEPC, 0, 0, W, H); o.restore();
      }
      const e2 = promo ? prog(tr, 28.6, .6) : 0; if (e2 > 0) { o.save(); o.globalAlpha = e2; o.fillStyle = 'rgba(12,8,6,.82)'; o.beginPath(); o.roundRect(W / 2 - 235, H * .948, 470, 50, 25); o.fill(); o.fillStyle = '#ffe3a3'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = `800 20px ${UI}`; o.fillText('🎄 Make one for someone · vibequiz.online/xmas', W / 2, H * .948 + 25); o.restore(); }
    }
    const cv2 = 1 - io(prog(tr, .25, 1.0));
    if (cv2 > 0) { o.save(); o.globalAlpha = cv2; const sc = 1 + io(prog(tr, .25, 1.0)) * .35; o.translate(W / 2, H / 2); o.scale(sc, sc); o.translate(-W / 2, -H / 2); o.drawImage(F.notes.COVC, 0, 0, W, H); o.restore(); }
  }
  /** No WebGL: the cover dissolves into the static keepsake card (photo, name, message, signature). */
  function fallbackFrame(tr) {
    o.fillStyle = '#07060c'; o.fillRect(0, 0, W, H); o.drawImage(F.notes.KEEPC, 0, 0, W, H);
    const cv2 = 1 - io(prog(tr, .25, 1.0)); if (cv2 > 0) { o.save(); o.globalAlpha = cv2; o.drawImage(F.notes.COVC, 0, 0, W, H); o.restore(); }
  }
  function frame(tr) {
    base();
    if (!F.ok) { fallbackFrame(tr); return; }
    const P = F.prof, now = P ? () => performance.now() : null; let m0 = P && now();   // optional timing (lab/export-profile.html)
    const t = ST(tr); if (F.fwStyle !== F.style) { F.sky.buildShowFor(F.style, F.txt().to, F.NF); F.fwStyle = F.style; }
    const [L] = F.sky.draw(tr); o.drawImage(F.sky.canvas, 0, 0);
    if (P) { const m = now(); P.sky += m - m0; m0 = m; }
    update(t, tr); tpFit(); amb.intensity = (1.25 + L * .6) * F.AMBK; key.intensity = 1.7 * F.AMBK; rim.intensity = 25 * F.AMBK;
    if (P) { const m = now(); P.update += m - m0; m0 = m; }
    const TK = TKs(F.style, F.PRINTS.length); R.render(scene, cam);
    if (P) { const m = now(); P.render += m - m0; m0 = m; }
    F.mg.drawGL(tr, TK);
    if (P) { const m = now(); P.composite += m - m0; m0 = m; }
    memories(tr); F.mg.post(tr, TK); overlay2(tr); F.mg.top(tr);
    if (P) { P.overlay += now() - m0; }
  }

  /* ---------- playback: rAF, pauses when the tab is hidden, stops on the keepsake ---------- */
  let raf = 0, start = 0, pausedAt = -1, onEnd = null;
  function loop() {
    const tr = Math.min((performance.now() - start) / 1000, DUR); frame(tr);
    if (tr >= DUR) { raf = 0; const f = onEnd; onEnd = null; if (f) f(); return; }
    raf = requestAnimationFrame(loop);
  }
  function play({ from = 0, ended } = {}) { stop(); onEnd = ended || null; start = performance.now() - from * 1000; pausedAt = -1; raf = requestAnimationFrame(loop); }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  const time = () => raf ? Math.min((performance.now() - start) / 1000, DUR) : -1;
  const onVis = () => {
    if (document.hidden && raf) { pausedAt = time(); stop(); }
    else if (!document.hidden && pausedAt >= 0) { const at = pausedAt; pausedAt = -1; start = performance.now() - at * 1000; raf = requestAnimationFrame(loop); }
  };
  document.addEventListener('visibilitychange', onVis);

  await prep();
  return {
    F, frame, play, stop, time,
    get ok() { return F.ok; }, get style() { return F.style; },
    /** Change any part of the state ({style, theme, to, captions, photos…}) and rebuild. */
    async set(patch) { Object.assign(F.state, patch); await prep(); },
    cover() { base(); o.drawImage(F.notes.COVC, 0, 0, W, H); },
    keepsake: () => F.notes.KEEPC,
    /** Free the GPU now (textures, geometry, the WebGL context): before an export, and after it. */
    destroy() {
      stop(); document.removeEventListener('visibilitychange', onVis);
      scene.traverse(x => { if (x.geometry) x.geometry.dispose(); const ms = x.material ? [].concat(x.material) : []; ms.forEach(m => { Object.values(m).forEach(v => { if (v && v.isTexture) v.dispose(); }); m.dispose(); }); });
      if (R) { R.dispose(); R.forceContextLoss(); }
    },
  };
}

/** Photos for the film: drawables → enhanced canvases (never cropped). */
export const preparePhotos = imgs => imgs.filter(Boolean).map(i => { try { return enhance(i); } catch (e) { return i; } });
