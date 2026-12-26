// spiral.js: one endless spiral. Every memory is a small printed thing with its own seat in it, and the empty seats are seeds that have not been taught anything yet.
import { TAU, clamp, lerp, smooth, rnd, h01, ease, mix3, typeIndex, inks, program, upload, QUAD, NOISE, Sheet, seatingOrder, guard } from './lib-a.js';

const GOLD = Math.PI * (3 - Math.sqrt(5)), SPAN = 3.9, EDGE = 3.0; // radii run over e^3.9; the circle that fits the window sits at 3.0
const CELL = 384, COLS = 8, VAR = 4, KINDS = 11;
const FORMS = { seed: 0, galaxy: 1, ammonite: 2, finger: 3, stairs: 4 };

// ---------- the marks. unit square, up = away from the centre. white prints as ink, black as paper
const g8 = (v, a = 1) => { const n = Math.round(clamp(v) * 255); return `rgba(${n},${n},${n},${a})`; };
function mark(x, kind, seed, big = false) {
  const R = rnd(seed), r = (a, b) => a + (b - a) * R(), line = (pts, w, v, a = 1) => { x.strokeStyle = g8(v, a); x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); };
  x.lineCap = 'round'; x.lineJoin = 'round';
  const chew = (n, a) => { x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { x.fillStyle = `rgba(0,0,0,${r(.3, 1)})`; x.beginPath(); x.arc(r(-1, 1), r(-1, 1), r(.004, a), 0, TAU); x.fill(); } x.globalCompositeOperation = 'source-over'; };
  if (kind === 0 || kind === 10) { // a striped sunflower seed
    const wd = r(.5, .6), body = () => { x.beginPath(); x.moveTo(0, .95); x.bezierCurveTo(-.2, .66, -wd, .2, -wd * .96, -.34); x.bezierCurveTo(-wd * .9, -.78, -.24, -.95, 0, -.95); x.bezierCurveTo(.24, -.95, wd * .9, -.78, wd * .96, -.34); x.bezierCurveTo(wd, .2, .2, .66, 0, .95); x.closePath(); };
    body(); x.fillStyle = g8(kind ? .8 : .97); x.fill(); x.save(); body(); x.clip();
    const n = kind ? 5 : 7; for (let i = 0; i < n; i++) { const u = (i + .5) / n * 2 - 1 + r(-.05, .05), k = Math.sqrt(1 - u * u * .8); for (let j = 0; j < 5; j++) { const o = r(-.03, .03); x.strokeStyle = g8(.03, r(.6, 1)); x.lineWidth = r(.02, .055) * (kind ? 1.3 : 1); x.beginPath(); x.moveTo(o * .4, .92 - j * .02); x.bezierCurveTo(u * wd * .5 + o, .55, u * wd * 1.05 + o, .1, u * wd * .98 + o, -.34); x.quadraticCurveTo(u * wd * .9 + o, -.6 - .2 * k, u * wd * .5 + o, -.9); x.stroke(); } }
    for (let i = 0; i < 70; i++) { const yy = r(-.9, .85), w = wd * Math.sqrt(Math.max(0, 1 - (yy + .2) ** 2)); line([[w * r(.45, .7), yy], [w * 1.1, yy + r(-.02, .05)]], r(.008, .02), 0, .85); }
    x.restore(); body(); x.strokeStyle = g8(1); x.lineWidth = .035; x.stroke(); chew(26, .02);
  } else if (kind === 1) { // a petal, engraved
    const nt = r(.05, .14), body = () => { x.beginPath(); x.moveTo(0, .96); x.bezierCurveTo(-.3, .7, -.82, .2, -.8, -.34); x.bezierCurveTo(-.78, -.86, -.26, -1.02, -.02, -.92 + nt); x.bezierCurveTo(.24, -1.04, .8, -.84, .8, -.3); x.bezierCurveTo(.82, .22, .26, .72, 0, .96); x.closePath(); };
    body(); x.fillStyle = g8(1); x.fill(); x.save(); body(); x.clip();
    for (let i = -15; i <= 15; i++) { const u = i / 15 + r(-.015, .015), e = r(-.86, -.55); for (let s = 0; s < 12; s++) { const t = s / 12, q = t2 => [u * .9 * Math.sin(Math.min(1, t2 * 1.25) * Math.PI / 2) * (1 - .1 * t2) + .02 * Math.sin(t2 * 9 + i), lerp(.94, e, t2)]; line([q(t), q(t + 1 / 12)], lerp(.05, .008, t), 0, .92); } }
    for (let i = 0; i < 260; i++) { const a = r(0, 1), yy = lerp(.95, .15, a); x.fillStyle = g8(0); x.beginPath(); x.arc(r(-.5, .5) * a, yy, .022 * (1 - a) + .004, 0, TAU); x.fill(); }
    x.restore(); body(); x.strokeStyle = g8(1); x.lineWidth = .03; x.stroke(); chew(16, .02);
  } else if (kind === 2) { // a bur, all thorns
    for (let i = 0; i < 58; i++) { const a = i / 58 * TAU + r(-.05, .05), L = r(.62, .98), b = a + r(-.12, .12), w = r(.028, .05); x.fillStyle = g8(1); x.beginPath(); x.moveTo(Math.cos(a - w * 1.6) * .42, Math.sin(a - w * 1.6) * .42); x.lineTo(Math.cos(b) * L, Math.sin(b) * L); x.lineTo(Math.cos(a + w * 1.6) * .42, Math.sin(a + w * 1.6) * .42); x.fill(); }
    x.fillStyle = g8(1); x.beginPath(); x.arc(0, 0, .5, 0, TAU); x.fill(); x.fillStyle = g8(0); x.beginPath(); x.arc(0, 0, .4, 0, TAU); x.fill();
    for (let i = 0; i < 90; i++) { const a = i * GOLD, q = .39 * Math.sqrt(i / 90), s = .013 + .02 * q; x.fillStyle = g8(1); x.beginPath(); x.arc(Math.cos(a) * q, Math.sin(a) * q, s, 0, TAU); x.fill(); }
  } else if (kind === 3) { // an iris, looking at you
    x.fillStyle = g8(0); x.beginPath(); x.arc(0, 0, .96, 0, TAU); x.fill(); x.strokeStyle = g8(1); x.lineWidth = .05; x.stroke();
    const rays = big ? 620 : 170; for (let i = 0; i < rays; i++) { const a = i / rays * TAU + r(-.015, .015), a2 = a + r(-.06, .06), q0 = r(.36, .5), q1 = r(.66, .9); line([[Math.cos(a) * q0, Math.sin(a) * q0], [Math.cos(a2) * (q0 + q1) / 2, Math.sin(a2) * (q0 + q1) / 2], [Math.cos(a) * q1, Math.sin(a) * q1]], big ? r(.002, .009) : r(.008, .024), 1, r(.6, 1)); }
    x.strokeStyle = g8(1); x.lineWidth = big ? .009 : .022; x.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * TAU, q = .5 + .028 * Math.sin(a * 11) + r(-.005, .005); x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.stroke();
    x.fillStyle = g8(0); x.beginPath(); x.arc(0, 0, .34, 0, TAU); x.fill(); x.fillStyle = g8(1); x.beginPath(); x.ellipse(.13, -.15, .1, .075, -.6, 0, TAU); x.fill();
  } else if (kind === 4) { // an ammonite
    const b = .155, q = a => .93 * Math.exp(-b * a); x.fillStyle = g8(.96); x.beginPath(); for (let a = 0; a <= TAU; a += .08) x.lineTo(Math.cos(a) * q(a), Math.sin(a) * q(a)); x.lineTo(q(0) * .38, .02); x.closePath(); x.fill();
    for (let a = .04; a < TAU * 4.2; a += .115) { const o = q(a), i = q(a + TAU); for (const [k, w, v] of [[0, .05, 0], [.05, .02, 0]]) { const a2 = a + k; x.strokeStyle = g8(v, .95); x.lineWidth = w * o * 1.1; x.beginPath(); x.moveTo(Math.cos(a2 + .16) * i * 1.04, Math.sin(a2 + .16) * i * 1.04); x.quadraticCurveTo(Math.cos(a2 + .13) * (i + o) / 2, Math.sin(a2 + .13) * (i + o) / 2, Math.cos(a2) * o * .97, Math.sin(a2) * o * .97); x.stroke(); } }
    x.strokeStyle = g8(0); for (let a = 0; a < TAU * 4; a += .06) { x.lineWidth = q(a + TAU) * .11; x.beginPath(); x.moveTo(Math.cos(a) * q(a + TAU), Math.sin(a) * q(a + TAU)); x.lineTo(Math.cos(a + .07) * q(a + TAU + .07), Math.sin(a + .07) * q(a + TAU + .07)); x.stroke(); }
    x.strokeStyle = g8(1); x.lineWidth = .03; x.beginPath(); for (let a = 0; a <= TAU; a += .08) x.lineTo(Math.cos(a) * q(a), Math.sin(a) * q(a)); x.stroke(); chew(18, .02);
  } else if (kind === 5) { // a register mark, quartered
    x.fillStyle = g8(1); x.beginPath(); x.arc(0, 0, .8, 0, TAU); x.fill(); x.fillStyle = g8(0); for (const a of [0, Math.PI]) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, .7, a, a + Math.PI / 2); x.fill(); }
    for (let i = 0; i < 13; i++) for (const s of [0, 1]) { const q = .1 + i * .046; x.strokeStyle = g8(1); x.lineWidth = .012; x.beginPath(); x.arc(0, 0, q, s * Math.PI, s * Math.PI + Math.PI / 2); x.stroke(); }
    line([[-.98, 0], [.98, 0]], .045, 0); line([[0, -.98], [0, .98]], .045, 0); line([[-.98, 0], [-.7, 0]], .03, 1); line([[.98, 0], [.7, 0]], .03, 1); line([[0, -.98], [0, -.7]], .03, 1); line([[0, .98], [0, .7]], .03, 1);
    x.fillStyle = g8(1); x.beginPath(); x.arc(0, 0, .09, 0, TAU); x.fill(); chew(24, .018);
  } else if (kind === 6) { // the skeleton of a leaf
    const W = yy => .62 * Math.pow(Math.sin(Math.PI * clamp((yy + .98) / 1.72) ** .85), .85); x.fillStyle = g8(.05, .94); x.beginPath(); for (let i = 0; i <= 40; i++) { const yy = lerp(-.98, .74, i / 40); x.lineTo(-W(yy), yy); } for (let i = 40; i >= 0; i--) { const yy = lerp(-.98, .74, i / 40); x.lineTo(W(yy), yy); } x.closePath(); x.fill(); x.strokeStyle = g8(1); x.lineWidth = .036; x.stroke(); x.save(); x.clip();
    line([[0, .98], [.02, .4], [-.01, -.3], [0, -.97]], .05, 1);
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const y0 = lerp(.7, -.86, (i + (s > 0 ? .5 : 0)) / 15), w = W(y0 - .2) + .1, pts = []; for (let k = 0; k <= 6; k++) pts.push([s * w * k / 6, y0 - .34 * (k / 6) ** .8]); line(pts, .024, 1); for (let k = 1; k < 8; k++) { const t = k / 8, X = s * w * t, Y = y0 - .34 * t ** .8; line([[X, Y], [X + s * r(-.03, .05), Y - r(.05, .12)], [X + s * r(-.05, .06), Y - r(.09, .14)]], .009, 1, .85); } }
    x.restore(); line([[0, .7], [r(-.05, .05), .99]], .05, 1);
  } else if (kind === 7) { // a fingerprint
    x.save(); x.beginPath(); x.ellipse(0, 0, .7, .95, 0, 0, TAU); x.clip(); x.fillStyle = g8(0, .96); x.fillRect(-1, -1, 2, 2); const px = r(0, 9), tw = r(-.35, .35);
    for (let k = 1; k < 17; k++) { const q = k * .066; let on = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU + 1.2, w = 1 + .07 * Math.sin(a * 2 + px) + .035 * Math.sin(a * 5 + px * 2 + q * 5), X = Math.cos(a) * q * .82 * w + tw * q * Math.sin(a) * .5, Y = Math.sin(a) * q * 1.12 * w + (Math.sin(a) > 0 ? q * .34 * Math.sin(a) : 0); if (R() < .035 && on.length > 2) { line(on, r(.034, .044), 1); on = []; } else on.push([X, Y]); } if (on.length > 1) line(on, .038, 1); }
    x.restore(); chew(60, .022);
  } else if (kind === 8) { // a ball made only of dots
    x.fillStyle = g8(0, .92); x.beginPath(); x.arc(0, 0, .93, 0, TAU); x.fill(); const c = Math.cos(.38), s = Math.sin(.38), st = .098;
    for (let i = -11; i <= 11; i++) for (let j = -11; j <= 11; j++) { const X = (i * c - j * s) * st, Y = (i * s + j * c) * st, q = X * X + Y * Y; if (q > .84) continue; const z = Math.sqrt(1 - q), l = clamp(X * -.45 + Y * -.55 + z * .7), v = Math.max(.12, l ** 1.15); x.fillStyle = g8(1); x.beginPath(); x.arc(X, Y, st * .72 * Math.sqrt(v), 0, TAU); x.fill(); }
    x.strokeStyle = g8(1); x.lineWidth = .022; x.beginPath(); x.arc(0, 0, .93, 0, TAU); x.stroke();
  } else { // a torn scrap of a halftone picture
    const pts = []; for (const [a, b, c, d, torn] of [[-.72, -.88, .74, -.82, 1], [.74, -.82, .7, .86, 0], [.7, .86, -.76, .8, 1], [-.76, .8, -.72, -.88, 0]]) { const n = torn ? 26 : 8; for (let i = 0; i < n; i++) { const t = i / n; pts.push([lerp(a, c, t) + (torn ? r(-.02, .02) : r(-.004, .004)), lerp(b, d, t) + (torn ? r(-.055, .055) : 0)]); } }
    x.fillStyle = g8(1); x.beginPath(); pts.forEach(p => x.lineTo(p[0], p[1])); x.closePath(); x.fill(); x.save(); x.clip(); x.fillStyle = g8(.02); x.fillRect(-.62, -.72, 1.24, 1.44);
    const mode = seed % 3, st = .058, c = Math.cos(.785), s = Math.sin(.785), tree = []; const grow = (X, Y, a, L, d) => { const X2 = X + Math.cos(a) * L, Y2 = Y + Math.sin(a) * L; tree.push([X, Y, X2, Y2, d]); if (d < 6) for (const k of [-1, 1]) grow(X2, Y2, a + k * r(.25, .62), L * r(.62, .86), d + 1); };
    for (let i = -22; i <= 22; i++) for (let j = -22; j <= 22; j++) { const X = (i * c - j * s) * st, Y = (i * s + j * c) * st; if (Math.abs(X) > .62 || Math.abs(Y) > .72) continue; const q = Math.hypot(X - .06, Y + .18), v = mode === 0 ? (q < .4 ? .95 : .18 + .2 * (Y + .7)) : mode === 1 ? .62 - .45 * Math.abs(Math.sin(X * 5 + Math.sin(Y * 4) * 1.4)) + .2 * Y : .9 * smooth(.95, .1, q) + .06; x.fillStyle = g8(1); x.beginPath(); x.arc(X, Y, st * .74 * Math.sqrt(clamp(v)), 0, TAU); x.fill(); }
    if (mode !== 1) { grow(.02, .74, -Math.PI / 2, .36, 0); for (const [a, b, c2, d, k] of tree) line([[a, b], [c2, d]], .05 * .68 ** k + .006, mode === 0 ? 0 : 0); }
    x.restore(); chew(20, .02);
  }
}

