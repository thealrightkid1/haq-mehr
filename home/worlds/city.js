// city.js: a city at night, printed like a survey sheet. Every memory is a building with its lights on; the wire ones are lots nobody has built on yet.
import { TAU, clamp, lerp, smooth, h01, ease, typeIndex, inks, program, QUAD, NOISE, Sheet, seatingOrder, guard } from './lib-a.js';

const PITCH = 3.8, STREET = .8;
const VIEWS = { above: { p: .86, d: 1.52, fov: 62, ty: .4 }, down: { p: 1.5607, d: 1.04, fov: 88, ty: 0 }, skyline: { p: .07, d: 2.05, fov: 34, ty: 4.1 }, plan: { p: 1.5607, d: 12.5, fov: 8, ty: 0 } };
// ten ways to build: tiers as [width, depth, from, to] in shares of the lot and of the height
const BUILDS = [
  [[.92, .92, 0, .42], [.68, .68, .42, .74], [.42, .42, .74, 1]],
  [[.94, .94, 0, .16], [.36, .84, .16, 1, -.26], [.36, .84, .16, .84, .26]],
  [[.6, .6, 0, .5], [.34, .34, .5, .78], [.1, .1, .78, 1.28]],
  [[.74, .74, 0, .8], [.88, .88, .8, .93], [.06, .06, .93, 1.2]],
  [[.98, .98, 0, .34], [.8, .8, .34, .5], [.56, .56, .5, .62], [.3, .3, .62, .72]],
  [[.98, .4, 0, 1]],
  [[.98, .98, 0, .2], [.8, .8, .2, .4], [.62, .62, .4, .6], [.44, .44, .6, .8], [.26, .26, .8, 1]],
  [[.62, .62, 0, .5], [.44, .3, .5, .6]],
  [[.8, .8, 0, 1]],
  [[.5, .5, 0, .3], [.98, .16, .3, 1]],
];
const TALL = [1, .95, 1.1, 1.15, .72, 1, .85, .5, .9, .8];

const CAM = `uniform vec2 uRes;uniform vec3 uEye,uF,uR,uU;uniform vec4 uLens;// tan, aspect, near, far
vec4 proj(vec3 w){vec3 d=w-uEye;float z=dot(d,uF);return vec4(dot(d,uR)/(uLens.x*uLens.y),dot(d,uU)/uLens.x,(z*(uLens.w+uLens.z)-2.*uLens.w*uLens.z)/(uLens.w-uLens.z),z);}`;
const INKS = `uniform vec3 uGround,uInk,uLoud;uniform float uDpr,uFog0,uFog1,uDim,uHorizon,uLight;
float dots(vec2 px,float v,float s){vec2 q=mat2(.7071,-.7071,.7071,.7071)*px/s;vec2 f=fract(q)-.5;float r=length(f);float t=sqrt(clamp(v,0.,1.))*.72;return (1.-smoothstep(t-.7/s,t+.7/s,r))*smoothstep(.02,.07,v);}
float ln(float x,float w,float px){return 1.-smoothstep(w*.5,w*.5+1.,abs(x)/px);}`;
const BOX_V = `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in vec4 e;${CAM}
out vec3 vW;out vec2 vUV;flat out vec2 vS;flat out vec4 vE;flat out vec3 vC;flat out vec4 vB;flat out int vF;
const vec2 Q[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){int f=gl_VertexID/6;vec2 q=Q[gl_VertexID%6];vec3 p;vec2 s;float w=a.z,d=a.w,h=b.y;
 if(f==0){p=vec3(q.x-.5,q.y,.5);s=vec2(w,h);}else if(f==1){p=vec3(.5,q.y,.5-q.x);s=vec2(d,h);}else if(f==2){p=vec3(.5-q.x,q.y,-.5);s=vec2(w,h);}else if(f==3){p=vec3(-.5,q.y,q.x-.5);s=vec2(d,h);}else{p=vec3(q.x-.5,1.,.5-q.y);s=vec2(w,d);}
 p*=vec3(w,h,d);float k=cos(b.z),n=sin(b.z);p=vec3(k*p.x+n*p.z,p.y,-n*p.x+k*p.z);vW=p+vec3(a.x,b.x,a.y);vUV=q*s;vS=s;vE=e;vC=c.rgb;vB=vec4(b.x,c.w,b.w,h);vF=f;gl_Position=proj(vW);}`;
