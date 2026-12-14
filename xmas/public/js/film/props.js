// props.js: textures, materials and helpers shared by several styles (built once per film).

import { hash } from './timeline.js';

export function createProps(THREE, R, { lite = false } = {}) {
  const V3 = (a, b, c) => new THREE.Vector3(a, b, c);
  const TX = img => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const canvasTex = (w, h, draw) => { const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d'), k); return new THREE.CanvasTexture(k); };

  const shadowTex = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const starTex = canvasTex(256, 256, x => {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(.12, 'rgba(255,230,160,.9)'); g.addColorStop(.4, 'rgba(255,190,90,.25)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.fillStyle = 'rgba(255,250,225,.95)'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 22 : 60, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill();
  });
  const candleTex = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,230,170,1)'); g.addColorStop(.2, 'rgba(255,170,80,.5)'); g.addColorStop(1, 'rgba(255,140,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const nebTex = c => canvasTex(256, 256, x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });
  const lanTex = canvasTex(64, 84, x => {
    const g = x.createLinearGradient(0, 0, 0, 84); g.addColorStop(0, 'rgba(255,150,60,.85)'); g.addColorStop(.7, 'rgba(255,190,100,.95)'); g.addColorStop(1, 'rgba(255,235,170,1)'); x.fillStyle = g;
    x.beginPath(); x.moveTo(8, 4); x.lineTo(56, 4); x.lineTo(50, 76); x.lineTo(14, 76); x.closePath(); x.fill();
    const gg = x.createRadialGradient(32, 70, 0, 32, 70, 14); gg.addColorStop(0, 'rgba(255,255,230,1)'); gg.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = gg; x.fillRect(16, 56, 32, 28);
  });
  const woodTex = (() => {
    const k = document.createElement('canvas'); k.width = k.height = 1024; const x = k.getContext('2d'); x.fillStyle = '#3a2416'; x.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 900; i++) { const y = hash(i) * 1024, a = hash(i + 1) * .18, w = 1 + hash(i + 2) * 3; x.strokeStyle = hash(i + 3) > .5 ? `rgba(20,10,4,${a})` : `rgba(120,78,44,${a * .8})`; x.lineWidth = w; x.beginPath(); x.moveTo(0, y); for (let xx = 0; xx <= 1024; xx += 32) x.lineTo(xx, y + Math.sin(xx / 140 + i) * 6 + Math.sin(xx / 37 + i * 2) * 2); x.stroke(); }
    for (let i = 0; i < 7; i++) { const y = i * 146 + 20; x.fillStyle = 'rgba(10,5,2,.55)'; x.fillRect(0, y, 1024, 3); }
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 4); return t;
  })();
  const envTex = !R ? null : (() => {
    const k = document.createElement('canvas'); k.width = 512; k.height = 256; const x = k.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#2a1a10'); g.addColorStop(.5, '#120a08'); g.addColorStop(1, '#060404'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    [[120, 70, 60, 'rgba(255,220,170,1)'], [380, 60, 40, 'rgba(255,240,220,1)'], [260, 40, 90, 'rgba(255,200,140,.7)'], [60, 150, 30, 'rgba(255,170,90,.8)'], [450, 160, 35, 'rgba(200,220,255,.6)']].forEach(([cx, cy, r, c]) => { const gg = x.createRadialGradient(cx, cy, 0, cx, cy, r); gg.addColorStop(0, c); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(cx - r, cy - r, r * 2, r * 2); });
    const t = new THREE.CanvasTexture(k); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(R); const e = pm.fromEquirectangular(t).texture; pm.dispose(); return e;
  })();

  /** Glowing point clouds (tree needles, fairy lights, stars). h = grow height 0..1 (uGrow reveals them bottom-up). */
  function ptsObj(n, fn, size, add, parent, maxPx = 0) {
    if (lite) n = Math.max(1, Math.round(n * .6));   // low-memory mode: 40 % fewer points (the first n of the same set)
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), hy = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = fn(i); pos.set(v.p, i * 3); col.set(v.c, i * 3); hy[i] = v.h; ph[i] = hash(i * 1.37 + size) * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('hy', new THREE.BufferAttribute(hy, 1)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uT: { value: 0 }, uGrow: { value: 0 }, uA: { value: 1 } },
      vertexShader: `attribute vec3 color;attribute float hy;attribute float ph;uniform float uT;uniform float uGrow;varying vec3 vC;varying float vA;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(${size.toFixed(1)}/-mv.z,1.,${maxPx ? maxPx.toFixed(1) : add ? '16.' : '9.'});
   float tw=${add ? '0.55+0.45*sin(uT*2.3+ph*7.)' : '1.0'};vA=tw*smoothstep(uGrow,uGrow-.06,hy);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float uA;varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=${add ? 'pow(smoothstep(.5,0.,d),1.6)' : 'smoothstep(.5,.3,d)'};gl_FragColor=vec4(vC,a*vA*uA);}`,
    });
    parent.add(new THREE.Points(g, m)); return m;
  }

  /** The polaroid "developing" shader: milky grey → black and white → colour. */
  const devMat = t => new THREE.ShaderMaterial({
    transparent: true, uniforms: { map: { value: t }, uDev: { value: 0 }, uOp: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float uDev;uniform float uOp;varying vec2 vUv;void main(){vec3 c=texture2D(map,vUv).rgb;float l=dot(c,vec3(.3,.59,.11));vec3 milk=vec3(.62,.66,.72)+l*.12;
  float d=smoothstep(0.,1.,uDev);vec3 mid=mix(milk,vec3(l)*vec3(.9,.95,1.1),smoothstep(.0,.5,d));vec3 col=mix(mid,c,smoothstep(.35,1.,d));gl_FragColor=vec4(col,uOp);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`,
  });

  const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b25a, metalness: .9, roughness: .28, transparent: true });   // carousel gold (also the photo poles)
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xa3161d, roughness: .5, transparent: true });

  /** The heart curve (constellation of us; polaroid ending). */
  const HA = a => { const x = 16 * Math.pow(Math.sin(a), 3), y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return V3(x * .2, y * .27 + .6, Math.sin(a * 3) * .6); };

  /** Paper lantern size (the lantern style; every photo print carries one). */
  const LRB = .95, LRT = 1.18, LH = 2.7;

  return { V3, TX, shadowTex, starTex, candleTex, nebTex, lanTex, woodTex, envTex, ptsObj, devMat, goldM, ribbonMat, HA, LRB, LRT, LH };
}