// ---------- shaders
const SHAPE = `
vec2 warp(vec2 p){return p+vec2(.075*sin(p.y*3.1+.6)+.03*sin(p.y*7.3+p.x*2.),.10*sin(p.x*2.7+1.1)+.03*sin(p.x*6.1-p.y*3.));}`;
const BACK_F = `uniform vec2 uRes,uC;uniform float uR,uDpr,uRot,uWind,uTwist,uForm,uG,uSteps,uFam1,uFam2,uLines,uOpen,uLight,uInkOn;uniform vec4 uTilt;uniform vec3 uGround,uInk,uLoud;out vec4 o;${NOISE}${SHAPE}
float ln(float ph,float w,float px){float d=abs(fract(ph+.5)-.5)/px;return 1.-smoothstep(w*.5,w*.5+1.,d);}
// one printed screen: value in, dots out
float dots(vec2 px,float v,float s){vec2 q=mat2(.7071,-.7071,.7071,.7071)*px/s;vec2 f=fract(q)-.5;float r=length(f);float t=sqrt(clamp(v,0.,1.))*.72;return (1.-smoothstep(t-.7/s,t+.7/s,r))*smoothstep(.02,.07,v);}
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)-uC;vec2 p=px/uR;vec2 full=(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)-uRes*.5)/uRes;
 vec2 q=p;q=vec2(uTilt.x*q.x+uTilt.y*q.y,-uTilt.y*q.x+uTilt.x*q.y);q.y/=uTilt.z;
 if(uForm>2.5&&uForm<3.5)q=warp(q);
 float r=max(length(q),1e-4),a=atan(q.y,q.x)-uRot;float l=log(r)+3.;float e=1./(r*uR);// e: one device px in log units and radians
 float tone=0.;float lines=0.;float loud=0.;
 float lightA=dot(normalize(p+1e-5),normalize(vec2(-.62,-.78)));
 float core=exp(-r*r*70.);
 if(uForm<.5){
  float tw=uTwist;float A=(a-tw*l)/6.28318;
  float f1=uFam1,f2=uFam2;vec2 s1=vec2(uG,uSteps);// slopes of the two families in turns per log unit
  float d1=A*f1-(l-uWind*3.9)*s1.x,d2=A*f2-(l-uWind*3.9)*s1.y;float g1=length(vec2(f1/6.28318+0.,s1.x+tw*f1/6.28318))*e,g2=length(vec2(f2/6.28318,s1.y+tw*f2/6.28318))*e;
  float fd=smoothstep(.0,.5,l)*(1.-smoothstep(1.2,2.3,r));
  lines=(ln(d1,.8*uDpr,g1)*smoothstep(.34,.1,g1)*.62+ln(d2,.8*uDpr,g2)*smoothstep(.34,.1,g2)*.4)*fd;
  tone=0.;
 }else if(uForm<1.5){
  float ph=(a*uSteps-l*uG)/6.28318;float n=fbm(vec2(cos(a)*r,sin(a)*r)*5.+3.);float arm=pow(.5+.5*cos(ph*6.28318),1.6);
  tone=(arm*.75+.16)*smoothstep(1.5,.12,r)*(.25+1.15*n)+.85*exp(-r*r*18.);float n2=fbm(vec2(cos(a),sin(a))*r*13.+9.);tone*=.55+.8*n2;tone=clamp(tone*.62,0.,1.);
  lines=ln(l*2.2,.7*uDpr,2.2*e)*.13*smoothstep(1.5,1.2,r);
 }else if(uForm<2.5){
  float w=(l-a/6.28318*uG)/uG;float f=fract(w);float ang=(a+6.28318*floor(w))*uSteps/6.28318;
  float tube=sqrt(max(0.,1.-pow(f*2.-1.,2.)));float cv=clamp((f-.42)*1.25*lightA+.55*tube-.12,0.,1.);
  float rib=ang+.42*sin(f*3.14159)-l*0.;float gg=uSteps/6.28318*e;float rl=.5+.5*sin(rib*6.28318+1.2*lightA);lines=ln(rib,1.3*uDpr,gg)*smoothstep(.4,.12,gg)*.12*tube;
  tone=cv*cv*mix(1.,.18+1.25*rl*rl,smoothstep(.5,.15,gg)*(.35+.65*tube))*.95*smoothstep(1.9,.8,r)*(.75+.5*fbm(p*7.));lines*=smoothstep(1.7,1.,r);lines=max(lines,ln(w,1.6*uDpr,e/uG)*.75*smoothstep(1.8,1.1,r));
 }else if(uForm<3.5){
  float ph=r*uSteps-a/6.28318;float g=uSteps/uR*1.15;float w=.5+.16*sin(a*3.+r*9.);float n=fbm(p*3.+5.);
  float d=abs(fract(ph)-.5);float cut=smoothstep(.27,.36,vn(vec2(a*r*uSteps*.42+floor(ph)*17.,floor(ph)*3.7)));
  float edge=1.-smoothstep(.92,1.02,length(p*vec2(1.24,.98))+.07*(n-.5));
  lines=(1.-smoothstep(w*.5-g,w*.5+g,d))*cut*(.34+.5*smoothstep(.25,.6,n))*edge*.72;tone=0.;
 }else{
  float w=(l-a/6.28318*uG)/uG;float f=fract(w);float k=floor(w);float ang=(a+6.28318*k)*uSteps/6.28318;float st=floor(ang),sf=fract(ang);float gg=uSteps/6.28318*e;
  float depth=smoothstep(3.35,.3,l);float sa=(st+.5)/uSteps*6.28318+uRot;float li=.5+.5*cos(sa+2.24);
  float tread=mix(.025,.80,li*li*li)*(1.-.80*depth);tread*=.62+.38*smoothstep(0.,.9,sf);
  float rail=smoothstep(.86,.875,f)*(1.-smoothstep(.985,1.,f));float bal=ln(ang*3.,1.*uDpr,gg*3.)*smoothstep(.4,.15,gg*3.);
  tone=tread*(1.-smoothstep(.83,.85,f));tone*=smoothstep(.0,.10,f);// shadow of the flight above
  tone+=rail*(.22+.6*li*li)*(1.-.5*depth);lines=max(ln(ang,1.3*uDpr,gg)*(1.-rail)*.55*smoothstep(.4,.12,gg),bal*step(.78,f)*step(f,.86)*.5)*(1.-.55*depth);
  lines=max(lines,(ln(w,1.6*uDpr,e/uG)+ln(w-.87,1.2*uDpr,e/uG))*.6*(1.-.5*depth));
 }
 float vg=smoothstep(.95,.35,length(full*vec2(1.05,1.)));
 tone*=mix(.55,1.,vg);
 float s=3.1*uDpr;float pr=dots(gl_FragCoord.xy,tone,s);
 // the one bright thing: a pinhole at the bottom of the spiral
 float pr2=0.;if(uInkOn>.5){float c0=log(r/.038);float ho=exp(-r*r/(.0042))*.9+.30*exp(-r*11.);pr2=max(1.-smoothstep(-.02,.02,r-.021),dots(gl_FragCoord.xy+1.7,ho*.9,s));pr2*=1.-uOpen;if(uForm>2.5&&uForm<3.5){pr2*=smoothstep(.1,.45,lines);lines*=1.-step(.5,pr2);}}
 float under=.004+.03*fbm(gl_FragCoord.xy/uDpr*.006)*vg;
 vec3 c=mix(uGround,uInk,under*mix(1.,.6,uLight));
 c=mix(c,mix(uGround,uInk,.94),clamp(pr*.86,0.,1.));c=mix(c,mix(uGround,uInk,.78),lines*uLines*(1.-.35*uOpen));
 c=mix(c,uLoud,pr2);o=vec4(c,1);}`;
