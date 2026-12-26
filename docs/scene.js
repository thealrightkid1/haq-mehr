// scene.js: a field at night with one cloud that forgot to go dark. Sky, lake and hills are a small painting; everything in front of them is planted.
import { Bed, plant, head, petal, stem, leaf, rng, lerp, clamp, add, norm, GREEN, GOLDEN, TAU, TUBE, BEAD } from './flora.js';

export const DARK = { key: [-.55, .75, .62], keyC: [2.15, 1.98, 1.78], rim: [.75, .35, -.7], rimC: [1.3, 1.15, 1.45], sky: [.2, .19, .25], gnd: [.1, .065, .07], fogC: [.02, .016, .02], fog: 0, expo: .92, focus: 5.2, blur: 0, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .3, vig: .6, codeC: [.98, .8, .72], scale: .55 };
export const NIGHT = { key: [-.3, .78, .66], keyC: [2.5, 2.5, 2.3], rim: [.45, .55, -.75], rimC: [2.6, 2.8, 2.9], sky: [.12, .17, .2], gnd: [.02, .045, .025], fogC: [.008, .026, .016], fog: .13, expo: .9, focus: 5.2, blur: .05, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .42, vig: .5, codeC: [.93, 1, .45], scale: .55 };
export function mixLook(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => lerp(x, b[k][i], t)) : lerp(a[k], b[k], t); return o; }

export const SKY = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform vec2 uRes; uniform float uTime,uAsp,uHor;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float puff(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ float n=1.-abs(n2(p)*2.-1.); s+=a*n*n; p=mat2(1.55,1.1,-1.1,1.55)*p+7.7; a*=.5; } return s; }
// heaps of cloud: a slow skyline, built from round lobes and eaten at the edge by smaller ones
float heap(vec2 q,float seed,float hi){ float line=fb(vec2(q.x*1.05+seed,seed*3.)); float top=hi*smoothstep(.4,.7,line)-.02; float b=puff(q*3.1+seed); return top-q.y+(b-.4)*.3*smoothstep(-.02,.14,q.y); }
vec4 cloud(vec2 q,float seed,float hi,vec3 lit,vec3 mid,vec3 low){ float d=heap(q,seed,hi), a=smoothstep(0.,.011,d)*smoothstep(-.015,.03,q.y); if(a<.001) return vec4(0.);
  vec2 L=normalize(vec2(-.62,.78)); vec2 Q=q*3.1+seed, S=q*8.5+seed*2.; float big=puff(Q)-puff(Q+L*.16), sml=puff(S)-puff(S+L*.2); float edge=smoothstep(.0,.13,heap(q+L*.07,seed,hi));
  float light=clamp(.62+big*1.35+sml*.62-edge*.36+smoothstep(0.,hi,q.y)*.18,0.,1.); vec3 c=mix(low,mid,smoothstep(.08,.5,light)); c=mix(c,lit,smoothstep(.44,.8,light)); return vec4(c,a); }
// one cumulus, stacked out of round heaps; lobe keeps which way the nearest heap faces
vec2 lobe; float mass(vec2 q){ float W=.4+.19*uAsp; vec2 z=vec2((q.x-.19*uAsp)/W,q.y/(W*.86)); float d=-9.; vec3 c[11]=vec3[11](vec3(-.92,.2,.17),vec3(-.62,.29,.25),vec3(-.24,.37,.34),vec3(.24,.35,.36),vec3(.66,.28,.28),vec3(1.0,.2,.18),vec3(-.36,.56,.2),vec3(-.02,.66,.25),vec3(.3,.63,.2),vec3(.52,.5,.18),vec3(-.64,.45,.13));
  for(int i=0;i<11;i++){ vec2 v=z-c[i].xy; float e=c[i].z-length(v); if(e>d){ d=e; lobe=v/c[i].z; } } float b=(puff(q*3.7+3.3)-.42)*.2+(puff(q*10.5)-.42)*.075, base=.13+.03*fb(vec2(q.x*3.,1.)); return min(d*W+b,(q.y-base)*1.4+b*.7); }
