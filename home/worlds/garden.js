// garden.js: every memory is a flower. The newest stand at the front in full detail, the rest are planted up the hill
// in one long spiral with the oldest in the middle. Flowers and light come from flora.js and grow.js, the same ones as the website.
const LIB = new URL(import.meta.url).pathname.includes('/home/worlds/') ? '../../docs/' : '../lib/';
const [{ Bed, plant, head, petal, stem, rng, lerp, clamp, add, norm, lin, GOLDEN, TAU, BEAD }, { Garden }] = await Promise.all([import(LIB + 'flora.js'), import(LIB + 'grow.js')]);

// ---------- which flower is which kind of memory
const KIND = {
  'how-i-work': { sp: 'surajmukhi', h: 1.12, z: .3 },
  like: { sp: 'gulab', h: .92, z: .31, col: [[.4, .17, 8], [.6, .21, 2], [.79, .13, 356]] },
  dislike: { sp: 'gulab', h: .86, z: .28, col: [[.1, .035, 8], [.17, .065, 12], [.28, .11, 18]] },               // a rose nearly black
  idea: { sp: 'nargis', h: .7, z: .27 },
  history: { sp: 'genda', h: .62, z: .26 },
  decision: { sp: 'kanwal', h: .52, z: .27, col: [[.93, .04, 95], [.6, .19, 272], [.44, .25, 268]] },            // neel kamal, the blue lotus
  lesson: { sp: 'lala', h: .72, z: .26 },
  person: { sp: 'motia', h: .98, z: .33 },
  fact: { sp: 'genda', h: .8, z: .24, col: [[.72, .16, 122], [.88, .15, 116], [.965, .07, 110]] },               // gul-e-daudi, the white green chrysanthemum
  reference: { sp: 'lala', h: .84, z: .27, col: [[.24, .08, 325], [.66, .1, 312], [.82, .065, 308]] },           // a lilac poppy
};
const PLAIN = { gulab: [[.5, .2, 10], [.6, .19, 7], [.7, .175, 4]], genda: [[.6, .18, 50], [.72, .18, 58], [.84, .165, 76]], nargis: [[.86, .11, 90], [.955, .045, 104], [.985, .02, 100]], motia: [[.88, .06, 118], [.965, .018, 108], [.99, .006, 100]], lala: [[.35, .15, 24], [.55, .225, 28], [.64, .21, 33]], surajmukhi: [[.5, .12, 58], [.78, .178, 78], [.86, .175, 92]] };
const EYE = [0, -.16, 5.2], AIM = [0, .1, 0], FOV = .4, FAR = -8.4;

// front places, best first: x as a share of the width, z, height, size
const WIDE = [[-.5, .34, 1.02, 1.12], [.36, .42, .96, 1.05], [-.08, .62, .78, .92], [.74, .18, 1.12, 1.1], [-.83, .1, 1.14, 1.05], [.14, .02, 1.1, .92], [-.3, .82, .54, .74], [.57, .82, .55, .72], [-.98, .66, .72, .82], [.96, .62, .8, .84]];
const TALL = [[-.3, .34, 1.04, .92], [.46, .5, .8, .8], [-.72, .7, .56, .7], [.08, .8, .46, .62], [.82, .06, 1.12, .78], [-.86, 0, 1.24, .74]];

