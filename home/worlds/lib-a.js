// lib-a.js: small shared tools for the spiral, city and sky worlds: seeded numbers, colour, WebGL2, and the sheet of paper they are printed on.
export const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const typeIndex = t => { const i = TYPES.indexOf(t); return i < 0 ? 8 : i; };
export const rnd = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const h01 = (n, s = 0) => { let h = Math.imul(n ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(s + 1, 0xC2B2AE35); h ^= h >>> 13; h = Math.imul(h, 0x27D4EB2F); h ^= h >>> 15; h = Math.imul(h, 0x165667B1); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** eases toward a target at the same speed whatever the frame rate */
export const ease = (v, to, dt, rate) => { const n = v + (to - v) * (1 - Math.exp(-dt * rate)); return Math.abs(n - to) < .0004 ? to : n; };

// ---------- colour
export const hexRgb = h => { h = String(h || '#888888').replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16) || 0; return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const css = (c, a = 1) => `rgba(${c.map(x => Math.round(clamp(x) * 255)).join(',')},${a})`;
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
export const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
/** moves a colour toward the ink until it stands off the ground */
export const readable = (c, ground, ink, want = 2.6) => { let o = c; for (let i = 0; i < 10 && contrast(o, ground) < want; i++) o = mix3(c, ink, (i + 1) * .08); return o; };
/** palette -> everything the printers need. loud = the one ink that shouts on this ground */
export function inks(p) {
  const ground = hexRgb(p.ground), ink = hexRgb(p.ink), types = TYPES.map(t => readable(hexRgb(p.types?.[t] || p.ink), ground, ink));
  let loud = types[0], best = -1;
  for (const t of TYPES) { const c = hexRgb(p.types?.[t] || p.ink), sat = Math.max(...c) - Math.min(...c), k = Math.min(contrast(c, ground), 9), s = sat * sat * k; if (s > best) { best = s; loud = c; } }
  return { ground, ink, types, loud, dark: lum(ground) < lum(ink) };
}

// ---------- WebGL2
export function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp sampler2D;\n' + src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); if (a) u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
export function upload(gl, tex, cv, mip = false, fmt = gl.RGBA) {
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 2); }
}
export const QUAD = `void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
export const NOISE = `
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.27*vn(p*2.03+7.1)+.15*vn(p*4.1+3.3)+.08*vn(p*8.3+1.7);}`;

// ---------- the sheet: border, printer's marks, dust, scratches and creases, drawn once per size and laid over the picture
const SHEET_F = `uniform sampler2D uT;uniform vec2 uRes,uCross;uniform vec4 uMat;uniform float uDpr,uGrain,uOn,uSeed,uDark;uniform vec3 uGround,uInk,uLoud;out vec4 o;${NOISE}
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec4 s=texture(uT,px/uRes);
 vec2 g=floor(px/max(1.,uDpr*.75));float a=h1(g+uSeed),b=h1(g*1.31+57.+uSeed);float cl=vn(px/uDpr*.021+uSeed);
 float dk=smoothstep(.62,1.,a)*uGrain*(.45+.75*cl),lt=smoothstep(.72,1.,b)*uGrain*(.07+.16*cl);
 vec4 c=vec4(uGround*dk,dk);c=vec4(uInk*lt,lt)+c*(1.-lt);
 if(uOn>.003){vec2 d=abs(px-uCross)/uDpr;float gap=step(uMat.w,length(px-uCross)/uDpr);float l=(max(step(d.x,.5),step(d.y,.5)))*gap*uOn*.8;c=vec4(uLoud*l,l)+c*(1.-l);}
 o=s+c*(1.-s.a);}`;
export class Sheet {
  constructor(gl) { this.gl = gl; this.P = program(gl, QUAD, SHEET_F); this.tex = gl.createTexture(); }
  /** opts: {w,h,dpr,ink:inks(),marks:boolean,lines:[string],seed} */
  paint({ w, h, dpr, C, marks = true, lines = [], seed = 5, wear = 1 }) {
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * dpr)); cv.height = Math.max(1, Math.round(h * dpr));
    const x = cv.getContext('2d'), R = rnd(seed), r = (a, b) => a + (b - a) * R(), S = Math.min(w, h), small = S < 360, m = small ? 7 : w < 700 ? 10 : 16; x.scale(dpr, dpr);
    const area = w * h / 1296000, ink = a => css(C.ink, a), gr = a => css(C.ground, a);
    // creases: a paler ridge with a dark side, where the sheet was folded and opened again
    const crease = (x0, y0, x1, y1, a) => { const n = 26; for (const [o, col] of [[0, gr(a)], [1.1, ink(a * .32)]]) { x.strokeStyle = col; x.lineWidth = 1; let X = x0, Y = y0; for (let i = 1; i <= n; i++) { const t = i / n, nx = lerp(x0, x1, t) + r(-1.6, 1.6), ny = lerp(y0, y1, t) + r(-1.6, 1.6); if (R() < .82) { x.globalAlpha = r(.25, 1); x.beginPath(); x.moveTo(X + o, Y + o * .4); x.lineTo(nx + o, ny + o * .4); x.stroke(); } X = nx; Y = ny; } } x.globalAlpha = 1; };
    if (wear && !small) { crease(w * .333, 0, w * .327, h, .55); crease(0, h * .52, w, h * .508, .4); crease(w * .86, 0, w, h * .17, .5); }
    // dust and hairs
    for (let i = 0; i < 260 * area * wear; i++) { x.fillStyle = R() < .62 ? gr(r(.4, 1)) : ink(r(.12, .6)); const s = r(.4, 1.5) * (R() < .05 ? 2.2 : 1); x.beginPath(); x.ellipse(r(0, w), r(0, h), s, s * r(.4, 1), r(0, 3), 0, TAU); x.fill(); }
    for (let i = 0; i < 22 * Math.max(.3, area) * wear; i++) { const X = r(0, w), Y = r(0, h), L = r(20, 190), a = Math.PI / 2 + r(-.09, .09) + (R() < .2 ? r(-1, 1) : 0); x.strokeStyle = R() < .55 ? gr(r(.4, .9)) : ink(r(.08, .32)); x.lineWidth = r(.35, .9); x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + Math.cos(a) * L / 2 + r(-3, 3), Y + Math.sin(a) * L / 2, X + Math.cos(a) * L, Y + Math.sin(a) * L); x.stroke(); }
    for (let i = 0; i < 5 * area * wear; i++) { const X = r(0, w), Y = r(0, h), q = r(4, 11); x.strokeStyle = ink(r(.2, .5)); x.lineWidth = .6; x.beginPath(); x.moveTo(X, Y); x.bezierCurveTo(X + q, Y - q * r(.5, 2), X - q, Y - q * 2, X + q * r(-1, 2), Y - q * r(1, 3)); x.stroke(); }
    if (marks) {
      // black mount, then a thin bone border whose ink skips here and there
      x.fillStyle = gr(1); x.beginPath(); x.rect(0, 0, w, h); x.rect(m, m, w - 2 * m, h - 2 * m); x.fill('evenodd');
      const edge = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L / 5); for (let i = 0; i < n; i++) { const a = i / n, b = Math.min(1, (i + 1.15) / n); x.strokeStyle = ink(R() < .04 ? .35 : r(.78, 1)); x.lineWidth = r(.9, 1.3); x.beginPath(); x.moveTo(lerp(x0, x1, a), lerp(y0, y1, a)); x.lineTo(lerp(x0, x1, b), lerp(y0, y1, b)); x.stroke(); } };
      edge(m, m, w - m, m); edge(w - m, m, w - m, h - m); edge(w - m, h - m, m, h - m); edge(m, h - m, m, m);
      if (!small) {
        x.strokeStyle = ink(.75); x.lineWidth = .7; const c = m + 12, L = 13;
        for (const [X, Y, sx, sy] of [[c, c, 1, 1], [w - c, c, -1, 1], [c, h - c, 1, -1], [w - c, h - c, -1, -1]]) { x.beginPath(); x.moveTo(X, Y); x.lineTo(X + sx * L, Y); x.moveTo(X, Y); x.lineTo(X, Y + sy * L); x.stroke(); }
        const reg = (X, Y) => { x.beginPath(); x.arc(X, Y, 4.2, 0, TAU); x.moveTo(X - 8, Y); x.lineTo(X + 8, Y); x.moveTo(X, Y - 8); x.lineTo(X, Y + 8); x.stroke(); };
        reg(w / 2, m + 16); reg(w / 2, h - m - 16);
        if (w > 700) { reg(m + 16, h / 2); reg(w - m - 16, h / 2); const bx = w - c - 5 * 9 - 22; for (let i = 0; i < 5; i++) { x.fillStyle = i === 4 ? css(C.loud) : ink([1, .7, .42, .2][i]); x.fillRect(bx + i * 9, h - c - 8, 9, 8); } }
        if (lines.length && w > 700) { x.font = '500 7.5px Archivo, "Helvetica Neue", Arial, sans-serif'; x.textBaseline = 'alphabetic'; const W = 168, X = c + 8, words = lines.join(' ').split(' '), rows = [[]]; let ww = 0;
          for (const q of words) { const z = x.measureText(q + ' ').width; if (ww + z > W && rows.at(-1).length) { rows.push([]); ww = 0; } rows.at(-1).push(q); ww += z; }
          x.fillStyle = gr(.93); x.fillRect(X - 6, h - c - 8 - rows.length * 9.4 - 3, W + 12, rows.length * 9.4 + 9); rows.forEach((row, i) => { const Y = h - c - 8 - (rows.length - 1 - i) * 9.4, tw = row.reduce((s, q) => s + x.measureText(q).width, 0), last = i === rows.length - 1, gap = last || row.length < 2 ? x.measureText(' ').width : (W - tw) / (row.length - 1); let X2 = X; for (const q of row) { x.lineWidth = 2.5; x.strokeStyle = gr(.8); x.strokeText(q, X2, Y); x.fillStyle = ink(.82); x.fillText(q, X2, Y); X2 += x.measureText(q).width + gap; } }); }
      }
    }
    upload(this.gl, this.tex, cv); this.m = marks ? m : 0; cv.width = cv.height = 0;
  }
  /** cross = [x,y,strength,gap] in css px */
  draw(w, h, dpr, C, grain = .5, cross = null, seed = 0) {
    const { gl, P: { p, u } } = this; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uT, 0);
    gl.uniform2f(u.uRes, w * dpr, h * dpr); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uGrain, grain); gl.uniform1f(u.uSeed, seed); gl.uniform2f(u.uCross, (cross?.[0] || 0) * dpr, (cross?.[1] || 0) * dpr); gl.uniform1f(u.uOn, cross?.[2] || 0); gl.uniform4f(u.uMat, 0, 0, 0, cross?.[3] || 0);
    gl.uniform3fv(u.uGround, C.ground); gl.uniform3fv(u.uInk, C.ink); gl.uniform3fv(u.uLoud, C.loud); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
/** stable order for seating: oldest first, so a new memory never pushes an old one out of its place */
export const seatingOrder = items => [...items].sort((a, b) => (Date.parse(a.created) || 0) - (Date.parse(b.created) || 0) || a.seed - b.seed || (String(a.id) < String(b.id) ? -1 : 1));
/** calls start() now and again if the graphics driver drops and gives back the context */
export function guard(canvas, start) { const lost = e => e.preventDefault(), back = () => start(); canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', back); return () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); }; }
