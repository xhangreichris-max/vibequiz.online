// globe: a snow globe with a gold base and the name engraved on a plaque; each memory appears inside it
// in a snowstorm.
import { cl, lerp, prog, io, sOut, hash, orbToT } from '../timeline.js';
import { PIN } from '../fonts.js';

export default function create(F) {
  const { THREE, P } = F, V3 = P.V3, envTex = P.envTex;
  const GLB = new THREE.Group(); F.scene.add(GLB); const glbMats = []; const GR = 2.15, GCY = .55;
  const goldG = new THREE.MeshStandardMaterial({ color: 0xe0b85c, metalness: 1, roughness: .22, envMap: envTex, envMapIntensity: 1.6, transparent: true }); glbMats.push(goldG);
  {
    const prof = [[0, -2.95], [2.05, -2.95], [2.2, -2.8], [2.05, -2.62], [1.75, -2.45], [1.9, -2.2], [1.75, -1.95], [1.55, -1.72], [1.62, -1.5], [1.5, -1.38], [0, -1.38]].map(([x, y]) => new THREE.Vector2(x, y));
    const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 72), goldG); GLB.add(base);
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(1.58, 1.85, .55, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x3b1c10, roughness: .35, metalness: .1, envMap: envTex, envMapIntensity: .6, transparent: true, side: THREE.DoubleSide })); wood.position.y = -2.02; GLB.add(wood); glbMats.push(wood.material);
    const ground = new THREE.Mesh(new THREE.SphereGeometry(GR * .93, 48, 16, 0, Math.PI * 2, Math.PI * .7, Math.PI * .3), new THREE.MeshStandardMaterial({ color: 0xf4f6fb, roughness: .95, transparent: true, side: THREE.DoubleSide })); ground.position.y = GCY; GLB.add(ground); glbMats.push(ground.material);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(GR * .93 * Math.sin(Math.PI * .3), 48), ground.material); cap.rotation.x = -Math.PI / 2; cap.position.y = GCY - GR * .93 * Math.cos(Math.PI * .3); GLB.userData.floor = cap.position.y; GLB.add(cap);
    [[-1.15, -.55, .9], [1.2, -.6, .8], [-.55, -.95, .65], [.7, -1.0, .7], [0, -1.25, .55], [-1.45, .25, .5], [1.45, .2, .55]].forEach(([x, z, h]) => {
      const tm = new THREE.MeshStandardMaterial({ color: 0x1d4a2c, roughness: .8, transparent: true }); glbMats.push(tm);
      for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(h * (.42 - k * .1), h * .5, 10), tm); c.position.set(x, cap.position.y + h * (.3 + k * .25), z); GLB.add(c); }
      const sn = new THREE.Mesh(new THREE.ConeGeometry(h * .14, h * .18, 10), ground.material); sn.position.set(x, cap.position.y + h * .92, z); GLB.add(sn);
    });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(GR, 64, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0, transparent: true, opacity: .14, envMap: envTex, envMapIntensity: 2.2, clearcoat: 1, clearcoatRoughness: 0, depthWrite: false, side: THREE.FrontSide })); glass.position.y = GCY; glass.renderOrder = 5; GLB.add(glass); GLB.userData.glass = glass;
    const hl = (() => { const k = document.createElement('canvas'); k.width = k.height = 256; const x = k.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineCap = 'round'; x.lineWidth = 10; x.filter = 'blur(3px)'; x.beginPath(); x.arc(128, 128, 108, Math.PI * 1.08, Math.PI * 1.42); x.stroke(); x.lineWidth = 5; x.beginPath(); x.arc(128, 128, 100, Math.PI * 1.55, Math.PI * 1.62); x.stroke(); x.lineWidth = 4; x.globalAlpha = .4; x.beginPath(); x.arc(128, 128, 110, Math.PI * .15, Math.PI * .35); x.stroke(); return new THREE.CanvasTexture(k); })();
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(GR * 2.15, GR * 2.15), new THREE.MeshBasicMaterial({ map: hl, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); shine.position.set(0, GCY, GR * .98); shine.renderOrder = 6; GLB.add(shine); glbMats.push(shine.material);
    const velvet = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: 0x4a0d12, roughness: .9, transparent: true })); velvet.rotation.x = -Math.PI / 2; velvet.position.y = -2.96; GLB.add(velvet); glbMats.push(velvet.material);
    const spot = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.candleTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xfff0d8 })); spot.position.set(0, -2.9, 0); spot.scale.set(9, 3, 1); GLB.add(spot); glbMats.push(spot.material);
    const gl2 = new THREE.PointLight(0xffd9a0, 18, 9); gl2.position.set(0, GCY + .6, 1.2); GLB.add(gl2); GLB.userData.light = gl2;
  }
  const plaqueCan = document.createElement('canvas'); plaqueCan.width = 512; plaqueCan.height = 128; const plaqueTex = P.TX(plaqueCan);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .42), new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true })); plaque.position.set(0, -2.05, 1.76); plaque.rotation.x = -.06; GLB.add(plaque); glbMats.push(plaque.material);
  let plaqueKey = '';
  function paintPlaque(name, f) {
    const key = name + '|' + f.fam; if (key === plaqueKey) return; plaqueKey = key;
    const x = plaqueCan.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#f3d58a'); g.addColorStop(.5, '#b98a33'); g.addColorStop(1, '#e9c66e'); x.fillStyle = g; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#7a5418'; x.lineWidth = 4; x.strokeRect(8, 8, 496, 112);
    x.textAlign = 'center'; x.textBaseline = 'middle'; const lat = f.latin; let fs = lat ? 78 : 56; x.font = lat ? `${fs}px ${PIN}` : `${f.wt} ${fs}px ${f.fam}`; while (x.measureText(name).width > 440 && fs > 24) { fs -= 4; x.font = lat ? `${fs}px ${PIN}` : `${f.wt} ${fs}px ${f.fam}`; }
    x.fillStyle = 'rgba(255,240,200,.7)'; x.fillText(name, 257, 67); x.fillStyle = '#4a3008'; x.fillText(name, 256, 65); plaqueTex.needsUpdate = true;
  }
  /* swirling snow inside the globe */
  const GSN = 700, ga0 = new Float32Array(GSN), gr0 = new Float32Array(GSN), gy0 = new Float32Array(GSN), gp = new Float32Array(GSN * 3);
  for (let i = 0; i < GSN; i++) { ga0[i] = hash(i + .11) * 6.283; gr0[i] = Math.sqrt(hash(i + .22)) * GR * .85; gy0[i] = hash(i + .33); }
  const gsg = new THREE.BufferGeometry(); gsg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); gsg.setAttribute('a0', new THREE.BufferAttribute(ga0, 1)); gsg.setAttribute('r0', new THREE.BufferAttribute(gr0, 1)); gsg.setAttribute('y0', new THREE.BufferAttribute(gy0, 1));
  const gsMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uW: { value: 0 }, uSt: { value: 0 }, uA: { value: 1 }, uT: { value: 0 } },
    vertexShader: `attribute float a0;attribute float r0;attribute float y0;uniform float uW;uniform float uSt;uniform float uT;varying float vA;void main(){float a=a0+uW*(1.2-r0*.25);float top=${(GR * .8).toFixed(3)},bot=${(-GR * .8).toFixed(3)};
  float yy=mix(bot+.03+y0*.08,mix(bot,top,y0),clamp(uSt,0.,1.))+sin(uT*1.3+a0*5.)*.05*uSt;float rr=r0*sqrt(max(0.,1.-pow((yy)/${GR.toFixed(2)},2.)))*.98;vec3 p=vec3(cos(a)*rr,yy+${GCY},sin(a)*rr);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(70./-mv.z,1.,9.);vA=.55+.45*clamp(uSt*2.,0.,1.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: 'uniform float uA;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.15,d)*vA*uA);}',
  });
  const gSnow = new THREE.Points(gsg, gsMat); gSnow.renderOrder = 4; GLB.add(gSnow);
  let gSt = 0, gCur = 0;

  function update(tr, t, c) {
    glbMats.forEach(m => { m.opacity = 1; }); GLB.userData.glass.material.opacity = .14; gsMat.uniforms.uA.value = 1;
    GLB.position.set(0, 0, 0); const n = c.n; gSt = 0; let gW = 0, gTilt = 0; gCur = 0;
    for (let k = 0; k < n; k++) {
      const pk = n > 1 ? .06 + .8 * k / (n - 1) : .5, tk = orbToT(Math.max(0, pk - .07), 'globe', n); const dt = tr - tk;
      if (dt > 0) { gSt += Math.exp(-dt / 1.5) * (dt < .25 ? dt / .25 : 1); gW += 4.5 * (1 - Math.exp(-dt * .9)); gTilt += Math.sin(dt * 14) * Math.exp(-dt * 3.2) * .09; }
      if (F.ORB >= pk - .05) gCur = k;
    }
    gsMat.uniforms.uSt.value = Math.min(1.2, gSt + .08); gsMat.uniforms.uW.value = gW + tr * .05; gsMat.uniforms.uT.value = tr; GLB.rotation.set(0, Math.sin(tr * .25) * .25, gTilt); GLB.userData.light.intensity = 18;
    paintPlaque(F.txt().to, F.NF);
  }
  function place(p, idx, k, u, tr, t, c) {
    const n = c.n, inMe = idx === gCur, pk = n > 1 ? .06 + .8 * idx / (n - 1) : .5; F.PU[idx] = pk; let sc = Math.min(2.6 / p.w, 2.25 / p.h); const showS = inMe ? 1 : 0;
    const wp = V3(0, GLB.userData.floor + .02 + p.h * sc / 2, .1).applyAxisAngle(V3(0, 0, 1), GLB.rotation.z).applyAxisAngle(V3(0, 1, 0), GLB.rotation.y).add(GLB.position);
    sc *= Math.max(.001, showS * (1 - .6 * cl(gSt - .15))); if (!inMe) return null;
    return { wp, wy: GLB.rotation.y, sc, sw: GLB.rotation.z };
  }
  const camera = tr => [V3(Math.sin(tr * .3) * 1.3, 2.0, 13.2), V3(0, -1.0, 0)];
  function story(tr, c) {
    F.AMBK = .12 + .88 * io(prog(tr, 1.0, 1.6)); GLB.userData.light.intensity = 18 * F.AMBK;
    const iC = { p: V3(Math.sin(tr * .3) * 1.3, lerp(4.5, 2.0, prog(tr, 0, 6)), lerp(21, 13.2, io(prog(tr, 0, 6)))), l: V3(0, -1, 0) }; let oC = null;
    if (tr > c.OUT) {
      const dt = tr - 19.0; if (dt > 0) { gsMat.uniforms.uSt.value += Math.exp(-dt / 1.6) * (dt < .25 ? dt / .25 : 1) * 1.1; gsMat.uniforms.uW.value += 5 * (1 - Math.exp(-dt * .9)); GLB.rotation.z += Math.sin(dt * 14) * Math.exp(-dt * 3) * .1; }
      oC = { p: V3(0, 1.3, 11.6), l: V3(0, -1.3, 0) }; F.notes.paintFrost(tr, 21.0);
      GLB.updateWorldMatrix(true, false); const fp = GLB.localToWorld(V3(0, GCY + .55, GR + .03)); F.notes.showNote(F.notes.NA, fp, 3.3, 1.65, GLB.getWorldQuaternion(new THREE.Quaternion()));
      const pop = sOut(prog(tr, 22.6, .9)); if (pop > 0) { F.notes.paintNote('card', tr, 23.2); F.notes.showNote(F.notes.NB, V3(0, -2.3, 3.6), 2.3 * pop, 2.88 * pop, F.qFace(-.85, 0, .05)); }
    }
    return { iC, oC };
  }
  function sfx(a) { const t0 = a.t0, n2 = a.n; a.noise(t0 + 1.0, .1, 'lowpass', 300, 80, .5, 1); for (let k2 = 0; k2 <= n2; k2++) { const at = k2 < n2 ? a.orbToT(Math.max(0, (n2 > 1 ? .06 + .8 * k2 / (n2 - 1) : .5) - .07)) : 19.0; for (let i = 0; i < 6; i++) a.tone(t0 + at + i * .08, 2600 + i * 300, 2400 + i * 300, .6, .035); } }
  return { roots: [GLB], update, place, hang: 0, camera, story, sfx };
}
