// cloth.js: the Cloth bundle's four flaps as WebGL cloth meshes (a 24 × 36 grid per flap, the fabric mapped on it),
// moved by unfold.js (pose().cloth + clothPoint, the one timeline). The live card (card.js) draws into its own canvas
// over the card; the exports (render.js) draw into a shared offscreen one and copy the frame. No WebGL → null, and
// both fall back to the CSS / 2D strips.
//
//   const R = clothRenderer(canvas)     → { draw(t, W, H, D, img, { upright }), dispose() } | null
//   R.draw: W × H card px, D = device pixels per px, img = the fabric (720 × 1280), upright = Raivat Heritage
//   (motifs upright on all four flaps; Sunrise / Ember side flaps show the weave turned 90°, as the closed bundle)
// The flaps are masked to their triangles in the fragment shader (soft 1 px edges, the free edges wave a little once
// they move), lit by their normal (the top of a bend lighter, the crease darker), the curl casting a soft shadow ahead of it on the
// flat cloth, the fabric's back side darker and a little duller.
import { U, FLAPS, DRAW_ORDER, UPRIGHT_SIDE, pose, clothPoint } from './unfold.js';

const NA = 36, NL = 24;                                         // grid: along the flap × across it
const VS = `attribute vec3 p;attribute vec2 r;attribute vec3 n;attribute float o;uniform vec3 view;varying vec2 vr;varying vec3 vn;varying float vz;varying float vo;
void main(){float k=view.z/(view.z-p.z);vec2 c=vec2(view.x,view.y)*.5;vec2 q=c+(p.xy-c)*k;
gl_Position=vec4(q.x/view.x*2.-1.,1.-q.y/view.y*2.,-p.z/(view.z*2.),1.);vr=r;vn=n;vz=p.z;vo=o;}`;
const FS = `precision mediump float;varying vec2 vr;varying vec3 vn;varying float vz;varying float vo;uniform sampler2D tex;uniform vec2 card;
uniform vec4 fl;uniform vec4 pl;uniform float mode;uniform float wave;uniform float tt;uniform float op;
void main(){
  float ax=fl.x,h=fl.y,sg=fl.z,L=fl.w;vec2 f=vr/card;
  float u=ax>.5?(f.y-h)*sg:(f.x-h)*sg; float lat=ax>.5?f.x:f.y;
  float half_=.5*(1.-u/L)+wave*.006*sin(u*38.+lat*7.+tt*6.);
  float px=(ax>.5?1./card.x:1./card.y)*1.2;
  float a=smoothstep(-px,px,half_-abs(lat-.5))*step(-.002,u)*step(u,L+.002);
  if(a<.004)discard;
  vec2 tc;
  if(mode<.5)tc=f;
  else if(mode<1.5)tc=(f-pl.yz)/pl.x;
  else{vec2 d=(f-.5)*card;vec2 bx=vec2(d.y,-d.x);tc=vec2(bx.x/(card.x*1.7778)+.5,bx.y/(card.x*3.1605)+.5);}
  vec3 col=texture2D(tex,clamp(tc,0.,1.)).rgb;
  col*=1.-.4*clamp((u/L-.536)/.464,0.,1.);
  vec3 nn=normalize(vn);float back=nn.z<0.?1.:0.;if(back>.5)nn=-nn;
  vec3 ld=normalize(vec3(-.25,-.45,1.));float sh=clamp(.22+.78*max(dot(nn,ld),0.)/ld.z,0.,1.2);
  if(back>.5)col=mix(col,vec3(dot(col,vec3(.3,.59,.11))),.35)*.62;   // the fabric's back: darker, a little duller
  col*=sh*(1.-vo);
  gl_FragColor=vec4(col*a*op,a*op);}`;