const SEAT_V = `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform vec2 uRes;uniform float uDpr;out vec2 vU;out vec4 vC;flat out vec4 vB;out vec2 vP;out float vS;
void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vP=k*2.-1.;float s=sin(a.w),q=cos(a.w);float grow=1.+b.w*.5;vP*=grow;vec2 d=mat2(q,s,-s,q)*vP*a.z;vec2 p=(a.xy+d)*uDpr;
 vB=b;vC=c;vS=a.z*uDpr;vU=vP*.5+.5;gl_Position=vec4(p/uRes*vec2(2,-2)+vec2(-1,1),0,1);if(b.z<.004||a.z<.2)gl_Position=vec4(9.);}`;
// b: atlas cell, tone multiplier, alpha, ring; c: colour of the ink, w = how wet the ink is
const SEAT_F = `in vec2 vU;in vec4 vC;flat in vec4 vB;in vec2 vP;in float vS;uniform sampler2D uT;uniform vec3 uGround,uLoud;uniform vec2 uGrid;uniform float uDpr;out vec4 o;
void main(){vec2 m=clamp(vU,0.,1.);vec2 cell=vec2(mod(vB.x,uGrid.x),floor(vB.x/uGrid.x));vec2 uv=(cell+mix(vec2(.012),vec2(.988),m))/uGrid;
 vec4 t=texture(uT,uv);float in1=step(max(abs(vP.x),abs(vP.y)),1.);float al=t.a*in1;float v=t.a>.001?t.r/t.a:0.;
 vec3 k=mix(uGround,vC.rgb,v*vB.y);vec4 r=vec4(k,1.)*al*vB.z;
 if(vB.w>.01){float d=length(vP)*vS;float R=vS*1.22;float ring=1.-smoothstep(.6*uDpr,1.5*uDpr,abs(d-R));float an=atan(vP.y,vP.x);ring*=step(.09,abs(fract(an/1.5708)-.5)*2.-0.)*vB.w;r=vec4(uLoud*ring,ring)+r*(1.-ring);}
 o=r;}`;