// e: lit share, lift, solid (1 memory, 0 empty lot, 2 beam), night offset
const BOX_F = `in vec3 vW;in vec2 vUV;flat in vec2 vS;flat in vec4 vE;flat in vec3 vC;flat in vec4 vB;flat in int vF;uniform vec3 uEye;uniform float uT;${INKS}${NOISE}out vec4 o;
void main(){if(vE.z>1.5){o=vec4(uLoud,1.);return;}
 float dist=length(vW-uEye),fog=smoothstep(uFog0,uFog1,dist);vec2 fw=fwidth(vUV)+1e-5;vec2 ed=min(vUV,vS-vUV)/fw;float e=min(ed.x,ed.y);float solid=vE.z;
 float edge=1.-smoothstep(.45*uDpr,1.25*uDpr,e);float y=vW.y;float px=max(fw.x,fw.y);
 vec3 col=uGround;float tone=0.;float win=0.;
 if(vF<4){float side=vF==0?.60:vF==1?.16:vF==2?.08:.95;
  // light comes up from the street and gives out before the roof
  tone=side*(.60*exp(-y*.75)+.05)*(.6+.6*vn(vW.xz*3.+y*2.));
  if(solid>.5){vec2 n=max(vec2(1.),floor(vS/vec2(.135,.19)));vec2 q0=fwidth(vUV/vS*n);vec2 lv=exp2(max(vec2(0.),ceil(log2(max(q0,vec2(1e-4))/.42))));n=max(vec2(1.),floor(n/lv));float far=clamp(max(lv.x,lv.y)-1.,0.,1.);vec2 q=vUV/vS*n;vec2 id=floor(q),f=fract(q);vec2 fq=fwidth(q);float lod=smoothstep(1.1,.6,max(fq.x,fq.y));
   float r=h1(id+vec2(vB.z*91.7+float(vF)*13.,vB.x*31.));float flick=step(.985,r)*step(.5,fract(uT*.13+r*77.));float on=step(r,vE.x*mix(1.,.62,far))*(1.-flick);on=max(on,vE.y);
   vec2 m=smoothstep(vec2(.17),vec2(.17)+fq,f)*smoothstep(vec2(.17),vec2(.17)+fq,1.-f);float pane=m.x*m.y;float bar=1.-.55*step(abs(f.x-.5),.06)*(1.-far);
   float shade=.62+.38*h1(id+7.);win=mix(vE.x*.26,on*pane*bar*shade,lod);tone=max(tone*.8,.09*(1.-pane)*lod*side);if(on<.5)tone+=.05*pane*lod;}
  else{tone*=.42;float fl=abs(fract(vUV.y/.38)-.5)*.38/fw.y;edge=max(edge,(1.-smoothstep(.2,1.1,(.19*0.+fl)))*.0);}
 }else{tone=solid>.5?.05:.02;// a roof: parapet, and the draughtsman's diagonals on lots that are only drawn
  float par=min(ed.x*fw.x,ed.y*fw.y);float pr=1.-smoothstep(.4*uDpr,1.2*uDpr,abs(par-.06)/px);if(solid>.5){edge=max(edge,pr*.55);vec2 u=vUV/vS;float hh=step(.5,fract((vUV.x+vUV.y)*9.));tone=.06+.16*hh*smoothstep(.09,.03,px);win=vE.y*.55;}
  else{vec2 u=vUV/vS;float dg=min(abs(u.x-u.y),abs(u.x+u.y-1.))*min(vS.x,vS.y)/px*.7;edge=max(edge,(1.-smoothstep(.4*uDpr,1.2*uDpr,dg))*.45);}}
 float haze=fog*.10*uHorizon;tone=mix(tone,haze,fog);
 float pr=dots(gl_FragCoord.xy,tone*(1.-uDim*.75),3.*uDpr);col=mix(col,mix(uGround,mix(uInk,vC,solid*.75),.93),pr*.82);
 float big=min(vS.x/fw.x,vS.y/fw.y)/uDpr;float es=(solid>.5?mix(.16,.95,smoothstep(5.,34.,big)):.34)*(1.-fog)*(1.-uDim*(solid>.5&&vE.y<.5?.72:.55));if(vE.y>.01)es=mix(es,1.,vE.y);col=mix(col,mix(uGround,mix(uInk,vC,solid>.5?.7:0.),es),edge);
 col=mix(col,vC,clamp(win*(1.-fog*.9)*(1.-uDim*(1.-vE.y)*.8),0.,1.)*(1.-edge*.7));
 o=vec4(col,1.);}`;
