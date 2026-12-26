// scene.js: a field beside a river at night. The sky and water are a painting that keeps being painted; everything in front of them is planted.
import { Bed, plant, FLOWERS, head, petal, stem, leaf, rng, lerp, clamp, add, norm, cross, GREEN, GOLDEN, TAU, TUBE, BEAD } from '../docs/flora.js';

export const DARK = { key: [-.55, .75, .62], keyC: [2.15, 1.98, 1.78], rim: [.75, .35, -.7], rimC: [1.3, 1.15, 1.45], sky: [.2, .19, .25], gnd: [.1, .065, .07], fogC: [.02, .016, .02], fog: 0, expo: .92, focus: 5.2, blur: 0, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .3, vig: .6, codeC: [.98, .8, .72], scale: .55 };
export const NIGHT = { key: [-.3, .78, .66], keyC: [2.4, 2.42, 2.5], rim: [.6, .55, -.7], rimC: [3.1, 2.7, 1.7], sky: [.13, .17, .27], gnd: [.02, .035, .04], fogC: [.008, .02, .05], fog: .13, expo: .9, focus: 5.2, blur: .05, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .42, vig: .45, codeC: [.93, 1, .45], scale: .55 };
export function mixLook(a, b, t) { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((x, i) => lerp(x, b[k][i], t)) : lerp(a[k], b[k], t); return o; }