const G2 = [[.3, .075, 142], [.44, .11, 134], [.58, .125, 124]], G3 = [[.24, .06, 150], [.38, .09, 140], [.52, .11, 130]], BONE = [[.42, .012, 110], [.7, .014, 105], [.86, .014, 100]];
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, h1 = (seed, k) => { let x = Math.imul((seed ^ Math.imul(k, 0x9E3779B1)) >>> 0, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
const hill = (x, z) => { const k = clamp((-.5 - z) / 7.9); return -1.06 + .02 * Math.sin(x * 2.1 + z) + 1.72 * k ** 1.18 + k * (.24 * Math.sin(x * .62 + .9) + .05 * Math.sin(x * 2.3)); };
function hexLch(hex) {
  const n = parseInt(String(hex).slice(1), 16) || 0, f = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }, r = f(n >> 16), g = f(n >> 8 & 255), b = f(n & 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s; return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}

// the painting behind the flowers: ground colour, one luminous thing, and the dark side of the hill
const SKY = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform vec2 uRes; uniform float uTime,uAsp,uRidge[33],uBack,uLight; uniform vec3 uGround,uInk; uniform vec4 uMoon;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
void main(){ float fx=clamp(p.x,0.,.9999)*32.; int i=int(fx); float R=mix(uRidge[i],uRidge[i+1],fract(fx)); R+=(n2(vec2(p.x*uAsp*130.,1.))*.012+n2(vec2(p.x*uAsp*31.,4.))*.007)*(1.-uLight*.5);
  vec2 q=vec2(p.x*uAsp,p.y); float up=clamp((p.y-R)/(1.02-R),0.,1.); vec2 m=q-vec2(uMoon.x*uAsp,uMoon.y); float d=length(m), r=uMoon.z;
  vec3 deep=uGround*.72, low=mix(uGround,vec3(.05,.16,.11),.62-.35*uLight); vec3 c=mix(low,deep,smoothstep(0.,.62,up)); if(uLight>.5) c=mix(uGround,uGround*.93,up);
  float veil=fb(vec2(q.x*1.5-uTime*.004,q.y*4.2+q.x*.4)), wisp=smoothstep(.5,.8,veil);
  if(uBack<.5){ float halo=exp(-max(0.,d-r)*4.6); c+=(1.-uLight)*vec3(.2,.27,.22)*halo*(.35+.65*wisp);
    float disc=smoothstep(.0022,-.0022,d-r); if(disc>0.){ vec2 s=m/r; float z=sqrt(max(0.,1.-dot(s,s))); vec2 k=s*(1.+.18*(1.-z)); float mare=fb(k*1.7+vec2(4.2,1.3)), pit=0.; for(int j=0;j<3;j++){ float f=3.1*pow(2.3,float(j)); vec2 g=k*f+float(j)*7.3, id=floor(g), e=fract(g)-.5-(vec2(h2(id),h2(id+9.1))-.5)*.5; float a=length(e), rr=.06+.3*pow(h2(id+3.7),2.2); pit+=(smoothstep(rr,rr*.72,a)*(dot(e,vec2(.7,-.7))/rr)*.7+smoothstep(.05,0.,abs(a-rr))*.3)*step(.35,h2(id+5.5))/(1.+float(j)*.5); }
      float t=.93-.36*smoothstep(.42,.68,mare)+pit*.17+(fb(k*17.)-.5)*.26; t*=mix(.6,1.,pow(z,.45)); vec3 moon=mix(vec3(.93,.92,.86),uInk,uLight)*t; if(uLight>.5) moon=mix(uGround,uInk,.9-t*.25); c=mix(c,moon,disc); c=mix(c,low*1.5+.02,disc*wisp*.4*(1.-uLight)); } }
  else if(uBack<1.5){ vec2 g=q*9.; vec2 w=fwidth(g); vec2 l=smoothstep(w*1.3,w*.2,abs(fract(g-.5)-.5)); float line=max(l.x,l.y); vec2 cr=abs(fract(g*.5-.5)-.5)*2.; float cross_=step(max(cr.x,cr.y),.12)*line; c=mix(c,mix(uGround,uInk,.55),line*.34+cross_*.6); float ring=smoothstep(.003,.0008,abs(d-r))+smoothstep(.003,.0008,abs(d-r*.62)); c=mix(c,uInk,min(1.,ring)*.55); }
  vec2 sc=q*34., si=floor(sc), sf=fract(sc)-vec2(fract(sin(dot(si,vec2(12.98,78.23)))*43758.5),fract(sin(dot(si,vec2(39.35,11.13)))*24634.6)); float sb=fract(sin(dot(si,vec2(73.16,52.23)))*31415.9), star=smoothstep(.05,.0,length(sf))*sb*sb*sb*1.6; if(uBack<.5&&d>r) c+=star*.5*up*(1.-uLight);
  float edge=smoothstep(.0016,-.0016,p.y-R); if(edge>0.){ float e=(R-p.y), z=1./(e+.09); float f=fb(vec2(q.x*9.,p.y*26.)); vec3 g=mix(vec3(.03,.075,.04),vec3(.008,.024,.013),smoothstep(0.,.45,e))*(.5+f); g+=vec3(.1,.16,.12)*smoothstep(.035,0.,e)*.5; if(uLight>.5) g=mix(uGround*.86,vec3(.28,.34,.22),.32+.3*f); c=mix(c,g,edge); }
  o=vec4(c,1.); }`;

const LOOKS = {
  flash: { key: [.12, .42, 1], keyC: [2.5, 2.45, 2.3], rim: [-.6, .55, -.7], rimC: [.9, 1.3, 1.15], sky: [.1, .14, .14], gnd: [.02, .03, .02], fog: .1, expo: .94, blur: .05, bloom: .3, vig: .85 },
  moon: { key: [-.42, .8, .6], keyC: [2.35, 2.42, 2.3], rim: [.55, .55, -.75], rimC: [2.3, 2.6, 2.6], sky: [.13, .18, .2], gnd: [.02, .045, .025], fog: .085, expo: .92, blur: .05, bloom: .4, vig: .6 },
  ember: { key: [.8, .35, .55], keyC: [3.1, 1.75, .95], rim: [-.7, .5, -.6], rimC: [.9, 1.2, 2.5], sky: [.12, .1, .2], gnd: [.05, .02, .02], fog: .09, expo: .92, blur: .05, bloom: .45, vig: .7 },
};

export default {
  id: 'garden', name: 'Garden', line: 'Every memory is a flower. New ones grow at the front, old ones are planted up the hill in a spiral.',
  options: [
    { key: 'light', label: 'Light', type: 'select', values: [['moon', 'Moonlight'], ['flash', 'Camera flash'], ['ember', 'Last sun']], default: 'moon' },
    { key: 'back', label: 'Behind the hill', type: 'select', values: [['moon', 'The moon'], ['grid', 'A wire grid'], ['none', 'Nothing']], default: 'moon' },
    { key: 'finish', label: 'Petals', type: 'select', values: [['real', 'Fresh'], ['oil', 'Oil paint']], default: 'oil' },
    { key: 'colour', label: 'Flowers are', type: 'select', values: [['true', 'Their own colours'], ['mine', 'My palette']], default: 'true' },
    { key: 'grass', label: 'Grass', type: 'range', min: 0, max: 1, step: .1, default: .7 },
    { key: 'wind', label: 'Wind', type: 'range', min: 0, max: 2, step: .1, default: .8 },
  ],
  create(canvas, ctx) { return new Field(canvas, ctx); },
};

class Field {
  constructor(canvas, ctx) {
    this.canvas = canvas; this.pal = ctx.palette; this.reduced = !!ctx.reduced; this.opt = { light: 'moon', back: 'moon', colour: 'true', grass: .7, wind: .8 };
    const G = this.G = new Garden(canvas, { maxDpr: 1, msaa: 4, code: 'yaad ' }); this.W = this.H = 1;
    G.cv = { get clientWidth() { return G.size?.[0] || 2; }, get clientHeight() { return G.size?.[1] || 2; }, set width(v) { canvas.width = v; }, set height(v) { canvas.height = v; } };
    G.setSky(SKY); G.day = 1; G.fov = FOV; G.lightBox = 2.7; G.shadowEvery = 3; G.print = 0; G.grain = .012; G.wear = 0; G.skyEvery = 12;
    this.mesh = { fine: G.mesh(13, 10), mid: G.mesh(9, 6), low: G.mesh(4, 3) }; this.tiny = { low: G.mesh(3, 2) };
    this.items = []; this.front = new Map(); this.at = new Map(); this.cam = { eye: [...EYE], aim: [...AIM], shift: [0, 0], blur: 1 }; this.goal = null; this.par = [0, 0]; this.dirty = 'all'; this.born = false; this.t = 0;
  }
  setData(items) { this.items = items; this.dirty ||= 'data'; }
  setOptions(o) { const was = this.opt; this.opt = { ...was, ...o }; if (was.colour !== this.opt.colour) this.dirty = 'all'; if (was.grass !== this.opt.grass) this.grassDirty = true; this.paint(); }
  setPalette(p) { this.pal = p; if (this.opt.colour === 'mine') this.dirty = 'all'; this.paint(); }
  resize(w, h, dpr) {
    const G = this.G, was = this.tall, wasA = this.W / this.H; this.W = w; this.H = h; G.size = [w, h]; G.maxDpr = 99; G.quality = Math.min(dpr, 1.5) / (window.devicePixelRatio || 1); G.resize();
    this.tall = w / h < .85; if (was !== this.tall || Math.abs(wasA - w / h) > .04) this.dirty = 'all'; this.paint();
  }
  get aspect() { return this.W / this.H; }
  get half() { return Math.max(.5, this.aspect) * 1.02; }

  // ---------- light and sky follow the palette
  paint() {
    const G = this.G, g = this.pal.ground, L = (this.G.paint = this.opt.finish === 'oil' ? 1 : 0, hexLch(g)), light = L[0] > .6 ? 1 : 0, gl = G.gl, base = LOOKS[this.opt.light] || LOOKS.moon, f = lin(L), day = x => light ? x : 0;
    const ground = [0, 1, 2].map(i => parseInt(g.slice(1 + i * 2, 3 + i * 2), 16) / 255), ink = [0, 1, 2].map(i => parseInt(this.pal.ink.slice(1 + i * 2, 3 + i * 2), 16) / 255);
    G.look = { ...G.look, ...base, fogC: light ? f.map(x => x * .8) : [f[0] * .6 + .004, f[1] * .7 + .016, f[2] * .6 + .009], focus: 5.2, scale: .55, codeC: ink, sky: base.sky.map(x => x + day(.55)), gnd: base.gnd.map(x => x + day(.28)), vig: light ? .12 : base.vig, bloom: light ? .06 : base.bloom, fog: light ? .06 : base.fog };
    const ridge = []; const far = -FAR + EYE[2]; for (let i = 0; i <= 32; i++) { const nx = i / 16 - 1, x = nx * far * Math.tan(FOV / 2) * this.aspect; const cy = EYE[1] + (AIM[1] - EYE[1]) / EYE[2] * far, y = hill(x, FAR); ridge.push(((y - cy) / (far * Math.tan(FOV / 2))) * .5 + .5); }
    const u = G.sky.u; gl.useProgram(G.sky.p); gl.uniform1fv(u['uRidge[0]'], ridge); gl.uniform1f(u.uBack, { moon: 0, grid: 1, none: 2 }[this.opt.back] ?? 0); gl.uniform1f(u.uLight, light); gl.uniform3fv(u.uGround, ground); gl.uniform3fv(u.uInk, ink);
    gl.uniform4f(u.uMoon, ...(this.tall ? [.62, .8, .13] : [.665, .735, .185]), 0); G.skyDirty = true;
  }

  // ---------- who stands where. Once somebody has a place at the front they keep it until a newer memory needs it
  colour(it, k) {
    const c = this.opt.colour === 'mine' ? (() => { const [L, C, h] = hexLch(this.pal.types[it.type] || this.pal.ink); return [[clamp(L * .55, .1, .9), C * .9, h], [L, C, h], [clamp(L + .13), C * .8, h + 6]]; })() : k.col; const old = smooth((it.age - .55) / .45) * .5;   // the old ones have faded, like pressed flowers do
    const base = c || null; if (!old) return base; return (base || PLAIN[k.sp] || PLAIN.gulab).map(([L, C, h]) => [L * (1 - old * .12), C * (1 - old * .7), h + old * 12]);
  }
  cast() {
    const slots = this.tall ? TALL : WIDE, live = new Map(this.items.map(i => [i.id, i])); for (const [k, id] of this.front) if (!live.has(id) || k >= slots.length) this.front.delete(k);
    const byNew = [...this.items].sort((a, b) => a.created < b.created ? 1 : a.created > b.created ? -1 : a.seed - b.seed), placed = new Set(this.front.values()), known = this.known || new Set();
    if (!this.front.size) { // the first time: the newest of every kind, so the front row is a mixed bunch
      const seen = new Set(), pick = []; for (const it of byNew) if (!seen.has(it.type)) { seen.add(it.type); pick.push(it); } for (const it of byNew) if (!pick.includes(it)) pick.push(it); const tall = ['surajmukhi', 'motia', 'gulab'];
      const chosen = pick.slice(0, slots.length); chosen.sort((a, b) => h1(a.seed, 3) - h1(b.seed, 3)); const order = slots.map((s, i) => i).slice(0, chosen.length).sort((a, b) => slots[b][2] - slots[a][2]); chosen.sort((a, b) => tall.includes(KIND[b.type]?.sp) - tall.includes(KIND[a.type]?.sp)); chosen.forEach((it, i) => this.front.set(order[i], it.id));
    } else for (const it of byNew.filter(x => !known.has(x.id)).slice(0, 4).reverse()) { if (placed.has(it.id)) continue; let k = slots.findIndex((_, i) => !this.front.has(i)); if (k < 0) k = [...this.front].filter(([i]) => i < 6).sort((a, b) => live.get(a[1]).created < live.get(b[1]).created ? -1 : 1)[0][0]; this.front.set(k, it.id); placed.add(it.id); }
    this.known = new Set(live.keys()); const F = new Set(this.front.values()); return { slots, live, rest: byNew.filter(i => !F.has(i.id)) };
  }
  grow() {
    const all = this.dirty === 'all'; this.dirty = null; const G = this.G; if (all) { for (const e of this.at.values()) if (e.B) G.remove(e.B); this.at.clear(); if (this.hillB) G.remove(this.hillB); this.hillB = null; this.scenery(); }
    const { slots, live, rest } = this.cast(), W = this.half, want = new Map(), M = this.tall ? 14 : 24;
    for (const [k, id] of this.front) { const s = slots[k], it = live.get(id), K = KIND[it.type] || KIND.fact; const x = s[0] * W * (1 + Math.max(0, -s[1]) * .2) + (h1(it.seed, 1) - .5) * .06; want.set(id, { it, K, tier: 'fine', key: 'f' + k, x, z: s[1], h: Math.min(1.28, K.h * s[2]), size: K.z * s[3] * (this.tall ? .82 : 1) }); }
    // the crowd just behind: a place in a golden-ratio row belongs to the memory, not to its position in the list
    const row = this.row ||= new Map(); for (const [id, k] of row) if (!live.has(id) || k >= M || want.has(id)) row.delete(id); const used = new Set(row.values());
    for (const it of rest) { if (row.size >= M) break; if (row.has(it.id)) continue; let k = Math.floor(h1(it.seed, 5) * M); while (used.has(k)) k = (k + 5) % M; used.add(k); row.set(it.id, k); }
    for (const it of rest) { const k = row.get(it.id); if (k == null) continue; const K = KIND[it.type] || KIND.fact, t = (k + .5) / M, z = -.45 - t * 2.1, x = (((k * .618034 + .17) % 1) * 2.12 - 1.06) * W * (1 + Math.max(0, -z) * .17), side = Math.abs(x / W); want.set(it.id, { it, K, tier: 'mid', key: 'm' + k, x, z, h: K.h * lerp(.62, .95, side) * lerp(.9, 1.1, h1(it.seed, 7)), size: K.z * (this.tall ? .66 : .84) }); }
    // everyone else, up the hill, one turn of 137.5 degrees at a time
    const far = rest.filter(i => !row.has(i.id)).reverse(), need = Math.max(60, far.length); if (all || !this.cap || need > this.cap) this.cap = Math.ceil(need * 1.25); const order = this.spiral = all || !this.spiral ? new Map() : this.spiral;
    for (const id of order.keys()) if (!live.has(id) || want.has(id)) order.delete(id); let next = 0; const taken = new Set(order.values()); for (const it of far) if (!order.has(it.id)) { while (taken.has(next)) next++; order.set(it.id, next); taken.add(next); }
    const spots = [], R = this.tall ? [1.5, 2.5] : [3.15, 2.55]; for (const it of far) { const k = order.get(it.id), r = Math.sqrt((k + .6) / this.cap), a = k * GOLDEN, z = -5.4 + Math.sin(a) * r * R[1], x = Math.cos(a) * r * R[0] * (this.tall ? .85 : 1) + (this.tall ? 0 : -.1); spots.push([it, x, z, clamp(3.4 / Math.sqrt(this.cap), .085, .34)]); }
    for (const [id, e] of this.at) { const w = want.get(id); if (e.B && (!w || w.key !== e.key || w.it.type !== e.it.type)) { G.remove(e.B); this.at.delete(id); } else if (!e.B) this.at.delete(id); }
    for (const [id, w] of want) { let e = this.at.get(id); if (e) { e.it = w.it; continue; } e = this.sow(w); const brandNew = this.born && !this.seen.has(id); e.t0 = this.reduced ? -9 : brandNew ? this.t : this.born ? -9 : this.t + (w.tier === 'fine' ? .15 + h1(w.it.seed, 11) * .7 : h1(w.it.seed, 11) * .5); e.dur = brandNew ? 1.5 : 1.3; this.at.set(id, e); }
    this.hillside(spots); this.seen = new Set(live.keys()); this.born = this.born || this.items.length > 0;
  }
  sow({ it, K, tier, key, x, z, h, size }) {
    const bed = new Bed(it.seed); bed.lod = tier === 'fine' ? 'fine' : 'mid'; bed.now = [0, .92]; const y = hill(x, z), old = smooth((it.age - .6) / .4);
    const f = plant(bed, { species: K.sp, x, y: y - .03, z, h, size, seed: it.seed, tilt: lerp(.18, .5, h1(it.seed, 13)) - old * .3, yaw: (h1(it.seed, 17) - .5) * .8 - x * .2, toward: h1(it.seed, 19) * .1, leaves: tier === 'fine' ? 4 : 2, heads: tier === 'fine' ? 6 : 3, palette: this.colour(it, K) });
    const B = this.G.plantBed(bed, { mesh: this.mesh }); B.shadow = z > -1.6; B.bloom = 0; const r = size * ({ motia: .95, genda: .52, nargis: .75, kanwal: .85 }[K.sp] || .72);
    return { it, B, key, tier, at: add(f.at, f.A, size * .1), r, full: lerp(.8, 1, smooth(it.age * 5)) };
  }
  hillside(spots) {
    const sig = spots.length + ':' + spots.reduce((s, [it, x]) => (s + it.seed * (1 + Math.abs(x))) % 1e9, 0); if (sig === this.sig && this.hillB) { for (const [it, x, z, s] of spots) this.at.set(it.id, this.far(it, x, z, s)); return; } this.sig = sig;
    if (this.hillB) this.G.remove(this.hillB); this.hillB = null; if (!spots.length) return; const bed = new Bed(5); bed.lod = 'low'; const many = spots.length > 500;
    for (const [it, x, z, s] of spots) {
      const e = this.far(it, x, z, s), K = KIND[it.type] || KIND.fact, c = this.colour(it, K) || PLAIN[K.sp], N = many ? 6 : { surajmukhi: 13, genda: 14, gulab: 12, motia: 7, nargis: 6, kanwal: 10, lala: 6 }[K.sp], ph = h1(it.seed, 2) * TAU, f = head(e.at, .55 + h1(it.seed, 23) * .5, (h1(it.seed, 29) - .5) * 1.1, .012, ph); this.at.set(it.id, e);
      stem(bed, [x, hill(x, z) - .02, z], e.at, s * .045, .3, G2, { sway: -.012, phase: ph });
      for (let j = 0; j < N; j++) { const t = N > 7 ? j / (N - 1) : 1; petal(bed, f, j * (N > 7 ? GOLDEN : TAU / N), { len: s * lerp(.34, .56, t), wid: s * ({ surajmukhi: .12, nargis: .2, kanwal: .17 }[K.sp] || .27), open: K.sp === 'lala' ? .85 : lerp(.25, 1.25, t), curve: .3, cup: .9, shape: { gulab: 'heart', lala: 'heart', genda: 'spoon', nargis: 'point', kanwal: 'point', surajmukhi: 'point' }[K.sp] || 'round', col: c, thin: .9, shade: .5, vary: .04, ord: .6 }); }
      if (K.sp === 'surajmukhi' || K.sp === 'nargis' || K.sp === 'lala') bed.put({ mode: BEAD, at: f.up(s * .05), A: f.A, D: f.u, len: s * .1, wid: s * (K.sp === 'surajmukhi' ? .26 : .12), col: K.sp === 'surajmukhi' ? [[.2, .05, 45], [.26, .06, 48], [.36, .08, 55]] : K.sp === 'nargis' ? [[.7, .17, 62], [.8, .175, 72], [.77, .19, 58]] : [[.2, .04, 130], [.3, .06, 125], [.4, .07, 120]], ord: .7, sway: .012, phase: ph });
    }
    this.hillB = this.G.plantBed(bed, { mesh: many ? this.tiny : this.mesh }); this.hillB.shadow = false; this.hillB.flat = true;
  }
  far(it, x, z, s) { const y = hill(x, z) + s * lerp(.7, 1.15, h1(it.seed, 31)); return { it, tier: 'low', at: [x, y, z], r: s * .5, x, z, s }; }

  // ---------- grass, and the tree that is always bare
  scenery() {
    const G = this.G, W = this.half; for (const k of ['grassB', 'treeB', 'twigB']) { if (this[k]) G.remove(this[k]); this[k] = null; } this.lawn();
    const r = rng(29), T = new Bed(3), S = new Bed(4); T.lod = 'mid'; S.lod = 'low'; const deep = this.tall ? 6 : 7;
    const branch = (at, dir, len, w, d, u) => { const end = add(at, dir, len), low = d < 4; stem(low ? S : T, at, end, w, r.n() * .9 || .2, BONE, { taper: .34, sway: 0, ord: .2, gloss: .1, vary: .03, vein: low ? 0 : 5, side: [r.n(), r.n(), 1] }); if (!d) return; const n = r() < .35 ? 3 : 2;
      for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * r.r(.8, 1.35) + r.n() * .3, c = Math.cos(a), s = Math.sin(a); branch(end, norm(add([dir[0] * c - dir[1] * s, dir[0] * s + dir[1] * c, dir[2] + r.n() * .3], this.tall ? [.1, .16, 0] : [.24, .05, 0], .3)), len * r.r(.7, .87), w * .67, d - 1, u + 1); } };
    const x = this.tall ? -W * 1.35 : -W * 1.12, z = -3.1; branch([x, hill(x, z) - .1, z], norm([.12, 1, 0]), this.tall ? .5 : .62, .046, deep, 0);
    this.treeB = G.plantBed(T, { mesh: this.mesh }); this.twigB = G.plantBed(S, { mesh: this.tiny }); this.treeB.shadow = this.twigB.shadow = false; this.twigB.flat = true;
  }
  lawn() {
    const G = this.G; this.grassDirty = false; if (this.grassB) G.remove(this.grassB); this.grassB = null; const n = Math.round((this.tall ? 1400 : 3000) * this.opt.grass); if (!n) return; const W = this.half, r = rng(17), E = new Bed(9); E.lod = 'low';
    for (let i = 0; i < n; i++) { const z = 1.05 - 8.6 * r() ** 1.35, x = r.r(-1.15, 1.15) * W * (1 + Math.max(0, -z) * .19), near = clamp(1 - (1.05 - z) / 7), a = r() * TAU; E.put({ at: [x, hill(x, z) - .02, z], A: norm([r.n() * .3, 1, r.n() * .25]), D: [Math.cos(a), 0, Math.sin(a)], len: r.r(.12, .32) * lerp(.55, 1.05, near), wid: r.r(.006, .012) * lerp(2.4, 1, near), open: 0, curve: r.r(.3, 1.5), cup: .8, shape: 'blade', col: r() < .45 ? G2 : G3, vary: .06, hue: 9, thin: 1, gloss: .2, sheen: .35, shade: .3, ord: r() * .8, shut: 1, sway: -.03, phase: x * 2.2 + z, flutter: .01 }); }
    this.grassB = G.plantBed(E, { mesh: this.tiny }); this.grassB.shadow = false; this.grassB.flat = true;
  }

  // ---------- looking closely
  focus(item) {
    if (this.guest) { this.G.remove(this.guest.B); this.guest = null; } if (!item) { this.goal = null; this.aimed = null; return; } if (this.dirty) this.grow(); const e = this.at.get(item.id); if (!e) return; this.aimed = item.id;
    let at = e.at, r = e.r; if (e.tier !== 'fine') { const K = KIND[item.type] || KIND.fact, s = e.tier === 'low' ? Math.max(.24, e.s) : K.z * .84, x = e.x ?? at[0], z = e.z ?? at[2]; if (e.tier === 'low') { const g = this.guest = this.sow({ it: e.it, K, tier: 'fine', key: 'g', x, z: z + .06, h: K.h * .72, size: s }); g.t0 = this.reduced ? -9 : this.t; g.dur = 1.1; g.B.shadow = false; at = g.at; r = g.r; } }
    const wide = this.W > 760, dist = Math.max(1.35, r * (wide ? 6.4 : 7.4) / Math.min(1, this.aspect * (wide ? .72 : 1.05))), eye = [at[0] * .9, at[1] + .1, at[2] + dist]; this.goal = { eye, aim: [at[0], at[1] - r * .12, at[2]], shift: wide ? [-Math.min(.34, 235 / this.W), 0] : [0, .5], blur: 1.9, dist };
  }
  hit(x, y) {
    if (!this.G.VP) return null; let best = null, score = 1e9; const k = this.H / (2 * Math.tan(FOV / 2));
    for (const e of this.at.values()) { if (e.hid > .5) continue; const [px, py, w] = this.G.project(e.at); if (w < .4) continue; const r = Math.max(e.tier === 'low' ? 8 : 16, e.r * k / w), d = Math.hypot(px - x, py - y) / r; if (d > 1) continue; const s = d * .4 + w * .35; if (s < score) { score = s; best = e.it; } }
    if (this.guest) { const [px, py, w] = this.G.project(this.guest.at); if (Math.hypot(px - x, py - y) < this.guest.r * k / w) return this.guest.it; } return best;
  }
  where(id) { const e = this.at.get(id); return e && this.G.VP ? this.G.project(e.at).slice(0, 2) : null; }
  busy() { if (this.dirty || this.moving) return true; for (const e of this.at.values()) if (e.B && e.B.bloom < e.full) return true; return false; }
  frame(t, dt, pointer) {
    const G = this.G; this.t = t; dt = Math.min(dt || .016, .1); if (this.dirty) this.grow(); if (this.grassDirty) this.lawn();
    for (const e of [...this.at.values(), ...(this.guest ? [this.guest] : [])]) if (e.B) { const k = clamp((t - e.t0) / e.dur), v = 1 - (1 - k) ** 3, way = this.goal && e !== this.guest && e.it.id !== this.aimed && e.at[2] > this.goal.aim[2] - .04 && Math.abs(e.at[0] - this.goal.aim[0]) < 1.1; e.hid = clamp((e.hid || 0) + (way ? 1 : -1) * (this.reduced ? 1 : dt * 2.4)); e.B.bloom = (.16 + .84 * v) * e.full; e.B.reveal = v > 0 ? 1 - e.hid : 0; }   // whoever stands in front steps aside
    const c = this.cam, g = this.goal || { eye: EYE, aim: AIM, shift: [0, 0], blur: 1, dist: 5.2 }, a = this.reduced ? 1 : 1 - Math.exp(-dt * 3.4); let left = 0;
    for (const k of ['eye', 'aim', 'shift']) c[k] = c[k].map((v, i) => { const d = g[k][i] - v; left += Math.abs(d); return v + d * a; }); c.blur += (g.blur - c.blur) * a; c.dist = lerp(c.dist ?? 5.2, g.dist, a); this.moving = left > .004;
    const near = this.goal ? 1 : 0; this.zoom = lerp(this.zoom || 0, near, a); G.lightBox = lerp(2.7, clamp((g.dist || 2) * .42, .5, 1.6), this.zoom); G.lightAim = c.aim.map(v => v * this.zoom); G.shadowEvery = this.zoom > .02 ? 1 : 3;
    const px = pointer?.inside && !this.reduced ? pointer.x / this.W - .5 : 0, py = pointer?.inside && !this.reduced ? pointer.y / this.H - .5 : 0, s = 1 - Math.exp(-dt * 2.2); this.par[0] += (px - this.par[0]) * s; this.par[1] += (py - this.par[1]) * s; const amt = this.goal ? .05 : .12;
    G.eye = [c.eye[0] + this.par[0] * amt, c.eye[1] - this.par[1] * amt * .5, c.eye[2]]; G.aim = c.aim; G.shift = c.shift; G.pan = [(c.eye[0]) * .05 + this.par[0] * .006 + c.shift[0] * -.03, 0]; G.look.focus = c.dist; G.look.blur = (LOOKS[this.opt.light] || LOOKS.moon).blur * c.blur; G.wind = this.reduced ? 0 : this.opt.wind;
    G.draw(this.reduced ? 3 : t);
  }
  destroy() { const G = this.G; for (const B of [...G.beds]) G.remove(B); this.at.clear(); this.dead = true; }
}