void main(){ float H=uHor, y=p.y-H, s=uTime*.0022; vec2 q=vec2((p.x-.5)*uAsp,y); float t=clamp(y/(1.-H),0.,1.);
  vec3 c=mix(vec3(.075,.2,.115),vec3(.02,.062,.042),smoothstep(0.,.45,t)); c=mix(c,vec3(.006,.014,.011),smoothstep(.35,1.,t)); vec2 cc=vec2(q.x-.2*uAsp,y-.3); float gl=exp(-dot(cc*vec2(.75,1.25),cc*vec2(.75,1.25))*3.2); c+=vec3(.16,.3,.24)*gl*.75;
  float veil=fb(vec2(q.x*1.6-s*2.,q.y*3.+q.x*.6)); c+=vec3(.05,.1,.08)*smoothstep(.5,.85,veil)*(1.-t);
  // the cloud, with its light falling out of the bottom
  vec2 Q=q+vec2(s,0.); float d=mass(Q); vec2 L=normalize(vec2(-.5,.8)); vec2 A=Q*2.7+3.3,B=Q*7.5+6.6,C=Q*19.; float big=puff(A)-puff(A+L*.17),sml=puff(B)-puff(B+L*.2),tin=puff(C)-puff(C+L*.25); float rim=smoothstep(0.,.1,mass(Q+L*.06));
  d=mass(Q); float face=dot(lobe,L); float light=clamp(.5+face*.34+big*.85+sml*.62+tin*.25-rim*.1+smoothstep(.1,.5,q.y)*.16,0.,1.); vec3 k=mix(vec3(.2,.29,.4),vec3(.62,.71,.86),smoothstep(.05,.5,light)); k=mix(k,vec3(1.,1.,.965),smoothstep(.42,.78,light)); float a=smoothstep(0.,.012,d); c=mix(c,k,a);
  float fall=fb(vec2(q.x*26.+fb(vec2(q.x*4.,y*3.))*3.,y*1.3+uTime*.02)); float under=smoothstep(.17,.09,y)*smoothstep(-.02,.06,y)*exp(-pow((q.x-.16*uAsp)/(.4+.16*uAsp),4.)); c+=vec3(.62,.72,.78)*under*smoothstep(.38,.8,fall)*.42*(1.-a);
  // hills and a line of bare trees
  float h1=.034+.07*fb(vec2(q.x*1.5+5.,1.)); c=mix(c,mix(vec3(.022,.07,.05),vec3(.05,.13,.09),smoothstep(h1,-.02,y)),smoothstep(.0012,-.0012,y-h1)); float h3=.012+.03*fb(vec2(q.x*3.+11.,2.))+.02*pow(n2(vec2(q.x*85.,1.)),3.)+.012*n2(vec2(q.x*230.,4.)); c=mix(c,vec3(.008,.024,.018),smoothstep(.0015,-.0015,y-h3));
  // black water keeps the light
  float sh=-.008-.008*fb(vec2(q.x*1.6+2.,4.)); if(y<sh){ float e=sh-y; vec2 w=vec2(q.x+(n2(vec2(q.x*8.,y*240.+uTime*.6))-.5)*.06*(1.+e*9.),e*3.1); float m=mass(w+vec2(s,0.)); vec3 r=vec3(.012,.04,.03)+vec3(.55,.66,.72)*smoothstep(-.03,.08,m)*.85+vec3(.1,.17,.14)*exp(-dot(w-vec2(.2*uAsp,.25),w-vec2(.2*uAsp,.25))*2.5); float g=n2(vec2(q.x*70.,y*520.+uTime)); r+=vec3(.8,.9,.9)*smoothstep(.86,1.,g)*.3*smoothstep(0.,.03,e); c=mix(r,vec3(.008,.024,.018),smoothstep(.014,0.,e)*.8); }
  float m=-.066+.02*sin(q.x*1.7+.6)+.012*fb(vec2(q.x*7.,3.))+.005*(n2(vec2(q.x*210.,1.))-.5); if(y<m){ float e=(m-y)/(H-.06),z=1./(e+.07); vec2 g=vec2(q.x*z*5.,z*7.); float f=fb(g*1.4); c=mix(vec3(.055,.13,.06),vec3(.008,.026,.012),smoothstep(0.,.7,e)); c*=.55+.95*f; c+=vec3(.1,.16,.12)*gl*smoothstep(.5,0.,e)*.7; vec2 cell=vec2(q.x*z*26.,z*30.),id=floor(cell); float hh=h2(id),r=length(fract(cell)-.5-.3*(vec2(h2(id+3.),h2(id+7.))-.5)); vec3 fl=hh<.3?vec3(.87,1.,.2):hh<.6?vec3(.95,.35,.5):vec3(.93,.94,.9); c=mix(c,fl,step(.8,h2(id+1.7))*smoothstep(.34,.2,r)*smoothstep(.75,.1,e)*.6); }
  o=vec4(c,1.); }`;

const G2 = [[.34, .09, 138], [.5, .135, 128], [.66, .15, 118]], G3 = [[.3, .08, 145], [.46, .12, 136], [.62, .13, 124]];
const WILD = [[[.95, .03, 100], [.97, .02, 100], [.98, .01, 100]], [[.75, .15, 80], [.84, .16, 88], [.88, .15, 95]], [[.62, .16, 330], [.72, .15, 335], [.82, .1, 340]], [[.55, .12, 280], [.66, .12, 285], [.78, .08, 290]]];
const ground = (x, z) => -1.06 + .02 * Math.sin(x * 2.1 + z) + .015 * Math.cos(z * 1.7);

function lotusLeaf(bed, r, x, z, h, R) { const y = ground(x, z), top = [x + r.n() * .1, y + h, z], f = head(top, 1.05 + r.n() * .25, r.r(-.6, .6), .02, r() * TAU); stem(bed, [x, y - .1, z], top, .011, r.r(-.3, .3), GREEN.spring, { sway: -.02, phase: f.phase }); const N = 7;
  for (let i = 0; i < N; i++) petal(bed, f, i * TAU / N, { len: R, wid: R * .56, open: 1.18, curve: .42 + r.n() * .08, cup: .5, ruffle: .03, waves: 3, shape: 'spoon', col: [[.5, .1, 135], [.45, .1, 146], [.56, .11, 138]], vein: 5, shade: .8, thin: .8, gloss: .2, sheen: .5, vary: .008, hue: 1, ord: .4, shut: .1 }); }

const BONE = [[.42, .012, 120], [.72, .014, 110], [.86, .012, 105]], BRACT = [[.72, .1, 100], [.55, .235, 355], [.66, .23, 350]];
// a bare tree. it has been waiting about two years to flower
function tree(wood, twigs, buds, r, at, dir, len, w, depth, o, u = 0) {
  const k = o.depth, end = add(at, dir, len), low = depth < 3, s = stem(low ? twigs : wood, at, end, w, r.n() * .9 || .2, BONE, { taper: .34, sway: 0, ord: clamp(.05 + u * .75), gloss: .1, vary: .03, vein: low ? 0 : 5, side: [r.n(), r.n(), 1] }); if (!depth) { o.tips.push([end, dir, u]); return; }
  const n = depth > k - 2 ? 2 : r() < .45 ? 3 : 2; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * r.r(.9, 1.5) + r.n() * .35, ca = Math.cos(a), sa = Math.sin(a); let d = [dir[0] * ca - dir[1] * sa, dir[0] * sa + dir[1] * ca, dir[2] + r.n() * .35]; d = norm(add(d, o.pull, .2)); tree(wood, twigs, buds, r, end, d, len * r.r(.66, .86), w * .66, depth - 1, o, u + (1 - u) * .28); }
  if (depth < k - 1 && r() < .7) { const p = s.at(r.r(.3, .8)), d = norm([dir[0] + r.n() * 1.3, dir[1] + r.n() * 1.3, r.n() * .4]); tree(wood, twigs, buds, r, p, d, len * .5, w * .4, Math.max(0, depth - 3), o, u + (1 - u) * .3); }
}
function blossom(bed, r, at, size, ord) { const f = head(at, r.r(-.9, .5), r.r(-1.2, 1.2), .012, r() * TAU); for (let k = 0; k < 3; k++) petal(bed, f, k * TAU / 3 + r.n() * .2, { len: size * r.r(.85, 1.1), wid: size * .47, open: .62 + r.n() * .2, curve: .35, cup: .9, ruffle: .04, waves: 5, shape: 'leaf', col: BRACT, vein: 7, thin: 1.1, gloss: .05, sheen: .5, vary: .04, hue: 5, shade: .55, ord, shut: .06 }); bed.put({ mode: BEAD, at: f.up(size * .36), A: f.A, D: f.u, len: size * .1, wid: size * .07, col: WILD[0], ord, sway: f.sway, phase: f.phase }); }

// returns beds from front to back, so the garden can wake up one row at a time
export function garden(aspect, { full = 1, seed = 11 } = {}) {
  const r = rng(seed), beds = [], W = aspect * 1.06, tall = aspect < .8; const bed = lod => { const b = new Bed(seed + beds.length); b.lod = lod; beds.push(b); return b; };
  const put = (b, species, x, z, h, size, o = {}) => plant(b, { species, x: x * W * (1 + Math.max(0, -z) * .16), y: ground(x * W, z), z, h, size, seed: Math.floor(r() * 1e6), tilt: r.r(.15, .5), yaw: r.n() * .7 - x * .35, toward: r.r(0, .12), leaves: b.lod === 'fine' ? 4 : 2, heads: 5, ...o });
  // the ones you have met, near enough to touch
  const A = bed('fine'), k = tall ? .72 : 1;
  const near = tall
    ? [['surajmukhi', -.62, -.2, 1.16, .3], ['gulab', -.66, .42, .66, .28], ['genda', .1, .55, .44, .24], ['nargis', .7, .3, .82, .25], ['motia', -.2, .1, .98, .3], ['kanwal', .74, .62, .4, .27]]
    : [['gulab', -.79, .35, 1.0, .33], ['genda', -.5, .6, .6, .25], ['gulab', -.99, -.1, 1.36, .25], ['nargis', .5, .5, .72, .25], ['motia', .72, .2, 1.05, .33], ['genda', .93, .55, .62, .25], ['nargis', .34, .2, .56, .2], ['lala', -.27, .45, .5, .22], ['kanwal', .13, .62, .42, .23], ['genda', -.68, .8, .34, .2], ['surajmukhi', -.55, -.25, 1.2, .3]];
  near.forEach(([s, x, z, h, sz], i) => { A.now = [i / near.length * .4, .6 + i / near.length * .4]; put(A, s, x, z, h, sz); }); A.now = [.1, .8];
  // the crowd behind them
  const B = bed('mid'), kinds = ['lala', 'genda', 'surajmukhi', 'nargis', 'gulab', 'motia', 'lala', 'genda']; const n = Math.round((tall ? 10 : 20) * full);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = ((i * .618034) % 1) * 2.1 - 1.05, z = -.5 - t * 2.4, side = Math.abs(x); put(B, kinds[i % 8], x, z, lerp(.42, .95, side ** 1.5) * r.r(.8, 1.15), r.r(.2, .27) * k, { leaves: 2, heads: 3 }); }
  // far away they are only colour
  const C = bed('low'), m = Math.round(70 * full); for (let i = 0; i < m; i++) { const z = -3 - 5 * r(), x = r.r(-1.2, 1.2) * W * (1 - z * .17), y = ground(x, z), h = r.r(.18, .5), top = [x + r.n() * .05, y + h, z], f = head(top, r.r(.3, 1), r.n(), .02, r() * TAU), c = r.pick([[[.5, .2, 28], [.58, .22, 30], [.66, .2, 34]], [[.7, .17, 60], [.8, .17, 74], [.86, .15, 85]], [[.55, .19, 8], [.68, .17, 4], [.8, .1, 0]], WILD[0], WILD[3]]);
    stem(C, [x, y - .05, z], top, .012, r.n() * .3 || .1, G2, { sway: -.02, phase: f.phase }); const N = 9; for (let j = 0; j < N; j++) petal(C, f, j * GOLDEN, { len: r.r(.1, .15), wid: .07, open: lerp(.3, 1.3, j / N), curve: .3, cup: .8, shape: 'heart', col: c, thin: .9, shade: .5, ord: .7 }); }
  // small flowers in the grass
  const D = bed('low'), w = Math.round((tall ? 90 : 190) * full); for (let i = 0; i < w; i++) { const z = .85 - 3.2 * r() ** .8, x = r.r(-1.15, 1.15) * W * (1 - Math.min(0, z) * .16), y = ground(x, z), h = r.r(.08, .24), top = [x + r.n() * .04, y + h, z], f = head(top, r.r(.5, 1.3), r.n(), .015, r() * TAU), c = WILD[Math.floor((x / W * 1.7 + 4 + r()) % 4)], S = r.r(.026, .04); stem(D, [x, y, z], top, .004, r.n() * .5 || .1, G2, { sway: -.015, phase: f.phase }); for (let j = 0; j < 6; j++) petal(D, f, j * TAU / 6, { len: S, wid: S * .42, open: 1.3, curve: .1, cup: .5, shape: 'round', col: c, thin: .7, shade: .8, ord: .8 }); bed; D.put({ mode: BEAD, at: f.up(.002), A: f.A, D: f.u, len: S * .3, wid: S * .27, col: WILD[1], ord: .85, sway: f.sway, phase: f.phase }); }
  // grass
  const E = bed('low'), g = Math.round((tall ? 1100 : 2300) * full); for (let i = 0; i < g; i++) { const z = 1.05 - 5.5 * r() ** 1.25, x = r.r(-1.15, 1.15) * W * (1 - Math.min(0, z) * .16), y = ground(x, z) - .02, a = r() * TAU, near = clamp(1 - (1.05 - z) / 5); E.put({ at: [x, y, z], A: norm([r.n() * .3, 1, r.n() * .25]), D: [Math.cos(a), 0, Math.sin(a)], len: r.r(.12, .34) * lerp(.7, 1.05, near), wid: r.r(.007, .013) * lerp(2.2, 1, near), open: 0, curve: r.r(.3, 1.5), cup: .8, shape: 'blade', col: r() < .5 ? G2 : G3, vary: .06, hue: 9, thin: 1, gloss: .25, sheen: .4, shade: .35, ord: r(), shut: 1, sway: -.035, phase: x * 2.2 + z, flutter: .01 }); }
  // lotus leaves on the wet side, bougainvillea over the wall
  const F = bed('mid'); const lx = tall ? [.62, .95, .3] : [.02, .2, -.1, .3]; lx.forEach((x, i) => lotusLeaf(F, r, x * W, .35 - i * .22, r.r(.18, .34), r.r(.15, .21) * (tall ? .8 : 1)));
  const T = bed('mid'), Tw = bed('low'), Bl = bed('low'), o = { depth: tall ? 6 : 7, pull: tall ? [.35, .1, 0] : [.8, -.05, 0], tips: [] };
  tree(T, Tw, Bl, r, [-W * (tall ? 1.02 : .97), -1.05, -.35], norm([tall ? .05 : .07, 1, 0]), tall ? .62 : .66, tall ? .04 : .052, o.depth, o);
  o.tips.filter(() => r() < (tall ? .5 : .55)).slice(0, Math.round(120 * full)).forEach(([p, , u]) => blossom(Bl, r, add(p, [r.n() * .02, r.n() * .02, .02]), r.r(.036, .056), clamp(.2 + u * .75)));
  for (const b of [C, D, E, Tw, Bl]) b.flat = true; T.tips = o.tips.length;
  return { near: A, crowd: B, far: C, wild: D, grass: E, edge: F, tree: T, twigs: Tw, blossom: Bl };
}