// the river at Arles, after the one he painted in 1888: the Great Bear, gaslights, their long reflections, two boats, and a couple out walking.
// every stroke asks what it is standing on, takes that colour, and lies down in that direction.
const PAINT = `
float h1(float n){ return fract(sin(n*12.9898)*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h1(i.x+i.y*57.),b=h1(i.x+1.+i.y*57.),c=h1(i.x+i.y*57.+57.),d=h1(i.x+i.y*57.+58.); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
const int NS=18; const vec3 ST[18]=vec3[18](vec3(-.24,.64,1.),vec3(-.11,.73,1.02),vec3(-.025,.7,.98),vec3(.055,.62,1.14),vec3(.12,.49,.98),vec3(.19,.545,1.05),vec3(.175,.73,1.),
  vec3(-.445,.59,.9),vec3(-.125,.96,.8),vec3(.04,.97,.85),vec3(.16,.24,.55),vec3(-.095,.24,.55),vec3(-.11,.42,.5),vec3(-.37,.89,.45),vec3(-.32,.75,.45),vec3(.255,.23,.4),vec3(.24,.93,.5),vec3(-.3,.45,.4));
const int NL=13; const float LA[13]=float[13](-.33,-.225,-.12,-.045,.055,.077,.14,.165,.19,.262,.318,.385,.45);
float K(){ return clamp(uAsp,.62,1.6)/1.6; }
vec2 MO(){ return vec2(.375*uAsp,mix(uHor,1.,.62)); } float MR(){ return .034+.03*K(); }
vec3 star(int i){ vec3 s=ST[i]; return vec3(s.x*uAsp,mix(uHor,1.,s.y),s.z*(.021+.022*K())); }
float bank(float x){ float s=max(0.,(-.03*uAsp-x)/(.5*uAsp)); return uHor-.15*s*s+.004*sin(x*9.); }
float LX(int i){ return LA[i]*uAsp; }
float shore(float x){ float t=x/uAsp; return mix(.17,.07,smoothstep(.6,1.3,uAsp))+.2*smoothstep(-.2,.1,t)-.03*smoothstep(.12,.5,t)+.012*sin(x*11.); }
float crescent(vec2 q){ vec2 d=(q-MO())/MR(); return min(1.-length(d),length(d-vec2(-.42,.22))-.86); }
vec2 PO(){ return vec2(mix(.27,.33,smoothstep(.6,1.3,uAsp))*uAsp,mix(.25,.135,smoothstep(.6,1.3,uAsp))); } float PH(){ return .2+.07*K(); }
vec2 flow(vec2 q){ float sh=shore(q.x); if(q.y<sh) return normalize(vec2(1.,-.55+.5*vn(q*6.)-.35*smoothstep(0.,.5,q.x/uAsp+.1)));
  if(q.y<bank(q.x)){ float s=max(0.,(-.03*uAsp-q.x)/(.5*uAsp)); return normalize(vec2(1.,.32*s*smoothstep(.2,0.,bank(q.x)-q.y)+.16*(vn(q*vec2(14.,40.))-.5))); }
  float n=vn(q*vec2(5.,6.)+3.), a=mix(-.35,.5,vn(q*7.)); if(n>.66) a+=1.35; vec2 v=vec2(cos(a),sin(a)); if(q.y<bank(q.x)+.05) v=vn(q*vec2(30.,3.))>.5?vec2(0.,1.):vec2(1.,.04);
  for(int i=0;i<NS;i++){ vec3 c=star(i); vec2 e=q-c.xy; float l=length(e); if(l<c.z*1.25) v=e/max(l,1e-4); } vec2 e=q-MO(); float l=length(e); if(l<MR()*3.) v=l<MR()*1.08?vec2(-e.y,e.x)/l:vn(q*30.)>.35?vec2(-e.y,e.x)/l:e/l; return normalize(v+1e-4); }
vec3 colour(vec2 q,float a,float b,out float fine){ fine=0.; float H=uHor, t=q.x/uAsp, bk=bank(q.x), sh=shore(q.x); vec3 c;
  if(q.y<sh){ c=mix(vec3(.12,.3,.5),vec3(.36,.42,.22),smoothstep(-.12,.25,t+(vn(q*5.)-.5)*.3)); c=a<.2?vec3(.1,.2,.45):a<.4?mix(c,vec3(.2,.45,.68),.7):a<.58?mix(c,vec3(.6,.6,.33),.7):a<.66?vec3(.12,.2,.16):c; float top=smoothstep(.06,0.,sh-q.y)*smoothstep(.22,.05,abs(t-.06)); c=mix(c,mix(vec3(.6,.6,.42),vec3(.78,.76,.56),a),top*.75); vec2 e=(q-PO()-vec2(PH()*.25,0.))/PH(); c=mix(c,vec3(.03,.06,.15),smoothstep(.55,.1,length(e*vec2(1.,5.)))*.8); }
  else if(q.y<bk){ float e=(bk-q.y)/(H-.1); c=mix(vec3(.09,.17,.36),vec3(.045,.1,.24),clamp(e*1.4,0.,1.)); c=a<.22?vec3(.03,.055,.16):a<.4?vec3(.13,.27,.52):a<.47?vec3(.12,.33,.38):a<.52?vec3(.24,.4,.62):c; float ed=smoothstep(.02,0.,bk-q.y)*step(t,-.03); c=mix(c,mix(vec3(.03,.05,.12),vec3(.2,.27,.42),a),ed*.85);
    float mn=.0; for(int i=0;i<NL;i++){ float f=float(i), start=.02+.05*h1(f+2.)*step(.2,f), len=.17+.17*h1(f+5.)+max(0.,-LA[i])*.25, g=(bk-q.y-start)/len; if(g<0.||g>1.) continue; float x=LX(i)+.0035*sin(q.y*150.+uTime*1.1+f), w=(.006+.021*g)*(.42+.58*K()), m=abs(q.x-x)/w; float on=smoothstep(1.2,.6,m)*step(.1+.55*g*g,b)*step(.22,vn(vec2(f*7.,q.y*95.+uTime*.25))); vec3 k=i==1||i>10?mix(vec3(.9,.55,.16),vec3(.97,.83,.36),a):mix(vec3(.62,.66,.24),vec3(.98,.9,.46),a); k=mix(k,vec3(.4,.52,.34),g*.45*step(.5,h1(b*91.))); c=mix(c,k,on); fine=max(fine,on); }
    float g=(bk-q.y)/.3, on=smoothstep(1.1,.4,abs(q.x-MO().x+.01*sin(q.y*70.+uTime))/(.035+.1*g*K()))*step(.2+.35*g,b)*step(.3,vn(vec2(3.,q.y*80.+uTime*.2))); c=mix(c,mix(vec3(.75,.8,.66),vec3(1.,.96,.74),a),on*.9); fine=max(fine,on); }
  else { float v=(q.y-H)/(1.-H); vec2 e=vec2(t*1.25-.03,v-.42); float glow=exp(-dot(e,e)*7.); c=mix(vec3(.12,.23,.42),vec3(.075,.13,.28),smoothstep(.3,1.,v)); c=mix(c,vec3(.24,.46,.74),glow*.8); vec3 lo=c*.62,hi=mix(c*1.35,vec3(.36,.58,.82),.3); c=a<.24?lo:a<.5?c:a<.76?hi:a<.84?vec3(.11,.27,.36)+c*.4:a<.89?mix(c,vec3(.33,.36,.62),.6):c*.85;
    for(int i=0;i<NS;i++){ vec3 s=star(i); float z=s.z*(1.+.07*sin(uTime*1.1+float(i)*2.1)), l=length(q-s.xy)/z; if(l<1.3){ bool sm=ST[i].z<.6; vec3 k=l<.2?vec3(1.,.99,.86):l<.72?mix(vec3(.56,.74,.36),vec3(.93,.94,.55),a):mix(vec3(.3,.55,.5),vec3(.5,.7,.5),a); if(i>12) k=mix(k,vec3(.86,.92,.96),.7); c=mix(c,k,l<.72?1.:.8*step(l-.72,b*.6)); fine=max(fine,l<.9?1.:.5); } }
    float l=length(q-MO())/MR(); if(l<3.){ float ring=.5+.5*cos(l*7.5-uTime*.3); c=mix(c,mix(vec3(.3,.56,.58),vec3(.84,.88,.5),clamp(ring*.45+smoothstep(2.3,1.,l)*.6+(a-.5)*.3,0.,1.)),smoothstep(3.,1.3,l)*.85*step(.18,b+smoothstep(2.,1.,l))); fine=max(fine,.45); } if(crescent(q)>0.){ c=mix(vec3(.99,.82,.3),vec3(1.,.97,.72),a); fine=1.; } else if(l<1.06){ c=mix(vec3(.12,.27,.42),vec3(.22,.42,.52),a); fine=1.; }
    // the town: a low blue line of roofs, a tower on the left, a dome further along
    float roof=.012+.022*floor(vn(vec2(q.x*26.,2.))*4.)/4.+.01*step(.6,h1(floor(q.x*70.)))+.02*smoothstep(-.2,-.5,t); roof=max(roof,(.1-abs(t+.385)*3.4)*step(abs(t+.385),.017)); roof=max(roof,.045-abs(t-.112)*5.); if(q.y<bk+roof){ c=mix(vec3(.04,.07,.17),vec3(.12,.19,.33),a*a); if(a>.9) c=vec3(.33,.42,.28); fine=max(fine,.7); }
    for(int i=0;i<NL;i++){ vec2 g=(q-vec2(LX(i),bank(LX(i))+.014))/(vec2(.0085,.0095)*(.55+.45*K())*(i<4||i>10?1.45:.9)); float m=length(g); if(m<1.5){ c=mix(vec3(1.,.96,.66),vec3(.96,.7,.2),smoothstep(.2,1.3,m)); fine=1.; } else if(m<3.2&&q.y>bk&&i<4){ c=mix(c,mix(vec3(.5,.52,.2),vec3(.85,.68,.25),a),.75*step(.3,b)); fine=max(fine,.8); } } }
  return c; }`;
