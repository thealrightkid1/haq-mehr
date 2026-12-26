// scene.js: a field beside a river at night. The sky and water are a painting that keeps being painted; everything in front of them is planted.
import { Bed, plant, FLOWERS, head, petal, stem, leaf, rng, lerp, clamp, add, norm, cross, GREEN, GOLDEN, TAU, TUBE, BEAD } from './flora.js';

export const DARK = { key: [-.55, .75, .62], keyC: [2.15, 1.98, 1.78], rim: [.75, .35, -.7], rimC: [1.3, 1.15, 1.45], sky: [.2, .19, .25], gnd: [.1, .065, .07], fogC: [.02, .016, .02], fog: 0, expo: .92, focus: 5.2, blur: 0, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .3, vig: .6, codeC: [.98, .8, .72], scale: .55 };
export const NIGHT = { key: [-.3, .78, .66], keyC: [2.4, 2.42, 2.5], rim: [.6, .55, -.7], rimC: [3.1, 2.7, 1.7], sky: [.13, .17, .27], gnd: [.02, .035, .04], fogC: [.008, .02, .05], fog: .13, expo: .9, focus: 5.2, blur: .05, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .42, vig: .45, codeC: [.93, 1, .45], scale: .55 };
export function mixLook(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => lerp(x, b[k][i], t)) : lerp(a[k], b[k], t); return o; }