const GROUND_V = `${CAM}out vec3 vW;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vW=vec3(q.x*90.,0.,q.y*90.);gl_Position=proj(vW);}`;
const GROUND_F = `in vec3 vW;uniform vec3 uEye;uniform float uSpiral,uGrid;uniform vec3 uMark;${INKS}${NOISE}out vec4 o;
void main(){vec2 p=vW.xz;vec2 fw=fwidth(p)+1e-5;float px=max(fw.x,fw.y);float dist=length(vW-uEye),fog=smoothstep(uFog0,uFog1*1.1,dist);float r=length(p);
 float l=0.,st=0.;vec2 b=mod(p+${(PITCH / 2).toFixed(2)},${PITCH})-${(PITCH / 2).toFixed(2)};vec2 fx=fwidth(p)*uDpr;
 vec2 gd=abs(b)/fw;
 if(uSpiral<.5){vec2 c=abs(b);float inS=1.-step(${(STREET / 2).toFixed(2)},min(c.x,c.y));st=inS;
  vec2 k=abs(c-${(STREET / 2).toFixed(2)})/fw;float cut=step(${(STREET / 2).toFixed(2)}-.01,max(c.x,c.y));if(c.y>${(STREET / 2).toFixed(2)}-.01)l=max(l,1.-smoothstep(.4*uDpr,1.2*uDpr,k.x));if(c.x>${(STREET / 2).toFixed(2)}-.01)l=max(l,1.-smoothstep(.4*uDpr,1.2*uDpr,k.y));l*=.5;
  float da=step(.5,fract(p.y*2.5)),db=step(.5,fract(p.x*2.5));l=max(l,max((1.-smoothstep(.3*uDpr,1.1*uDpr,gd.x))*da*step(${(STREET / 2).toFixed(2)},c.y),(1.-smoothstep(.3*uDpr,1.1*uDpr,gd.y))*db*step(${(STREET / 2).toFixed(2)},c.x))*.42);
 }else{float a=atan(p.y,p.x);float w=log(max(r,.05))/.42-a/6.28318;float fr=abs(fract(w+.5)-.5)*.42*r/px;l=max(l,(1.-smoothstep(.5*uDpr,1.4*uDpr,fr))*.75);st=.55*exp(-abs(fract(w+.5)-.5)*5.);}
 // the surveyor's wire: a fine square mesh over everything, and three measured circles
 vec2 g=abs(fract(p/${(PITCH / 4).toFixed(3)}+.5)-.5)*${(PITCH / 4).toFixed(3)}/fw;float mesh=(1.-smoothstep(.3*uDpr,1.1*uDpr,min(g.x,g.y)))*smoothstep(.30,.10,px)*uGrid;l=max(l,mesh*.22);
 float an=atan(p.y,p.x);for(int i=0;i<3;i++){float R=5.7+float(i)*5.7;float d=abs(r-R)/px;l=max(l,(1.-smoothstep(.4*uDpr,1.2*uDpr,d))*step(.35,fract(an*R*1.2))*.6*uGrid);float tk=step(abs(r-R),.22)*(1.-smoothstep(.5*uDpr,1.3*uDpr,abs(fract(an/6.28318*72.+.5)-.5)/72.*6.28318*r/px));l=max(l,tk*.6*uGrid);}
 float n0=fbm(p*.55+4.);float tone=st*(.03+.46*smoothstep(.34,.72,n0))*smoothstep(24.,3.,r)+.012;
 float md=length(p-uMark.xy);tone+=uMark.z*.7*exp(-md*1.6);
 tone=mix(tone,.10*uHorizon,fog);float pr=dots(gl_FragCoord.xy,tone*(1.-uDim*.6),3.*uDpr);
 vec3 c=mix(uGround,mix(uGround,uInk,.93),pr*.8);c=mix(c,mix(uGround,uInk,.85),l*(1.-fog)*(1.-uDim*.6));
 float ring=0.;for(int i=0;i<3;i++){float R=.75+float(i)*.32;ring=max(ring,1.-smoothstep(.6*uDpr,1.5*uDpr,abs(md-R)/px));}c=mix(c,uLoud,ring*uMark.z);o=vec4(c,1.);}`;