// two boats, and the two of them. figures are drawn once, stroke by stroke, and set down on top of the river
function brushed(g, path, base, tones, seed, { rim, dx = -5, dy = 3, dir = () => Math.PI / 2, n = 260, len = 26, w = 6, box }) {
  const r = rng(seed), P = new Path2D(path); g.save(); g.fillStyle = rim || base; g.fill(P); g.clip(P); if (rim) { g.save(); g.translate(dx, dy); g.fillStyle = base; g.fill(P); g.restore(); }
  g.lineCap = 'round'; const [x0, y0, x1, y1] = box; for (let i = 0; i < n; i++) { const x = r.r(x0, x1), y = r.r(y0, y1); if (!g.isPointInPath(P, x + 8, y - 5) || !g.isPointInPath(P, x, y)) continue; const a = dir(x, y) + r.n() * .3, L = len * r.r(.5, 1.2), c = Math.cos(a) * L / 2, s = Math.sin(a) * L / 2; g.strokeStyle = r.pick(tones); g.lineWidth = w * r.r(.5, 1.2); g.globalAlpha = r.r(.65, 1); g.beginPath(); g.moveTo(x - c, y - s); g.quadraticCurveTo(x + r.n() * 5, y, x + c, y + s); g.stroke(); g.globalAlpha *= .3; g.lineWidth *= .3; g.strokeStyle = '#fff6d0'; g.beginPath(); g.moveTo(x - c + 2, y - s); g.lineTo(x + c + 2, y + s); g.stroke(); }
  g.restore();
}
export function couple() {
  const c = document.createElement('canvas'); c.width = 560; c.height = 640; const g = c.getContext('2d'), NAVY = ['#0b1636', '#101f49', '#070d22', '#182a5c', '#0a1330'], NIGHTS = ['#0a1029', '#141b46', '#070a1c', '#221a4a'], RED = ['#c31f1a', '#e3311f', '#9c1216', '#f04a2a', '#b3171c'], gold = '#e9cf7a';
  const sh = g.createRadialGradient(0, 0, 10, 0, 0, 210); sh.addColorStop(0, 'rgba(4,8,24,.75)'); sh.addColorStop(1, 'rgba(4,8,24,0)'); g.save(); g.translate(262, 612); g.scale(1, .1); g.fillStyle = sh; g.fillRect(-250, -250, 500, 500); g.restore();
  const down = () => Math.PI / 2;
  // him
  brushed(g, 'M146 392 C148 450 156 500 150 560 L146 598 C136 602 124 606 122 614 L176 614 L180 560 C184 510 186 470 194 424 C202 470 208 520 206 566 L206 614 L262 614 C260 606 248 602 238 598 L238 556 C242 500 248 450 246 392 Z', '#0a1330', NAVY, 5, { rim: '#8d9468', box: [120, 390, 265, 616], n: 300 });
  brushed(g, 'M176 146 C146 152 126 164 120 196 C110 246 102 290 106 336 C108 356 120 364 132 356 C130 384 128 404 130 420 C168 432 222 432 258 420 C260 380 256 340 254 306 C268 322 288 328 312 318 L318 296 C300 298 290 290 284 268 C280 232 276 196 262 172 C250 156 228 150 210 146 Z', '#0b1636', NAVY, 7, { rim: gold, box: [100, 146, 320, 432], n: 620, dir: (x, y) => x < 134 ? 1.75 : x > 256 ? 1.2 : 1.57 });
  brushed(g, 'M180 118 L178 152 C188 160 204 160 212 152 L210 118 Z', '#2a1d2c', ['#3a2632', '#20182c'], 9, { rim: gold, box: [176, 116, 214, 160], n: 24, len: 12, w: 4 });
  brushed(g, 'M166 98 C164 128 176 142 194 142 C212 142 224 128 222 98 Z', '#1d1626', ['#2b1f30', '#141226', '#3a2630'], 10, { rim: gold, box: [164, 96, 224, 142], n: 60, len: 14, w: 5 });
  brushed(g, 'M132 100 C146 92 156 92 164 90 C162 66 172 56 194 56 C216 56 226 66 226 88 C238 90 250 92 260 98 C250 110 220 112 196 112 C170 112 142 110 132 100 Z', '#8a7434', ['#b89a46', '#6e5c2c', '#d5b85c', '#4a4128'], 11, { rim: '#fbe9a0', dx: -4, dy: 4, box: [130, 54, 262, 112], n: 120, len: 20, w: 5, dir: () => .06 });
  g.strokeStyle = '#1a1a34'; g.lineWidth = 6; g.beginPath(); g.moveTo(163, 90); g.quadraticCurveTo(194, 98, 226, 89); g.stroke();
  // her: a lehenga, his arm, and a red dupatta the river keeps trying to take
  brushed(g, 'M318 318 C300 392 270 500 240 602 C298 622 410 624 470 600 C444 502 396 396 366 318 Z', '#0d1130', NIGHTS, 13, { rim: gold, box: [238, 316, 472, 622], n: 760, len: 34, dir: (x, y) => Math.PI / 2 + (342 - x) * .0022 * ((y - 300) / 180) });
  g.save(); g.clip(new Path2D('M318 318 C300 392 270 500 240 602 C298 622 410 624 470 600 C444 502 396 396 366 318 Z')); const r = rng(3); for (let i = 0; i < 74; i++) { const x = 236 + i / 73 * 238, bow = 18 * Math.sin(Math.PI * i / 73); for (const [dy, col, lw, L] of [[-14, r.pick(RED), 6, 17], [-38, '#d9b44a', 2.6, 8]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; const y = 604 + bow + dy; g.beginPath(); g.moveTo(x, y - L / 2); g.lineTo(x + (x - 342) * .03, y + L / 2); g.stroke(); } if (i % 3 === 0) { g.fillStyle = '#e8c65c'; g.beginPath(); g.arc(x, 540 + bow + r.n() * 34, 2.4, 0, TAU); g.fill(); } } g.restore();
  brushed(g, 'M300 214 C292 244 302 288 314 326 L368 326 C376 290 382 250 370 216 Z', '#151544', NIGHTS, 15, { rim: gold, box: [292, 212, 380, 328], n: 130 });
  brushed(g, 'M300 132 C334 118 366 140 368 180 C370 210 378 236 398 262 C424 296 466 306 536 284 C512 326 470 350 430 342 C398 336 372 312 354 284 C330 272 300 252 288 218 C276 184 276 146 300 132 Z', '#b91b1a', RED, 17, { rim: '#ffb765', dx: -4, dy: 4, box: [274, 120, 540, 350], n: 640, len: 26, w: 6, dir: (x, y) => x > 392 ? .12 + Math.sin(x * .05) * .3 : y < 190 ? 1.2 + (x - 320) * .012 : 1.1 });
  g.strokeStyle = '#f2cf6b'; g.lineWidth = 3; g.setLineDash([5, 6]); g.stroke(new Path2D('M398 266 C426 300 466 310 530 290')); g.stroke(new Path2D('M356 288 C376 314 402 334 432 338 C468 344 508 322 530 292')); g.setLineDash([]); return c;
}
export function boats() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 460; const g = c.getContext('2d'), W = ['#0b1224', '#16203a', '#26331f', '#0a0f1c', '#3a4a2c'], line = (d, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.stroke(new Path2D(d)); };
  line('M250 392 C252 280 246 150 244 40', 9, '#0a1020'); line('M247 60 C248 180 253 280 253 390', 2.5, '#5d6a45'); line('M244 52 C300 170 360 300 408 384', 2.5, '#0c1424'); line('M244 52 C200 190 150 310 112 384', 2.5, '#0c1424'); line('M244 130 L330 386', 2, '#1c2738');
  line('M612 380 C614 270 610 140 606 22', 9, '#0a1020'); line('M610 40 C611 170 616 270 616 378', 2.5, '#5d6a45'); line('M606 32 C660 160 720 290 776 368', 2.5, '#0c1424'); line('M606 32 C560 180 510 300 470 372', 2.5, '#0c1424');
  brushed(g, 'M30 356 C120 392 330 400 474 352 C450 412 360 434 250 434 C150 434 70 410 30 356 Z', '#0c1428', W, 21, { rim: '#8a9a5a', dx: 0, dy: 8, box: [30, 350, 476, 436], n: 420, len: 40, w: 6, dir: x => (x - 250) * -.0009 + .02 }); brushed(g, 'M420 344 C500 382 720 386 872 330 C850 396 740 420 630 420 C530 420 460 396 420 344 Z', '#0c1428', W, 22, { rim: '#8a9a5a', dx: 0, dy: 8, box: [420, 330, 874, 422], n: 400, len: 40, w: 6, dir: x => (x - 640) * -.0009 }); return c;
}
export const SKY = {
  // where each figure stands, in picture widths and heights: [centre x, foot y, height]
  sprites: (asp, hor) => { const k = clamp(asp, .62, 1.6) / 1.6, t = clamp((asp - .6) / .7), e = t * t * (3 - 2 * t); return [[boats, .055, .272 + .03 * (1 - e), .24 * (.45 + .55 * k)], [couple, lerp(.27, .33, e), lerp(.21, .115, e), .21 + .1 * k]]; },
  strokes: 20000,
  under: `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform float uHor,uAsp,uTime; ${PAINT}
void main(){ float f; vec3 c=colour(vec2((p.x-.5)*uAsp,p.y),p.y>uHor?.45:.9,.6,f); o=vec4(c*mix(.75,.98,f),1.); }`,
  vert: `#version 300 es
precision highp float; uniform float uTime,uAsp,uHor,uN; out vec2 vU; flat out vec4 vC; flat out vec2 vR; ${PAINT}
void main(){ float id=float(gl_InstanceID), f=id/uN; int lay=f<.26?0:f<.66?1:2; float a=h1(id+.5),b=h1(id*1.7+7.),c0=h1(id*2.3+13.),d0=h1(id*3.1+29.);
  vec2 q=vec2((h1(id*.731+3.)-.5)*(uAsp+.1),h1(id*1.137+11.)*1.04-.02);
  if(lay==2){ int k=int(floor(a*30.)); float r=sqrt(b),t=c0*6.283; if(k<9){ int j=int(floor(d0*float(NS))); vec3 s=star(j); q=s.xy+vec2(cos(t),sin(t))*r*s.z*.95; } else if(k<13) q=MO()+vec2(cos(t),sin(t))*r*MR()*(k<11?1.04:2.9); else { int j=int(floor(d0*float(NL))); q=vec2(LX(j)+(c0-.5)*.06*(.42+.58*K()),bank(LX(j))+.024-.4*b); } }
  // each stroke creeps a little, dries, and is painted again
  float life=fract(uTime*.045*(.6+.8*d0)+c0), fade=smoothstep(0.,.16,life)*smoothstep(1.,.84,life); vec2 dr=flow(q); q+=dr*(life-.5)*(q.y<bank(q.x)?.01:.014);
  float fine; vec3 c=colour(q,h1(id*5.3+1.),h1(id*7.7+2.),fine); if(lay==2&&fine<.05) fade=0.; if(lay<2&&crescent(q)>-.05) fade=0.;
  float len=(lay==0?.044:lay==1?.03:.021)*mix(1.,.62,fine)*(.7+.6*b), wid=(lay==0?.0092:lay==1?.0062:.0044)*mix(1.,.72,fine)*(.75+.5*d0); if(q.y<bank(q.x)&&q.y>shore(q.x)) wid*=.62; if(q.y<shore(q.x)){ len*=1.25; wid*=.75; }
  int v=gl_VertexID; float s=float(v/2)/6., side=float(v%2)*2.-1.; float go=(s-.5)*len; vec2 P=q+dr*go+vec2(-dr.y,dr.x)*(h1(id*9.1)-.5)*.5*go*(s-.5);
  P+=vec2(-dr.y,dr.x)*side*wid; vU=vec2(s,side); vC=vec4(c,fade); vR=vec2(a*50.+c0*9.,len/wid); gl_Position=vec4(P.x/uAsp*2.,P.y*2.-1.,0.,1.); if(fade<.01) gl_Position=vec4(3.); }`,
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

const BONE = [[.42, .012, 120], [.72, .014, 110], [.86, .012, 105]], BRACT = [[.86, .09, 8], [.95, .035, 10], [.985, .012, 60]];
// a bare tree. it has been waiting about two years to flower
function tree(wood, twigs, buds, r, at, dir, len, w, depth, o, u = 0) {
  const k = o.depth, end = add(at, dir, len), low = depth < 3, s = stem(low ? twigs : wood, at, end, w, r.n() * .9 || .2, BONE, { taper: .34, sway: 0, ord: clamp(.05 + u * .75), gloss: .1, vary: .03, vein: low ? 0 : 5, side: [r.n(), r.n(), 1] }); if (!depth) { o.tips.push([end, dir, u]); return; }
  const n = depth > k - 2 ? 2 : r() < .45 ? 3 : 2; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * r.r(.9, 1.5) + r.n() * .35, ca = Math.cos(a), sa = Math.sin(a); let d = [dir[0] * ca - dir[1] * sa, dir[0] * sa + dir[1] * ca, dir[2] + r.n() * .35]; d = norm(add(d, o.pull, .2)); tree(wood, twigs, buds, r, end, d, len * r.r(.66, .86), w * .66, depth - 1, o, u + (1 - u) * .28); }
  if (depth < k - 1 && r() < .7) { const p = s.at(r.r(.3, .8)), d = norm([dir[0] + r.n() * 1.3, dir[1] + r.n() * 1.3, r.n() * .4]); tree(wood, twigs, buds, r, p, d, len * .5, w * .4, Math.max(0, depth - 3), o, u + (1 - u) * .3); }
}
function blossom(bed, r, at, size, ord) { const f = head(at, r.r(-.5, .8), r.r(-1, 1), .012, r() * TAU), bud = r() < .2, n = bud ? 3 : 5; for (let k = 0; k < n; k++) petal(bed, f, k * TAU / n + r.n() * .12, { len: size * (bud ? .5 : r.r(.72, .9)), wid: size * (bud ? .24 : .4), open: bud ? .15 : 1.12 + r.n() * .14, curve: bud ? -.1 : .2, cup: bud ? 1.8 : .7, ruffle: .03, waves: 4, shape: 'heart', col: BRACT, vein: 5, thin: 1, gloss: .05, sheen: .5, vary: .03, hue: 5, shade: .5, ord, shut: .06 }); if (!bud) for (let k = 0; k < 5; k++) { const d = f.dir(k * TAU / 5 + .6); bed.put({ mode: BEAD, at: add(f.up(size * .1), d, size * .13), A: f.A, D: d, len: size * .075, wid: size * .05, col: k % 2 ? [[.78, .16, 84], [.84, .15, 88], [.88, .13, 92]] : [[.5, .18, 10], [.6, .19, 12], [.7, .16, 14]], ord, sway: f.sway, phase: f.phase }); } }