// the sky is painted, stroke by stroke, the way a man in Arles did it beside the river: every stroke asks the wind which way to lie down.
const PAINT = `
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
const int NS=15; const vec4 ST[15]=vec4[15](vec4(-.13,.8,.062,1.),vec4(-.035,.845,.07,-1.),vec4(.05,.79,.058,1.),vec4(.115,.7,.066,-1.),vec4(.09,.585,.055,1.),vec4(.2,.55,.06,-1.),vec4(.235,.68,.066,1.),
  vec4(-.44,.9,.06,-1.),vec4(-.3,.66,.05,1.),vec4(-.4,.42,.045,-1.),vec4(-.24,.93,.045,1.),vec4(.45,.36,.05,1.),vec4(.02,.36,.04,-1.),vec4(.17,.93,.05,1.),vec4(-.17,.5,.045,-1.));
vec2 MO(){ return vec2(.32*uAsp,mix(uHor,1.,.66)); } float MR(){ return mix(.066,.092,clamp(uAsp-.6,0.,1.)); }
vec3 VX(int i){ return i==0?vec3(-.17*uAsp,mix(uHor,1.,.42),.21):i==1?vec3(.12*uAsp,mix(uHor,1.,.24),.14):vec3(-.42*uAsp,mix(uHor,1.,.66),.15); }
vec4 star(int i){ vec4 s=ST[i]; return vec4(s.x*uAsp,mix(uHor,1.,s.y),s.z*mix(.75,1.05,clamp(uAsp-.6,0.,1.)),s.w); }
vec2 rot(vec2 v){ return vec2(-v.y,v.x); }
vec2 flow(vec2 q){ if(q.y<uHor) return q.y<uHor-.17 ? normalize(vec2(1.,.35*sin(q.x*5.))) : normalize(vec2(1.,.05*sin(q.x*22.+q.y*90.)));
  vec2 v=vec2(1.,.42*sin(q.x*4.2+q.y*5.)+.2*sin(q.x*9.-q.y*7.)); v*=.6;
  for(int i=0;i<3;i++){ vec3 c=VX(i); vec2 d=q-c.xy; float l=length(d), w=exp(-pow(l/c.z,3.)); v=mix(v,(rot(d)*(i==1?-1.:1.)-d*.32)/max(l,1e-4),w); }
  for(int i=0;i<NS;i++){ vec4 c=star(i); vec2 d=q-c.xy; float l=length(d), w=exp(-pow(l/(c.z*1.05),4.)); v=mix(v,l<c.z*.24?d/max(l,1e-4):rot(d)*c.w/max(l,1e-4),w); }
  vec2 d=q-MO(); float l=length(d), w=exp(-pow(l/(MR()*2.5),4.)); v=mix(v,rot(d)/max(l,1e-4),w); return normalize(v+1e-4); }
// town lights along the far bank; each one lets a long gold ribbon down into the river
float LX(int i){ float f=float(i); return ((f+.5)/11.-.5+(h1(f+3.)-.5)*.055)*uAsp; }
float crescent(vec2 q){ vec2 d=(q-MO())/MR(); return min(1.-length(d),length(d-vec2(-.4,.22))-.84); }
vec3 colour(vec2 q,float a,float b,out float fine){ fine=0.; float H=uHor; vec3 c;
  if(q.y>H){ float t=(q.y-H)/(1.-H); c=mix(vec3(.2,.43,.55),vec3(.1,.24,.53),smoothstep(0.,.3,t)); c=mix(c,vec3(.035,.085,.27),smoothstep(.25,1.,t)); c=mix(c,a<.16?vec3(.03,.06,.2):a<.3?vec3(.13,.36,.6):a<.4?vec3(.1,.38,.45):a<.46?vec3(.36,.38,.66):c,.62);
    for(int i=0;i<3;i++){ vec3 v=VX(i); vec2 d=q-v.xy; float l=length(d),w=exp(-pow(l/v.z,3.)), arm=.5+.5*cos((atan(d.y,d.x)*(i==1?-1.:1.)+log(l+.004)*3.1)*2.); vec3 k=mix(vec3(.07,.17,.45),vec3(.66,.8,.86),smoothstep(.45,.95,arm)); k=mix(k,vec3(.93,.9,.62),smoothstep(.93,1.,arm)*step(b,.4)+smoothstep(.2,.03,l/v.z)); c=mix(c,k,w*(.72+.28*b)); }
    for(int i=0;i<NS;i++){ vec4 s=star(i); float pulse=1.+.09*sin(uTime*.9+float(i)*2.1), l=length(q-s.xy)/(s.z*pulse); if(l<1.25){ vec3 k=l<.2?vec3(1.,.985,.84):l<.43?mix(vec3(1.,.9,.42),vec3(.98,.78,.2),a):l<.7?mix(vec3(.72,.8,.46),vec3(.93,.87,.5),a):mix(vec3(.3,.56,.62),vec3(.5,.7,.68),a); c=mix(c,k,smoothstep(1.2,.72,l)*(l>.7?.75*step(b,.75):1.)); fine=max(fine,smoothstep(1.,.5,l)); } }
    float l=length(q-MO())/MR(), g=smoothstep(3.1,.9,l), ring=.5+.5*cos(l*8.5-uTime*.35); vec3 k=mix(vec3(.24,.5,.56),vec3(.95,.86,.42),clamp(ring*.6+smoothstep(2.,1.,l)*.55+(a-.5)*.3,0.,1.)); c=mix(c,k,g*.88); if(crescent(q)>0.){ c=mix(vec3(1.,.8,.2),vec3(1.,.95,.62),a); fine=1.; } else if(l<1.08){ c=mix(vec3(.16,.34,.47),vec3(.3,.5,.52),a); fine=1.; }
    float bank=H+.012+.012*sin(q.x*7.+1.)+.007*sin(q.x*23.); if(q.y<bank){ c=mix(vec3(.02,.05,.13),vec3(.07,.13,.25),a*a); fine=max(fine,.4); }
    for(int i=0;i<11;i++){ vec2 d=(q-vec2(LX(i),H+.017))/vec2(.0115,.0125); float m=length(d); if(m<1.5){ c=mix(vec3(1.,.93,.6),vec3(.98,.63,.14),smoothstep(.3,1.4,m)); fine=1.; } }
  } else { float e=(H-q.y)/.17; c=mix(vec3(.13,.32,.5),vec3(.035,.1,.27),clamp(e,0.,1.)); c=mix(c,a<.25?vec3(.03,.07,.21):a<.42?vec3(.12,.4,.5):a<.5?vec3(.32,.36,.62):c,.6);
    for(int i=0;i<11;i++){ float x=LX(i)+.004*sin(q.y*160.+uTime*1.3+float(i)), w=.008+.02*e, m=abs(q.x-x)/w; float on=smoothstep(1.25,.4,m)*step(.12+.4*e,b)*smoothstep(1.35,.6,e*(.8+.5*h1(float(i)+9.))); c=mix(c,mix(vec3(.99,.6,.13),vec3(1.,.9,.5),a),on); fine=max(fine,on); }
    float m=abs(q.x-MO().x+.012*sin(q.y*90.+uTime))/(.035+.055*e), on=smoothstep(1.2,.2,m)*step(.2+.25*e,b); c=mix(c,mix(vec3(.98,.82,.35),vec3(.9,.95,.75),a),on*.95); fine=max(fine,on);
    if(e>.94){ float g=(e-.94); c=mix(vec3(.045,.12,.1),vec3(.1,.21,.13),a); c=mix(c,vec3(.02,.05,.07),clamp(g*.8,0.,1.)*.7); if(b>.93) c=mix(vec3(.86,.75,.24),vec3(.85,.35,.42),a); } }
  return c; }`;