const gcd2 = x => x - TAU * Math.round(x / TAU);
export default {
  id: 'spiral', name: 'Spiral', line: 'Everything you taught it, seated on one spiral that never reaches the bottom.',
  options: [
    { key: 'form', label: 'Shape', type: 'select', values: [['seed', 'Seed head'], ['galaxy', 'Galaxy'], ['ammonite', 'Ammonite'], ['finger', 'Fingerprint'], ['stairs', 'Staircase, from the top']], default: 'seed' },
    { key: 'arms', label: 'Arms', type: 'range', min: 1, max: 5, step: 1, default: 2 },
    { key: 'winding', label: 'Winding', type: 'range', min: 0, max: 1, step: .05, default: .35 },
    { key: 'ink', label: 'Ink', type: 'select', values: [['one', 'New ones in the loud ink'], ['types', 'A colour for each kind'], ['none', 'No colour']], default: 'one' },
    { key: 'turning', label: 'Turning', type: 'range', min: 0, max: 1, step: .05, default: .4 },
  ],
  create(canvas, ctx) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl) throw new Error('This world needs WebGL2');
    const reduced = !!ctx.reduced;
    let C = inks(ctx.palette), W = 1, H = 1, dpr = 1, o = { form: 'seed', arms: 2, winding: .35, ink: 'one', turning: .4 }, dead = false;
    let items = [], M = 987, G = null, seatOf = new Map(), born = new Map(), lift = new Map(), first = true, stamp = 0, now = 0;
    let quiet = 0, moved = 0, wind = 0, windV = 0, spin = 0, spinV = 0, drag = null, foc = null, focK = 0, focItem = null, hover = null, sheetDirty = true, morph = 1, dirtyFocus = true;
    let P, atlas, focTex, sheet, buf, vao, data = new Float32Array(12 * 4096);
    let live = [], order = [];

    function start() {
      if (dead) return;
      P = { back: program(gl, QUAD, BACK_F), seat: program(gl, SEAT_V, SEAT_F) }; sheet = new Sheet(gl); sheetDirty = true; dirtyFocus = true;
      const rows = Math.ceil(KINDS * VAR / COLS), cv = document.createElement('canvas'); cv.width = CELL * COLS; cv.height = CELL * rows; const x = cv.getContext('2d');
      for (let k = 0; k < KINDS; k++) for (let v = 0; v < VAR; v++) { const i = k * VAR + v; x.save(); x.translate((i % COLS + .5) * CELL, (Math.floor(i / COLS) + .5) * CELL); x.beginPath(); x.rect(-CELL / 2, -CELL / 2, CELL, CELL); x.clip(); x.scale(CELL * .485, CELL * .485); mark(x, k, 101 + i * 77 + v); x.restore(); }
      atlas = gl.createTexture(); upload(gl, atlas, cv, true, gl.LUMINANCE_ALPHA); cv.width = cv.height = 0; P.rows = rows; focTex = gl.createTexture();
      buf = gl.createBuffer(); vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
    }

    // ---------- the lattice for this shape and these options
    const capacity = n => n <= 620 ? 987 : n <= 1050 ? 1597 : 2584;
    function geometry() {
      const f = FORMS[o.form] ?? 0, a = SPAN / M, w = +o.winding, arms = Math.round(+o.arms); G = { f, a, arms, twist: 0, near: .15 };
      if (f === 0) {
        G.twist = (w - .35) * 3.2; let best = 9; for (let k = 1; k < 400; k++) best = Math.min(best, Math.hypot(a * k, gcd2(k * GOLD + G.twist * a * k)));
        G.near = Math.min(best, .19);
        // the two families of arms the eye sees: the shortest steps in the lattice, one winding each way
        const steps = []; for (const k of [5, 8, 13, 21, 34, 55, 89, 144]) { const d = gcd2(k * GOLD + G.twist * a * k); steps.push([Math.hypot(a * k, d), k, d]); } steps.sort((p, q) => p[0] - q[0]); const s1 = steps[0], s2 = steps.find(s => s[2] * s1[2] < 0) || steps[1];
        G.fam = [s1[1], s2[1]].map(F => { const m = Math.round(F * GOLD / TAU); return [F, (F * GOLD / TAU - m) / a]; });
      } else if (f === 1) { G.twist = 1.3 + w * 3.4; G.A = arms + 1; G.near = 1.15 * Math.sqrt(TAU * a) * .62; }
      else if (f === 2 || f === 4) { G.K = f === 2 ? arms + 2 : arms + 1; G.g = f === 2 ? lerp(.98, .6, w) : lerp(.95, .55, w); const u = f === 2 ? 1 : .72; const q = M / G.K / (SPAN / G.g); G.per = q; G.near = Math.min(TAU / q, G.g * u / G.K); G.u = u; }
      else { G.rows = Math.round(lerp(2, 5, w)); G.ring = 1.5 / Math.sqrt(M / Math.PI); G.near = G.ring; }
    }
    const inv = [0, 0];
    /** seat i -> [x, y, radius, turn, u] around the centre in units of the fitted circle. u 0 = deep inside, 1 = off the sheet */
    function place(i, wd, rot, open, out) {
      const f = G.f; let u = (i + .5) / M + wd; u -= Math.floor(u); let l, th, s;
      if (f === 0) { l = u * SPAN; th = i * GOLD + G.twist * l; s = G.near; }
      else if (f === 1) { const A = G.A, j = (i * .6180339887) % 1 - .5; l = u * SPAN; th = (i % A) / A * TAU + G.twist * l + Math.sign(j) * Math.pow(Math.abs(j * 2), 1.25) * (Math.PI / A) * 1.02; s = G.near * (.44 + .46 * h01(i, 5)); }
      else if (f === 2 || f === 4) { const K = G.K, row = i % K, q = Math.floor(i / K); u = (q + .5) / Math.floor(M / K) + wd; u -= Math.floor(u); l = u * SPAN; th = (l - .0) / G.g * TAU; l += ((row + .5) / K * G.u + (f === 4 ? .07 : 0)) * G.g; s = G.near; }
      else { const rr = 1.5 * Math.sqrt(u); th = rr / G.ring * TAU; l = Math.log(Math.max(rr, .02)) + EDGE; s = G.ring / Math.max(rr, .02); }
      if (open) { th -= open * 1.5 * (1 - l / SPAN); l += open * .62 * (1 - l / SPAN) ** 1.2; }
      let r = Math.exp(l - EDGE), t = th + rot, x = Math.cos(t) * r, y = Math.sin(t) * r, sz = s * r * .5;
      if (f === 1) { y *= .56; const c = Math.cos(-.42), n = Math.sin(-.42);[x, y] = [x * c - y * n, x * n + y * c]; sz *= 1.1; }
      if (f === 3) { let qx = x, qy = y; for (let k = 0; k < 5; k++) { inv[0] = qx + .075 * Math.sin(qy * 3.1 + .6) + .03 * Math.sin(qy * 7.3 + qx * 2) - x; inv[1] = qy + .10 * Math.sin(qx * 2.7 + 1.1) + .03 * Math.sin(qx * 6.1 - qy * 3) - y; qx -= inv[0]; qy -= inv[1]; } x = qx; y = qy; }
      out[0] = x; out[1] = y; out[2] = sz; out[3] = Math.atan2(y, x) + Math.PI / 2; out[4] = u;
    }

    // ---------- who sits where. a type keeps to its own arm, a seed picks how deep it sits
    let want = new Float32Array(0);
    function seat() {
      const cap = Math.max(M, capacity(items.length)), key = cap + '|' + o.form + '|' + o.arms; if (key !== seat.key) { seatOf.clear(); M = cap; seat.key = key; }
      geometry(); const alive = new Set(items.map(i => i.id)); for (const k of [...seatOf.keys()]) if (!alive.has(k)) seatOf.delete(k);
      const taken = new Uint8Array(M); for (const s of seatOf.values()) taken[s] = 1; const arms = clamp(Math.round(+o.arms), 1, 5), sect = new Float32Array(M), dep = new Float32Array(M), tmp = [0, 0, 0, 0, 0], rowed = G.f === 2 || G.f === 4;
      for (let i = 0; i < M; i++) { place(i, 0, 0, 0, tmp); const lr = Math.log(Math.max(1e-3, Math.hypot(tmp[0], tmp[1]))); dep[i] = lr; let v = (Math.atan2(tmp[1], tmp[0]) - lr * .9) / TAU * (rowed ? 1 : G.f === 1 ? 1 : arms); sect[i] = v - Math.floor(v); }
      for (const it of seatingOrder(items)) {
        if (seatOf.has(it.id)) continue; const ty = typeIndex(it.type), ws = (ty * 3 % 10 + .5) / 10 + (h01(it.seed, 3) - .5) * .07, wl = lerp(-1.72, -.13, Math.pow(h01(it.seed, 9), .62)); let b = -1, bd = 1e9;
        for (let i = 0; i < M; i++) { if (taken[i]) continue; let d = Math.abs(sect[i] - ws); d = Math.min(d, 1 - d); const far = dep[i] - wl, q = d * d * 9 + far * far * (dep[i] > -.03 ? 9 : 1) + (dep[i] > .0 ? 1.2 : 0) + (dep[i] < -2.2 ? 1 : 0); if (q < bd) { bd = q; b = i; } }
        if (b < 0) b = h01(it.seed) * M | 0; taken[b] = 1; seatOf.set(it.id, b);
      }
      order = items.map(it => ({ it, s: seatOf.get(it.id), k: typeIndex(it.type) * VAR + it.seed % VAR, ty: typeIndex(it.type) })); const by = new Map(order.map(q => [q.s, q])); live = by;
      const fresh = [...items].sort((a, b) => (a.age ?? 1) - (b.age ?? 1)), cut = Math.max(Math.min(.12, fresh[Math.floor(fresh.length * .3)]?.age ?? 0), fresh[Math.min(2, fresh.length - 1)]?.age ?? 0); for (const q of order) q.wet = (q.it.age ?? 1) <= cut;
    }
    const tint = q => o.ink === 'types' ? C.types[q.ty] : o.ink === 'one' && q.wet ? C.loud : C.ink;

    // ---------- pointer
    const onWheel = e => { e.preventDefault(); const d = clamp(e.deltaY * (e.deltaMode ? 24 : 1), -160, 160); quiet = 0; if (reduced) { wind -= d * .00022; } else windV -= d * .0011; };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    const centre = () => [W / 2, H / 2, Math.min(W, H) * .5 * (Math.min(W, H) < 360 ? .93 : .955) * lerp(1, 1.16, smooth(1.4, 2, H / W))];
    let hits = []; // [x, y, radius, item] in drawing order

    function push(n, x, y, s, r, cell, tone, al, ring, c, wet) { const i = n * 12; data[i] = x; data[i + 1] = y; data[i + 2] = s; data[i + 3] = r; data[i + 4] = cell; data[i + 5] = tone; data[i + 6] = al; data[i + 7] = ring; data[i + 8] = c[0]; data[i + 9] = c[1]; data[i + 10] = c[2]; data[i + 11] = wet; }
    function frame(t, dt, ptr) {
      if (dead || gl.isContextLost() || !P) return; dt = clamp(dt || 0, 0, .05); now = t; ptr = ptr || { inside: false };
      const f = G.f, [cx, cy, R] = centre(), speed = reduced ? 0 : +o.turning;
      // drag: around the middle turns it, toward or away from the middle winds it
      if (ptr.down && ptr.inside !== false) { const x = ptr.x - cx, y = ptr.y - cy, r = Math.max(24, Math.hypot(x, y)), a = Math.atan2(y, x); if (drag) { const da = gcd2(a - drag.a), dl = Math.log(r / drag.r); spin += da; wind += dl / SPAN; moved += (Math.abs(da) + Math.abs(dl)) * r; if (dt > 0) { spinV = lerp(spinV, da / dt, .3); windV = lerp(windV, dl / SPAN / dt, .3); } } drag = { a, r }; }
      else { drag = null; moved = 0; if (!reduced) { spin += spinV * dt; wind += windV * dt; } const k = Math.exp(-dt * 3.2); spinV *= k; windV *= k; }
      const T = reduced ? 0 : t, rot = spin + T * .045 * speed, wd = wind + Math.sin(T * .06) * .02 * speed;
      // left alone for a while it winds itself home, so she never comes back to an empty middle
      quiet = ptr.down || Math.abs(windV) > .004 || foc ? 0 : quiet + dt; if (quiet > 7 && !reduced) wind = lerp(wind, Math.round(wind), 1 - Math.exp(-dt * .5));
      focK = reduced ? (foc ? 1 : 0) : ease(focK, foc ? 1 : 0, dt, 4.6); if (foc) focItem = foc; else if (focK < .002) focItem = null;
      const open = focK, small = Math.min(W, H) < 360, tmp = [0, 0, 0, 0, 0]; if (morph < 1) morph = reduced ? 1 : Math.min(1, morph + dt / .9); const mk = smooth(0, 1, morph);
      if (data.length < (M + 8) * 12) data = new Float32Array((M + 8) * 12);
      const few = f === 0 ? lerp(1.4, 1, clamp(items.length / 70)) : f === 3 ? 1 : lerp(1.3, 1, clamp(items.length / 160)); let n = 0; const later = []; hits = []; const Lx = -.62, Ly = -.78, ghost = mix3(C.ground, C.ink, C.dark ? .86 : .85);
      const base = f === 3 ? 0 : f === 4 ? .0 : f === 1 ? .5 : f === 2 ? .46 : lerp(1, .8, clamp(items.length / 250));
      for (let i = 0; i < M; i++) {
        const q = live.get(i); if (!q && base === 0) continue; place(i, wd, rot, open, tmp); let x = cx + tmp[0] * R, y = cy + tmp[1] * R, s = tmp[2] * R, a = tmp[3]; const u = tmp[4];
        if (!q) { // an empty seat. the light falls across the sheet and stays put while the seeds move through it
          if (x < -s || y < -s || x > W + s || y > H + s) continue;
          const r = Math.hypot(tmp[0], tmp[1]), d = (tmp[0] * Lx + tmp[1] * Ly) / Math.max(r, .001); let v = .5 + .5 * d; v = Math.pow(v, 1.7) * .9 + .1; v *= smooth(2.5, .7, r) * .7 + .3; if (f === 0) v = Math.max(v, .9 * smooth(.95, .12, r)); if (f === 1) v = .5 * h01(i, 8) * smooth(1.4, .1, r) + .1;
          const e = smooth(0, .05, u) * (1 - smooth(.97, 1, u)), sz = s * lerp(.3, .92, v) * (f === 1 ? .7 : 1); push(n++, x, y, sz * mk, a, 40 + (i * 7 % 4), 1, base * e * lerp(.3, 1, v) * (1 - open * .5), 0, ghost, 0); continue;
        }
        const b = born.get(q.it.id); let g = 1; if (b != null && !reduced) { g = clamp((t - b) / .9); if (t < b - .1) g = 1; } else if (b != null) g = clamp((t - b) / .4);
        let al = smooth(0, .035, u) * (1 - smooth(.985, 1, u)), k = 1; if (g < 1) { if (reduced) al *= g; else { const e = 1 - (1 - g) ** 3, th = (1 - e) * 4.2, rr = 1 + (1 - e) * 2.2, dx = x - cx, dy = y - cy, c = Math.cos(th), sn = Math.sin(th); x = cx + (dx * c - dy * sn) * rr; y = cy + (dx * sn + dy * c) * rr; k = lerp(2.4, 1, e); a += th; al *= smooth(0, .25, g); } }
        let L = lift.get(q.it.id) || 0; const isF = focItem && q.it.id === focItem.id;
        const wantL = hover === q.it.id && !isF ? 1 : 0; L = reduced ? wantL : ease(L, wantL, dt, 13); if (L > 0) lift.set(q.it.id, L); else lift.delete(q.it.id);
        const min = small ? 2.6 : 3.2; s = Math.max(s * (f === 1 ? 1.35 : f === 3 ? 1.12 : 1.0), min * smooth(0, .2, u)) * k * few; s = lerp(s, Math.max(s * 1.35, small ? 17 : 26), L); if (isF) { later.push([q, x, y, s, a, L]); continue; }
        if (L > 0) { later.push([q, x, y, s, a, L, al]); continue; }
        push(n++, x, y, s * mk, a, q.k, 1, al * (1 - open * .55), 0, tint(q), 0); hits.push([x, y, s, q.it]);
      }
      let F = null, cross = null;
      for (const [q, x, y, s, a, L, al] of later) { if (focItem && q.it.id === focItem.id) { F = [q, x, y, s, a]; continue; } push(n++, x, y, s, a, q.k, 1, al, L, tint(q), 0); hits.push([x, y, s, q.it]); if (hover === q.it.id) cross = [x, y, L * (small ? .5 : .85), s * 1.42]; }

      const w = canvas.width, h = canvas.height; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      const B = P.back, u = B.u; gl.useProgram(B.p); gl.uniform2f(u.uRes, w, h); gl.uniform2f(u.uC, cx * dpr, cy * dpr); gl.uniform1f(u.uR, R * dpr); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uRot, rot); gl.uniform1f(u.uTwist, G.twist); gl.uniform1f(u.uForm, f);
      const tilt = f === 1 ? [Math.cos(-.42), Math.sin(-.42), .56, 0] : [1, 0, 1, 0]; gl.uniform4f(u.uTilt, ...tilt); let ug = 0, us = 0;
      if (f === 0) { ug = G.fam[0][1]; us = G.fam[1][1]; gl.uniform1f(u.uFam1, G.fam[0][0]); gl.uniform1f(u.uFam2, G.fam[1][0]); }
      if (f === 1) { ug = G.twist * G.A; us = G.A; } if (f === 2) { ug = G.g; us = G.per; } if (f === 3) us = 1 / G.ring * G.rows; if (f === 4) { ug = G.g; us = Math.round(G.per); }
      gl.uniform1f(u.uG, ug); gl.uniform1f(u.uSteps, us); gl.uniform1f(u.uWind, wd + .5 / M); gl.uniform1f(u.uLines, f === 0 ? .5 : 1); gl.uniform1f(u.uOpen, open); gl.uniform1f(u.uLight, C.dark ? 0 : 1); gl.uniform1f(u.uInkOn, 1);
      gl.uniform3fv(u.uGround, C.ground); gl.uniform3fv(u.uInk, C.ink); gl.uniform3fv(u.uLoud, o.ink === 'none' ? C.ink : C.loud); gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const S = P.seat; gl.useProgram(S.p); gl.bindVertexArray(vao); gl.uniform2f(S.u.uRes, w, h); gl.uniform1f(S.u.uDpr, dpr); gl.uniform3fv(S.u.uGround, C.ground); gl.uniform3fv(S.u.uLoud, o.ink === 'none' ? C.ink : C.loud); gl.uniform2f(S.u.uGrid, COLS, P.rows); gl.uniform1i(S.u.uT, 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlas); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (n) { gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * 12), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
      if (F) { // the one you picked, printed again at full size
        const [q, x, y, s, a] = F; if (dirtyFocus !== q.it.id) { const cv = document.createElement('canvas'), Z = 1024; cv.width = cv.height = Z; const g = cv.getContext('2d'); g.translate(Z / 2, Z / 2); g.scale(Z * .485, Z * .485); mark(g, q.ty, 101 + q.k * 77 + q.k % VAR, true); upload(gl, focTex, cv, true, gl.LUMINANCE_ALPHA); dirtyFocus = q.it.id; cv.width = cv.height = 0; }
        const e = open, big = Math.min(W, H) * (small ? .25 : .215), X = lerp(x, cx, e), Y = lerp(y, cy, e), Z = lerp(s, big, e); gl.bindTexture(gl.TEXTURE_2D, focTex); gl.uniform2f(S.u.uGrid, 1, 1); push(0, X, Y, Z, gcd2(a) * (1 - e) + (reduced ? 0 : Math.sin(t * .4) * .05 * e), 0, 1, 1, e, tint(q), 0); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, 12), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); hits.push([X, Y, Z, q.it]); if (!cross) cross = [X, Y, e * .5, Z * 1.32];
      }
      gl.bindVertexArray(null);
      if (sheetDirty) { sheet.paint({ w: W, h: H, dpr, C, seed: 5, lines: ['Each seed turns 137.5 degrees from the one before it. Nobody drew the arms, they turn up by themselves when you count far enough. Empty seats are for things you have not told it yet.'] }); sheetDirty = false; }
      sheet.draw(W, H, dpr, C, C.dark ? .62 : .5, cross, 0);
      hover = ptr.inside && !ptr.down ? hit(ptr.x, ptr.y)?.id ?? null : ptr.down ? hover : null;
    }
    function hit(x, y) { if (moved > 8) return null; /* the click that ends a drag is not a choice */ let b = null, bd = 1e9; for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i], d = Math.hypot(q[0] - x, q[1] - y), r = Math.max(q[2], 9); if (d > r) continue; const k = d / r; if (focItem && q[3].id === focItem.id) return q[3]; if (k < bd) { bd = k; b = q[3]; } } return b; }
    const unguard = guard(canvas, start); start(); geometry(); seat();
    document.fonts?.ready?.then(() => { sheetDirty = true; });
    return {
      setData(list) { const known = new Set(items.map(i => i.id)); items = list || []; seat(); if (!first) { let k = 0; for (const it of items) if (!known.has(it.id)) born.set(it.id, now + Math.min(k++, 8) * .07); } else if (items.length) first = false; const ids = new Set(items.map(i => i.id)); for (const k of born.keys()) if (!ids.has(k)) born.delete(k); if (foc) foc = items.find(i => i.id === foc.id) || null; if (focItem) focItem = items.find(i => i.id === focItem.id) || null; },
      setOptions(opts) { const was = o.form; o = { ...o, ...opts }; if (!FORMS.hasOwnProperty(o.form)) o.form = 'seed'; seat(); if (was !== o.form) morph = 0; },
      setPalette(p) { C = inks(p); sheetDirty = true; },
      resize(w, h, d = 1) { W = Math.max(1, w); H = Math.max(1, h); dpr = Math.min(d || 1, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); sheetDirty = true; },
      frame, hit,
      focus(it) { foc = it ? items.find(i => i.id === it.id) || null : null; },
      destroy() { if (dead) return; dead = true; canvas.removeEventListener('wheel', onWheel); unguard(); hits = []; items = []; live = new Map(); order = []; gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    };
  },
};