export function clothRenderer(canvas, { preserve = false } = {}) {
  let gl = null;
  try { gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: preserve, depth: true }); } catch (e) { gl = null; }
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let prog;
  try { prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null; } catch (e) { return null; }
  gl.useProgram(prog);
  const loc = n => gl.getUniformLocation(prog, n), at = n => gl.getAttribLocation(prog, n);
  const U_ = { view: loc('view'), card: loc('card'), fl: loc('fl'), pl: loc('pl'), mode: loc('mode'), wave: loc('wave'), tt: loc('tt'), op: loc('op'), tex: loc('tex') };
  const A = { p: at('p'), r: at('r'), n: at('n'), o: at('o') };
  // one index buffer for every flap's grid
  const idx = new Uint16Array((NA - 1) * (NL - 1) * 6); let k = 0;
  for (let i = 0; i < NA - 1; i++) for (let j = 0; j < NL - 1; j++) { const a = i * NL + j, b = a + 1, c = a + NL, d = c + 1; idx.set([a, c, b, b, c, d], k); k += 6; }
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  const nv = NA * NL, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), rest = new Float32Array(nv * 2), occ = new Float32Array(nv), tmp = [0, 0, 0, 0];
  const bp = gl.createBuffer(), bn = gl.createBuffer(), br = gl.createBuffer(), bo = gl.createBuffer();
  const tex = gl.createTexture(); let texImg = null;
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    gl,
    draw(t, W, H, D, img, { upright = false } = {}) {
      const cw = Math.round(W * D), ch = Math.round(H * D);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      gl.viewport(0, 0, cw, ch); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!img) return;
      if (texImg !== img) {
        texImg = img; gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      const P = pose(t);
      gl.uniform3f(U_.view, W, H, U.persp * W); gl.uniform2f(U_.card, W, H); gl.uniform1i(U_.tex, 0); gl.uniform1f(U_.tt, t);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      for (const id of DRAW_ORDER) {
        const f = FLAPS[id], cp = P.cloth[id]; if (cp.op <= 0.002) continue;
        const ax = f.ax === 'y', len = ax ? H : W, span = ax ? W : H, Lp = f.L * len;
        for (let i = 0; i < NA; i++) {
          const u = Lp * i / (NA - 1);
          for (let j = 0; j < NL; j++) {
            const lat = span * j / (NL - 1), v = i * NL + j;
            clothPoint(id, cp, u, lat, W, H, tmp); pos[v * 3] = tmp[0]; pos[v * 3 + 1] = tmp[1]; pos[v * 3 + 2] = tmp[2]; occ[v] = tmp[3];
            const al = f.h * len + f.sg * u; rest[v * 2] = ax ? lat : al; rest[v * 2 + 1] = ax ? al : lat;
          }
        }
        // normals from the grid (along × across), turned so the cloth's front faces the viewer when it lies flat
        const sgn = ax ? -f.sg : f.sg;                                  // (along × across) points away from the viewer otherwise
        for (let i = 0; i < NA; i++) for (let j = 0; j < NL; j++) {
          const v = i * NL + j, i0 = Math.max(0, i - 1), i1 = Math.min(NA - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NL - 1, j + 1);
          const ax_ = pos[(i1 * NL + j) * 3] - pos[(i0 * NL + j) * 3], ay = pos[(i1 * NL + j) * 3 + 1] - pos[(i0 * NL + j) * 3 + 1], az = pos[(i1 * NL + j) * 3 + 2] - pos[(i0 * NL + j) * 3 + 2];
          const bx = pos[(i * NL + j1) * 3] - pos[(i * NL + j0) * 3], by = pos[(i * NL + j1) * 3 + 1] - pos[(i * NL + j0) * 3 + 1], bz = pos[(i * NL + j1) * 3 + 2] - pos[(i * NL + j0) * 3 + 2];
          let nx = ay * bz - az * by, ny = az * bx - ax_ * bz, nz = ax_ * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1;
          nrm[v * 3] = nx / l * sgn; nrm[v * 3 + 1] = ny / l * sgn; nrm[v * 3 + 2] = nz / l * sgn;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(A.p); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(A.n); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, br); gl.bufferData(gl.ARRAY_BUFFER, rest, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(A.r); gl.vertexAttribPointer(A.r, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bo); gl.bufferData(gl.ARRAY_BUFFER, occ, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(A.o); gl.vertexAttribPointer(A.o, 1, gl.FLOAT, false, 0, 0);
        const side = !ax, mode = side ? (upright ? 1 : 2) : 0, pl = side && upright ? UPRIGHT_SIDE[id] : [1, 0, 0];
        gl.uniform4f(U_.fl, ax ? 1 : 0, f.h, f.sg, f.L); gl.uniform4f(U_.pl, pl[0], pl[1], pl[2], 0); gl.uniform1f(U_.mode, mode);
        gl.uniform1f(U_.wave, cp.wave); gl.uniform1f(U_.op, cp.op);
        gl.clear(gl.DEPTH_BUFFER_BIT);                                   // each flap sorts only itself; flaps stack in order
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    modes(upright) { return DRAW_ORDER.map(id => [id, FLAPS[id].ax === 'x' ? (upright ? 'upright' : 'turned') : 'upright']); },
    dispose() { try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) {} },
  };
}

// the exports' shared renderer (one offscreen canvas, kept), or null without WebGL
let shared;
export function sharedCloth() {
  if (shared === undefined) { try { shared = clothRenderer(document.createElement('canvas'), { preserve: true }); } catch (e) { shared = null; } }
  return shared;
}