export const SKY = {
  strokes: 17000,
  under: `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uHor,uAsp,uTime; ${PAINT}
void main(){ float f; vec3 c=colour(vec2((p.x-.5)*uAsp,p.y),.5,.6,f); o=vec4(c*mix(.72,.97,f),1.); }`,
  vert: `#version 300 es
precision highp float; uniform float uTime,uAsp,uHor,uN; out vec2 vU; flat out vec4 vC; flat out vec2 vR; ${PAINT}
void main(){ float id=float(gl_InstanceID), f=id/uN; int lay=f<.3?0:f<.72?1:2; float a=h1(id+.5),b=h1(id*1.7+7.),c0=h1(id*2.3+13.),d0=h1(id*3.1+29.);
  float ox=max(uAsp,.6); vec2 q=vec2((h1(id*.731+3.)-.5)*(uAsp+.1),h1(id*1.137+11.)*1.04-.02); if(lay==1&&d0<.35) q.y=uHor-.18+.2*h1(id*4.1);
  if(lay==2){ int k=int(floor(a*float(NS+12))); float r=sqrt(b),t=c0*6.283; if(k<NS){ vec4 s=star(k); q=s.xy+vec2(cos(t),sin(t))*r*s.z; } else if(k<NS+4) q=MO()+vec2(cos(t),sin(t))*r*MR()*(k<NS+3?1.05:2.6); else { int j=int(floor(d0*11.)); q=vec2(LX(j)+(c0-.5)*.05,uHor+.026-.17*b*b); if(k>NS+9) q=vec2(MO().x+(c0-.5)*.16,uHor-.16*b); } }
  // each stroke creeps along the current, dries, and is painted again
  float life=fract(uTime*.05*(.6+.8*d0)+c0), fade=smoothstep(0.,.16,life)*smoothstep(1.,.84,life); vec2 dr=flow(q); q+=dr*(life-.5)*(q.y<uHor?.012:.03);
  float fine; vec3 c=colour(q,h1(id*5.3+1.),h1(id*7.7+2.),fine); if(lay==2&&fine<.05) fade=0.; if(crescent(q)>-.03&&lay<2) fade=0.;
  float len=(lay==0?.062:lay==1?.04:.026)*mix(1.,.5,fine)*(.7+.6*b), wid=(lay==0?.0088:lay==1?.0056:.0042)*mix(1.,.72,fine)*(.75+.5*d0); if(q.y<uHor){ len*=q.y<uHor-.16?.8:.62; wid*=.72; }
  int v=gl_VertexID; float s=float(v/2)/6., side=float(v%2)*2.-1.; vec2 P=q; float go=(s-.5)*len; vec2 D=flow(P); for(int i=0;i<3;i++){ P+=D*go/3.; D=flow(P); }
  P+=vec2(-D.y,D.x)*side*wid; vU=vec2(s,side); vC=vec4(c,fade); vR=vec2(a*50.+c0*9.,len/wid); gl_Position=vec4(P.x/uAsp*2.,P.y*2.-1.,0.,1.); if(fade<.01) gl_Position=vec4(3.); }`,
  frag: `#version 300 es
precision highp float; in vec2 vU; flat in vec4 vC; flat in vec2 vR; out vec4 o; float h(float n){ return fract(sin(n)*43758.5453); } float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
float ht(float v,float u){ return n1(v*5.+vR.x)*.6+n1(v*11.+vR.x*3.+u*.7)*.4; }
void main(){ float u=vU.x,v=vU.y; float end=.5-abs(u-.5), br=ht(v,u); float a=smoothstep(1.,.8,abs(v)+.25*(1.-smoothstep(0.,.16,end)))*smoothstep(0.,.07+.1*br,end)*smoothstep(.04,.3,br+.5-u*.35); float dh=ht(v+.12,u)-ht(v-.12,u);
  vec3 c=vC.rgb*(1.+dh*.85+(br-.5)*.24); c+=smoothstep(.22,.5,dh)*.07; a*=vC.a; o=vec4(c*a,a); }`,
};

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