// the sky behind the skyline: one enormous printed moon, wound like a spring
const SKY_F = `uniform vec2 uRes;uniform vec4 uMoon;uniform float uHz,uT;${INKS}${NOISE}out vec4 o;
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);float e=(uHz-px.y)/uRes.y;vec2 d=(px-uMoon.xy)/uMoon.z;float r=length(d);
 float tone=.24*exp(-max(e,0.)*5.)*uHorizon*(.5+fbm(vec2(px.x/uRes.x*3.,e*9.)))+.10*exp(-max(r-1.,0.)*2.2)*uHorizon;
 vec3 c=mix(uGround,mix(uGround,uInk,.93),dots(gl_FragCoord.xy,tone,3.*uDpr)*.8);
 float in1=(1.-smoothstep(1.-2./uMoon.z,1.,r))*uHorizon;float a=atan(d.y,d.x);float w=r*11.-a/6.28318-uT*.02;float sea=fbm(d*2.3+8.);float th=mix(.20,.86,smoothstep(.25,.72,sea+.22*dot(d,vec2(-.6,-.7))));
 float g=11./uMoon.z;float ring=1.-smoothstep(th*.5-g*.6,th*.5+g*.6,abs(fract(w)-.5));c=mix(c,uLoud,ring*in1);
 vec2 sp=floor(px/uDpr/3.);float s=h1(sp+3.);c=mix(c,uInk,step(.9988,s)*uHorizon*smoothstep(.02,.3,e)*(1.-in1)*.8);o=vec4(c,1.);}`;