// returns beds from front to back, so the garden can wake up one row at a time
export function garden(aspect, { full = 1, seed = 11 } = {}) {
  const r = rng(seed), beds = [], W = aspect * 1.06, tall = aspect < .8; const bed = lod => { const b = new Bed(seed + beds.length); b.lod = lod; beds.push(b); return b; };
  const put = (b, species, x, z, h, size, o = {}) => plant(b, { species, x: x * W * (1 + Math.max(0, -z) * .16), y: ground(x * W, z), z, h, size, seed: Math.floor(r() * 1e6), tilt: r.r(.15, .5), yaw: r.n() * .7 - x * .35, toward: r.r(0, .12), leaves: b.lod === 'fine' ? 4 : 2, heads: 5, ...o });
  // the ones you have met, near enough to touch
  const A = bed('fine'), k = tall ? .72 : 1;
  const near = tall
    ? [['surajmukhi', -.7, -.2, .98, .3], ['gulab', -.62, .42, .56, .29], ['genda', .02, .6, .32, .23], ['nargis', -.3, .8, .3, .2], ['motia', -.95, .1, .74, .28], ['kanwal', .62, .7, .2, .2]]
    : [['gulab', -.79, .35, .84, .33], ['genda', -.52, .6, .52, .25], ['gulab', -.98, -.1, 1.16, .26], ['nargis', -.1, .3, .54, .23], ['motia', -.36, -.1, .84, .3], ['genda', .06, .66, .34, .22], ['nargis', .2, .45, .4, .2], ['lala', -.27, .5, .44, .22], ['kanwal', .4, .74, .24, .2], ['genda', -.72, .85, .3, .2], ['surajmukhi', -.6, -.25, 1.06, .3], ['gulab', .97, .6, .5, .24], ['lala', .84, .82, .26, .17]];
  near.forEach(([s, x, z, h, sz], i) => { A.now = [i / near.length * .4, .6 + i / near.length * .4]; put(A, s, x, z, h, sz); }); A.now = [.1, .8];
  // the crowd behind them
  const B = bed('mid'), kinds = ['lala', 'genda', 'surajmukhi', 'nargis', 'gulab', 'motia', 'lala', 'genda']; const n = Math.round((tall ? 10 : 20) * full);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = ((i * .618034) % 1) * 1.15 - 1.05, z = -.4 - t * 1.5, side = Math.abs(x); put(B, kinds[i % 8], x, z, lerp(.32, .8, side ** 1.5) * r.r(.8, 1.15), r.r(.2, .27) * k, { leaves: 2, heads: 3 }); }
  // far away they are only colour
  const C = bed('low'), m = Math.round(70 * full); for (let i = 0; i < m; i++) { const z = -1.6 - 1.6 * r(), x = r.r(-1.2, -.35) * W * (1 - z * .17), y = ground(x, z), h = r.r(.18, .5), top = [x + r.n() * .05, y + h, z], f = head(top, r.r(.3, 1), r.n(), .02, r() * TAU), c = r.pick([[[.5, .2, 28], [.58, .22, 30], [.66, .2, 34]], [[.7, .17, 60], [.8, .17, 74], [.86, .15, 85]], [[.55, .19, 8], [.68, .17, 4], [.8, .1, 0]], WILD[0], WILD[3]]);
    stem(C, [x, y - .05, z], top, .012, r.n() * .3 || .1, G2, { sway: -.02, phase: f.phase }); const N = 9; for (let j = 0; j < N; j++) petal(C, f, j * GOLDEN, { len: r.r(.1, .15), wid: .07, open: lerp(.3, 1.3, j / N), curve: .3, cup: .8, shape: 'heart', col: c, thin: .9, shade: .5, ord: .7 }); }
  // small flowers in the grass
  const D = bed('low'), w = Math.round((tall ? 90 : 190) * full); for (let i = 0; i < w; i++) { const z = .85 - 2 * r() ** .8, x = r.r(-1.15, z > .35 ? 1.15 : .1) * W * (1 - Math.min(0, z) * .16), y = ground(x, z), h = r.r(.08, .24), top = [x + r.n() * .04, y + h, z], f = head(top, r.r(.5, 1.3), r.n(), .015, r() * TAU), c = WILD[Math.floor((x / W * 1.7 + 4 + r()) % 4)], S = r.r(.026, .04); stem(D, [x, y, z], top, .004, r.n() * .5 || .1, G2, { sway: -.015, phase: f.phase }); for (let j = 0; j < 6; j++) petal(D, f, j * TAU / 6, { len: S, wid: S * .42, open: 1.3, curve: .1, cup: .5, shape: 'round', col: c, thin: .7, shade: .8, ord: .8 }); bed; D.put({ mode: BEAD, at: f.up(.002), A: f.A, D: f.u, len: S * .3, wid: S * .27, col: WILD[1], ord: .85, sway: f.sway, phase: f.phase }); }
  // grass
  const E = bed('low'), g = Math.round((tall ? 1100 : 2300) * full); for (let i = 0; i < g; i++) { const z = 1.05 - 2.9 * r() ** 1.25, x = r.r(-1.15, z > .5 ? 1.15 : z > .1 ? .32 : .02) * W * (1 - Math.min(0, z) * .16), y = ground(x, z) - .02, a = r() * TAU, near = clamp(1 - (1.05 - z) / 5); E.put({ at: [x, y, z], A: norm([r.n() * .3, 1, r.n() * .25]), D: [Math.cos(a), 0, Math.sin(a)], len: r.r(.12, .34) * lerp(.7, 1.05, near), wid: r.r(.007, .013) * lerp(2.2, 1, near), open: 0, curve: r.r(.3, 1.5), cup: .8, shape: 'blade', col: r() < .5 ? G2 : G3, vary: .06, hue: 9, thin: 1, gloss: .25, sheen: .4, shade: .35, ord: r(), shut: 1, sway: -.035, phase: x * 2.2 + z, flutter: .01 }); }
  // lotus leaves on the wet side, bougainvillea over the wall
  const F = bed('mid'); const lx = tall ? [.62, .4] : [.33, .46, .24]; lx.forEach((x, i) => lotusLeaf(F, r, x * W, .35 - i * .22, r.r(.08, .16), r.r(.13, .18) * (tall ? .8 : 1)));
  const T = bed('mid'), Tw = bed('low'), Bl = bed('low'), o = { depth: tall ? 5 : 7, pull: tall ? [-.3, .6, 0] : [.12, .25, 0], tips: [] };
  tree(T, Tw, Bl, r, [-W * (tall ? 1.02 : .97), -1.05, -.35], norm([tall ? .05 : .03, 1, 0]), tall ? .45 : .6, tall ? .04 : .052, o.depth, o);
  o.tips.filter(() => r() < (tall ? .5 : .55)).slice(0, Math.round(120 * full)).forEach(([p, , u]) => blossom(Bl, r, add(p, [r.n() * .02, r.n() * .02, .02]), r.r(.042, .064), clamp(.2 + u * .75)));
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