// a hand-tied bouquet: every head sits a golden angle from the last, on a dome, because she would notice if it didn't
export function bouquet(tall = false) {
  const bed = new Bed(12), r = rng(41), tie = [0, -.52, .02], C = [0, .25, 0], R = .56, ax = norm([.03, .62, .8]), X = norm(cross([0, 1, 0], ax)), Y = cross(ax, X);
  const mix = ['gulab', 'nargis', 'gulab', 'motia', 'genda', 'surajmukhi', 'lala', 'gulab', 'genda', 'nargis', 'kanwal', 'motia', 'gulab', 'lala', 'genda', 'gulab', 'nargis', 'motia', 'surajmukhi', 'gulab', 'lala', 'genda', 'nargis'], S = { gulab: .235, genda: .2, nargis: .2, motia: .25, surajmukhi: .24, lala: .205, kanwal: .22 };
  const on = (t, a) => { const th = Math.acos(1 - t * 1.02), s = Math.sin(th); return add(add(add([0, 0, 0], ax, Math.cos(th)), X, s * Math.cos(a)), Y, s * Math.sin(a)); };
  mix.forEach((sp, i) => { const t = (i + .35) / mix.length, d = on(t, i * GOLDEN + .5), p = add(C, d, R * r.r(.95, 1.08)), H = p[1] - tie[1]; if (H < .22) return; bed.heads = (bed.heads || 0) + 1; bed.now = [.12 + t * .5, .5 + t * .42];
    plant(bed, { species: sp, x: tie[0], y: tie[1], z: tie[2], h: H, lean: (p[0] - tie[0]) / H, toward: (p[2] - tie[2]) / H, size: S[sp] * (i ? 1 : 1.25), tilt: Math.asin(clamp(d[1] * .8 + .05, -.3, 1)), yaw: Math.atan2(d[0], d[2]), seed: 90 + i, leaves: 1, heads: 3, sway: .008 }); });
  // leaves and small white stars in the gaps
  for (let i = 0; i < 60; i++) { const t = .06 + .94 * i / 60, d = on(t, i * GOLDEN + 1.7), p = add(C, d, R * r.r(.72, .86)); bed.now = [.05, .5]; leaf(bed, p, add(d, [0, .15, 0], 1), [d[0] * .2, .8, .6], r.r(.24, .4), r.r(.07, .11), i % 3 ? GREEN.rose : GREEN.silver, { curve: r.r(.4, 1.1), vein: 8 }); }
  for (let i = 0; i < 46; i++) { const d = on(.1 + .9 * r(), r() * TAU), p = add(C, d, R * r.r(1.08, 1.24)), f = head(p, Math.asin(clamp(d[1], -1, 1)) + r.n() * .4, Math.atan2(d[0], d[2]) + r.n() * .5, .012, r() * TAU); bed.now = [.55, 1]; stem(bed, add(C, d, R * .7), p, .0035, r.n() * .5 || .1, GREEN.silver, { sway: -.012 });
    for (let k = 0; k < 6; k++) petal(bed, f, k * TAU / 6, { len: .034, wid: .013, open: 1.15, curve: .2, cup: .6, shape: 'round', col: [[.9, .03, 110], [.97, .01, 100], [.99, .005, 100]], thin: .8, ord: .7 }); bed.put({ mode: BEAD, at: f.up(.003), A: f.A, D: f.u, len: .008, wid: .008, col: [[.78, .16, 88], [.86, .16, 92], [.9, .14, 95]], ord: .9, sway: f.sway, phase: f.phase }); }
  // cut stems under the tie, then black paper and one loud ribbon
  bed.now = [0, .3]; for (let i = 0; i < 15; i++) { const a = i * GOLDEN, q = .035 * Math.sqrt(i / 3); stem(bed, [tie[0] - Math.cos(a) * (q * 2.2 + .015), tie[1] - .4 - r() * .07, tie[2] + Math.sin(a) * q * 1.6], [tie[0] + Math.cos(a) * q * .5, tie[1] + .06, tie[2] + Math.sin(a) * q * .5], .013, .12, i % 3 ? GREEN.rose : GREEN.spring, { taper: 0, sway: 0 }); }
  const paper = [[.6, .012, 95], [.72, .014, 95], [.84, .014, 95]], K = 9; for (let i = 0; i < K; i++) { const a = i * TAU / K + .2, back = Math.sin(a) < -.1; petal(bed, { at: [tie[0], tie[1] - .06, tie[2]], A: norm([0, 1, .1]), dir: z => [Math.cos(z), 0, Math.sin(z)], sway: 0, phase: 0 }, a, { len: back ? 1.0 : .6, wid: .3, open: back ? .5 : .62, curve: back ? -.1 : .18, cup: .9, ruffle: .035, waves: 5, shape: 'spoon', col: paper, vein: 3, gloss: .5, sheen: .9, thin: .1, shade: .5, vary: .015, ord: .1 + .1 * (i % 3), shut: .5, flutter: 0 }); }
  const ink = [[.86, .2, 118], [.93, .225, 118], [.95, .2, 118]], knot = { at: [tie[0], tie[1] - .02, tie[2] + .11], A: [0, 0, 1], dir: z => [Math.cos(z), Math.sin(z), 0], sway: 0, phase: 0 };
  for (const [z, len, cu] of [[.35, .3, 2.6], [2.8, .3, 2.6], [.05, .24, 2.9], [3.1, .24, 2.9]]) petal(bed, knot, z, { len, wid: .036, open: 1.1, curve: cu, cup: .3, shape: 'strap', col: ink, gloss: .5, thin: .5, shade: .7, ord: .95, flutter: 0 });
  for (const z of [-1.3, -1.85]) petal(bed, knot, z, { len: .4, wid: .034, open: 1.45, curve: .25, cup: .3, ruffle: .05, waves: 3, shape: 'strap', col: ink, gloss: .5, thin: .5, shade: .8, ord: .97, flutter: .02 });
  bed.put({ mode: BEAD, at: knot.at, A: [0, 0, 1], D: [1, 0, 0], len: .035, wid: .04, col: ink, ord: .9 }); return bed;
}