const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export default {
  id: 'city', name: 'Night city', line: 'A city that only gets built when you tell it something. The lit ones are yours.',
  options: [
    { key: 'view', label: 'Seen from', type: 'select', values: [['above', 'The air'], ['down', 'Straight above'], ['skyline', 'Across the water'], ['plan', 'The drawing']], default: 'above' },
    { key: 'streets', label: 'Streets', type: 'select', values: [['spiral', 'Spiral'], ['grid', 'Grid']], default: 'spiral' },
    { key: 'lights', label: 'Lights on', type: 'range', min: 0, max: 1, step: .05, default: .5 },
    { key: 'height', label: 'Height', type: 'range', min: .3, max: 1.8, step: .1, default: 1 },
    { key: 'ink', label: 'Ink', type: 'select', values: [['one', 'New ones in the loud ink'], ['types', 'A colour for each kind'], ['none', 'No colour']], default: 'one' },
  ],
  create(canvas, ctx) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('This world needs WebGL2');
    const reduced = !!ctx.reduced; let C = inks(ctx.palette), W = 1, H = 1, dpr = 1, dead = false, o = { view: 'above', streets: 'spiral', lights: .5, height: 1, ink: 'one' };
    let P, sheet, buf, vao, data = new Float32Array(16 * 1024), sheetDirty = true, items = [], lots = [], lotOf = new Map(), born = new Map(), lift = new Map(), first = true, now = 0;
    let bld = [], ghosts = [], hover = null, foc = null, focLast = null, focK = 0, cam = null, yaw = 0, yawV = 0, tilt = 0, zoom = 1, zoomT = 1, drag = null, moved = 0, reach = 8;
    function start() {
      if (dead) return; P = { box: program(gl, BOX_V, BOX_F), ground: program(gl, GROUND_V, GROUND_F), sky: program(gl, QUAD, SKY_F) }; sheet = new Sheet(gl); sheetDirty = true;
      buf = gl.createBuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    }
    // ---------- the land: lots on a grid or along a spiral, each district a slice of the pie
    function survey(n) {
      const L = []; if (o.streets === 'spiral') { for (let i = 3; i < n + 3; i++) { const r = .86 * Math.sqrt(i) + .25, a = i * Math.PI * (3 - Math.sqrt(5)); L.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, rot: -a, s: 1.12 }); } }
      else { const m = Math.ceil(Math.sqrt(n) / 2 + 2), at = j => j + .5 + (Math.floor(j / 3) + .5) * STREET; for (let i = -m; i < m; i++) for (let j = -m; j < m; j++) L.push({ x: at(i), z: at(j), rot: 0, s: .9 }); L.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z || a.x - b.x || a.z - b.z); L.length = Math.min(L.length, n); }
      L.forEach((q, i) => { q.i = i; q.r = Math.hypot(q.x, q.z); const a = (Math.atan2(q.z, q.x) + .3) / TAU; q.a = a - Math.floor(a); q.h = h01(i, 77); }); return L;
    }
    const capacity = n => n <= 650 ? 1024 : n <= 1300 ? 1764 : 2704;
    function build() {
      const cap = Math.max(lots.length && build.streets === o.streets ? build.cap : 0, capacity(items.length)); if (cap !== build.cap || build.streets !== o.streets) { lots = survey(cap); build.cap = cap; build.streets = o.streets; lotOf.clear(); }
      const ids = new Set(items.map(i => i.id)); for (const k of [...lotOf.keys()]) if (!ids.has(k)) lotOf.delete(k); const taken = new Uint8Array(lots.length); for (const v of lotOf.values()) taken[v] = 1;
      for (const it of seatingOrder(items)) { if (lotOf.has(it.id)) continue; const ty = typeIndex(it.type), wa = (ty * 7 % 10 + .5) / 10 + (h01(it.seed, 3) - .5) * .08, wr = lerp(1.2, 8.4, Math.sqrt(h01(it.seed, 9))); let b = -1, bd = 1e9; for (const q of lots) { if (taken[q.i]) continue; let d = Math.abs(q.a - wa); d = Math.min(d, 1 - d) * 30; const e = q.r - wr, k = d * d * .6 + e * e * (e > 0 ? .5 : .8); if (k < bd) { bd = k; b = q.i; } } taken[b] = 1; lotOf.set(it.id, b); }
      const fresh = items.map(i => i.age ?? 1).sort((a, b) => a - b), cut = Math.max(Math.min(.12, fresh[Math.floor(fresh.length * .3)] ?? 0), fresh[Math.min(2, fresh.length - 1)] ?? 0);
      bld = items.map(it => { const q = lots[lotOf.get(it.id)], ty = typeIndex(it.type), len = clamp((it.text?.length || 60) / 260), h = (1.5 + 4.2 * Math.pow(h01(it.seed, 21), 1.5) + len * 1.1) * TALL[ty] * lerp(1.12, .62, clamp(q.r / 20)) * o.height; return { it, q, ty, h, turn: q.rot + (BUILDS[ty][0][0] !== BUILDS[ty][0][1] && it.seed & 1 ? Math.PI / 2 : 0), seed: h01(it.seed, 2), wet: (it.age ?? 1) <= cut }; });
      ghosts = lots.filter(q => !taken[q.i] && q.h > .16).map(q => ({ q, h: (.16 + 2.3 * Math.pow(h01(q.i, 5), 2.4) * lerp(1.25, .5, clamp(q.r / 18))) * o.height, w: lerp(.55, .92, h01(q.i, 6)), d: lerp(.55, .92, h01(q.i, 8)) }));
      const rs = bld.map(b => b.q.r).sort((a, b) => a - b); reach = Math.max(lerp(6.2, 7.6, clamp(items.length / 30)), (rs[Math.floor(rs.length * .92)] || 0) * 1.04 + .8); reach = Math.min(reach, 10 + (reach - 10) * .45);
    }
    const colour = b => o.ink === 'types' ? C.types[b.ty] : o.ink === 'one' && b.wet ? C.loud : C.ink;
    const onWheel = e => { e.preventDefault(); zoomT = clamp(zoomT * Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -160, 160) * .0011), .32, 1.7); };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    function aim(t, dt) {
      const v = VIEWS[o.view] || VIEWS.above, asp = W / H, wide = asp < 1 ? lerp(1, o.view === 'skyline' ? 1.0 : 1.32, clamp((1 - asp) * 1.8)) : 1, d = Math.max(reach, 0) * v.d * wide * zoom, spin = reduced ? 0 : t * .012;
      const y = (o.view === 'plan' ? 0 : .52) + yaw + (o.view === 'plan' ? 0 : o.view === 'skyline' ? Math.sin(spin * 2) * .25 : spin), p = clamp(v.p + (o.view === 'plan' ? 0 : tilt), .03, 1.5607);
      let T = [0, v.ty * (o.view === 'skyline' ? reach / 9 * .9 * Math.max(.75, o.height) : 1), 0], D = d, Y = y, PP = p, fov = v.fov;
      if (focLast && focK > .001) { const b = focLast, k = smooth(0, 1, focK), FD = v.fov < 20 ? 26 + b.h * 4 : v.fov > 80 ? 3.4 + b.h * 1.15 : (3.2 + b.h * 1.25) * 34 / Math.max(34, v.fov * .8) * (v.fov < 40 ? 1.5 : 1.25); T = [lerp(T[0], b.q.x, k), lerp(T[1], b.h * .52, k), lerp(T[2], b.q.z, k)]; D = Math.exp(lerp(Math.log(D), Math.log(FD * wide), k)); PP = lerp(PP, v.fov < 20 || v.fov > 80 ? PP : clamp(.42 + tilt, .05, 1.4), k); }
      const want = [...T, D, PP, fov]; if (!cam || reduced || cam.view === undefined) { cam = want.slice(); cam.view = o.view; cam.y = Y; } else { const r = 1 - Math.exp(-dt * 5); for (let i = 0; i < 6; i++) cam[i] = lerp(cam[i], want[i], r); let dy = Y - cam.y; if (Math.abs(dy) > .4) dy = dy - TAU * Math.round(dy / TAU); cam.y = lerp(cam.y, cam.y + dy, Math.min(1, r * 3)); }
      const [tx, ty, tz, D2, P2, F2] = cam, cp = Math.cos(P2), sp = Math.sin(P2), yy = cam.y, eye = [tx + Math.sin(yy) * cp * D2, ty + sp * D2, tz + Math.cos(yy) * cp * D2], f = norm([tx - eye[0], ty - eye[1], tz - eye[2]]), rr = [Math.cos(yy), 0, -Math.sin(yy)], u = cross3(rr, f), tan = Math.tan(F2 * Math.PI / 360);
      eye[1] = Math.max(eye[1], .5); view = { eye, f, r: rr, u, tan, asp, near: Math.max(.05, D2 * .02), far: D2 + 70, D: D2, P: P2 };
    }
    let view = null;
    const ray = (x, y) => { const v = view, a = (x / W * 2 - 1) * v.tan * v.asp, b = (1 - y / H * 2) * v.tan; return norm([0, 1, 2].map(i => v.f[i] + v.r[i] * a + v.u[i] * b)); };
    const project = p => { const v = view, d = [p[0] - v.eye[0], p[1] - v.eye[1], p[2] - v.eye[2]], z = dot3(d, v.f); return [(dot3(d, v.r) / (z * v.tan * v.asp) + 1) * W / 2, (1 - dot3(d, v.u) / (z * v.tan)) * H / 2, z]; };
    /** distance along the ray to one upright box, or Infinity */
    function box(e, d, x, z, w, dd, rot, y0, h) { const c = Math.cos(rot), s = Math.sin(rot), ox = e[0] - x, oz = e[2] - z, O = [c * ox - s * oz, e[1] - y0, s * ox + c * oz], V = [c * d[0] - s * d[2], d[1], s * d[0] + c * d[2]], lo = [-w / 2, 0, -dd / 2], hi = [w / 2, h, dd / 2]; let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(V[i]) < 1e-9) { if (O[i] < lo[i] || O[i] > hi[i]) return Infinity; continue; } let p = (lo[i] - O[i]) / V[i], q = (hi[i] - O[i]) / V[i]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); b = Math.min(b, q); if (a > b) return Infinity; } return a; }
    const tiers = (b, fn) => { const s = b.q.s, k = Math.cos(b.turn), n = Math.sin(b.turn); for (const [w, d, a, z, off = 0] of BUILDS[b.ty]) fn(b.q.x + k * off * s, b.q.z - n * off * s, w * s, d * s, b.turn, a * b.h, (z - a) * b.h); };
    function hit(x, y) {
      if (!view || moved > 8 || !bld.length) return null; const d = ray(x, y); let best = Infinity, it = null;
      for (const b of bld) tiers(b, (X, Z, w, dd, r, y0, h) => { const k = box(view.eye, d, X, Z, w, dd, r, y0 * (b.k ?? 1), h * (b.k ?? 1)); if (k < best) { best = k; it = b.it; } });
      for (const g of ghosts) if (box(view.eye, d, g.q.x, g.q.z, g.w * g.q.s, g.d * g.q.s, g.q.rot, 0, g.k ?? g.h) < best) return near(x, y);
      return it || near(x, y);
    }
    // small or far buildings get a few pixels of kindness, as long as they are really in sight
    function near(x, y) { let b = null, bd = 9; for (const q of bld) { const p = project([q.q.x, q.h * (q.k ?? 1), q.q.z]); if (p[2] < 0) continue; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = q.it; } } return b; }

    function frame(t, dt, ptr) {
      if (dead || gl.isContextLost() || !P) return; dt = clamp(dt || 0, 0, .05); now = t; ptr = ptr || { inside: false };
      if (ptr.down && ptr.inside !== false) { if (drag) { const dx = ptr.x - drag[0], dy = ptr.y - drag[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) { yaw -= dx * .005; tilt = clamp(tilt + dy * .004, -1.2, 1.2); if (dt > 0) yawV = lerp(yawV, -dx * .005 / dt, .3); } } drag = [ptr.x, ptr.y]; } else { drag = null; moved = 0; if (!reduced) yaw += yawV * dt; yawV *= Math.exp(-dt * 4); }
      zoom = reduced ? zoomT : ease(zoom, zoomT, dt, 8); focK = reduced ? (foc ? 1 : 0) : ease(focK, foc ? 1 : 0, dt, 3.6); if (foc) focLast = bld.find(b => b.it.id === foc) || null; else if (focK < .002) focLast = null;
      aim(t, dt); const v = view, w = canvas.width, h = canvas.height;
      let n = 0; const need = (bld.length * 5 + ghosts.length + 8) * 16; if (data.length < need) data = new Float32Array(need);
      const put = (x, z, bw, bd, y0, bh, rot, seed, c, lit, up, solid) => { const i = n++ * 16; data[i] = x; data[i + 1] = z; data[i + 2] = bw; data[i + 3] = bd; data[i + 4] = y0; data[i + 5] = bh; data[i + 6] = rot; data[i + 7] = seed; data[i + 8] = c[0]; data[i + 9] = c[1]; data[i + 10] = c[2]; data[i + 11] = 0; data[i + 12] = lit; data[i + 13] = up; data[i + 14] = solid; data[i + 15] = 0; };
      let mark = [0, 0, 0], cross = null; const small = Math.min(W, H) < 360;
      // whatever stands between her and the building she picked ducks out of the way
      const duck = q => { if (!focLast || focK < .01 || q === focLast.q) return 1; const dx = v.eye[0] - focLast.q.x, dz = v.eye[2] - focLast.q.z, L = Math.hypot(dx, dz) || 1, ax = q.x - focLast.q.x, az = q.z - focLast.q.z, al = (ax * dx + az * dz) / L, pe = Math.abs(ax * dz - az * dx) / L; return 1 - .94 * focK * smooth(-.2, .5, al) * smooth(2.7, 1.7, pe) * smooth(L + 3, L + 1, al); };
      for (const b of bld) {
        const bt = born.get(b.it.id); let g = 1; if (bt != null) g = clamp((t - bt) / (reduced ? .4 : .9)); const grow = reduced ? 1 : 1 - (1 - g) ** 3, isF = focLast === b, wantL = hover === b.it.id || isF ? 1 : 0; let L = lift.get(b.it.id) || 0; L = reduced ? wantL : ease(L, wantL, dt, 12); if (L > 0) lift.set(b.it.id, L); else lift.delete(b.it.id);
        if (grow <= .002) continue; b.k = duck(b.q) * grow; const lit = clamp(.06 + o.lights * (.62 + .5 * b.seed)) * (reduced ? g : 1), c = colour(b), up = Math.max(L * .92, g < 1 ? (1 - g) * .9 : 0);
        tiers(b, (X, Z, bw, bd, r, y0, bh) => put(X, Z, bw, bd, y0 * b.k, Math.max(.01, bh * b.k), r, b.seed, c, lit, up, 1));
        if (L > .02 || g < 1) { const k = Math.max(L * (isF ? .8 : 1), 1 - g), s = v.D * v.tan * .0016; if (!isF) put(b.q.x, b.q.z, s, s, b.h * 1.0, 60 * k, 0, 0, c, 1, 1, 2); if (k > mark[2]) mark = [b.q.x, b.q.z, k]; }
        if (L > .02 && !isF) { const p = project([b.q.x, b.h, b.q.z]); cross = [p[0], p[1], L * .55, small ? 9 : 16]; }
      }
      for (const q of ghosts) put(q.q.x, q.q.z, q.w * q.q.s, q.d * q.q.s, 0, q.k = q.h * duck(q.q), q.q.rot, q.q.h, C.ink, 0, 0, 0);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(...C.ground, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const hz = smooth(.5, .12, v.P), fog0 = v.D + reach * (hz > .5 ? .2 : .55), fog1 = v.D + reach * 2.6;
      const common = u => { gl.uniform2f(u.uRes, w, h); gl.uniform3fv(u.uEye, v.eye); gl.uniform3fv(u.uF, v.f); gl.uniform3fv(u.uR, v.r); gl.uniform3fv(u.uU, v.u); gl.uniform4f(u.uLens, v.tan, v.asp, v.near, v.far); gl.uniform3fv(u.uGround, C.ground); gl.uniform3fv(u.uInk, C.ink); gl.uniform3fv(u.uLoud, o.ink === 'none' ? C.ink : C.loud); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uFog0, fog0); gl.uniform1f(u.uFog1, fog1); gl.uniform1f(u.uDim, focK); gl.uniform1f(u.uHorizon, hz); gl.uniform1f(u.uLight, C.dark ? 0 : 1); gl.uniform1f(u.uT, reduced ? 0 : t); };
      if (hz > .01) { const u = P.sky.u; gl.useProgram(P.sky.p); common(u); const flat = norm([v.f[0], 0, v.f[2]]), hp = project([v.eye[0] + flat[0] * 1e4, v.eye[1], v.eye[2] + flat[2] * 1e4]); const R = Math.min(W * .4, H * .28); gl.uniform1f(u.uHz, hp[1] * dpr); gl.uniform4f(u.uMoon, W * (W > H ? .64 : .56) * dpr, (hp[1] - R * (W > H ? .62 : 1.1)) * dpr, R * dpr, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.useProgram(P.ground.p); common(P.ground.u); gl.uniform1f(P.ground.u.uSpiral, o.streets === 'spiral' ? 1 : 0); gl.uniform1f(P.ground.u.uGrid, 1); gl.uniform3fv(P.ground.u.uMark, mark); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(P.box.p); common(P.box.u); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 16), gl.DYNAMIC_DRAW); if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, n); gl.bindVertexArray(null); gl.disable(gl.DEPTH_TEST);
      if (sheetDirty) { sheet.paint({ w: W, h: H, dpr, C, seed: 9, lines: ['Survey of everything you have said so far. Lit buildings are memories, sorted into districts by kind. Wire ones are planned. The council is one man and he approves everything you submit.'] }); sheetDirty = false; }
      sheet.draw(W, H, dpr, C, C.dark ? .55 : .45, cross, 3);
      hover = ptr.inside && !ptr.down ? hit(ptr.x, ptr.y)?.id ?? null : ptr.down ? hover : null;
    }
    const unguard = guard(canvas, start); start(); build(); document.fonts?.ready?.then(() => { sheetDirty = true; });
    return {
      setData(list) { const known = new Set(items.map(i => i.id)); items = list || []; build(); if (!first) { let k = 0; for (const it of items) if (!known.has(it.id)) born.set(it.id, now + Math.min(k++, 8) * .07); } else if (items.length) first = false; const ids = new Set(items.map(i => i.id)); for (const m of [born, lift]) for (const k of m.keys()) if (!ids.has(k)) m.delete(k); if (foc && !ids.has(foc)) foc = null; },
      setOptions(x) { o = { ...o, ...x }; if (!VIEWS[o.view]) o.view = 'above'; build(); },
      setPalette(p) { C = inks(p); sheetDirty = true; },
      resize(a, b, d = 1) { W = Math.max(1, a); H = Math.max(1, b); dpr = Math.min(d || 1, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); sheetDirty = true; },
      frame, hit, focus(it) { foc = it?.id ?? null; },
      destroy() { if (dead) return; dead = true; canvas.removeEventListener('wheel', onWheel); unguard(); items = []; bld = []; ghosts = []; lots = []; lotOf.clear(); born.clear(); lift.clear(); data = null; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  },
};
