// sky.js: a night sky over the mountains. Every memory is a star, every type of memory is its own constellation.
import { Sheet, inks } from './lib-a.js';
const TYPES = ['how-i-work', 'like', 'dislike', 'idea', 'history', 'decision', 'lesson', 'person', 'fact', 'reference'];
const NAMES = ['How I work', 'Likes', 'Dislikes', 'Ideas', 'History', 'Decisions', 'Lessons', 'People', 'Facts', 'References'];
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// one drawing per type: a nib, a heart, a scorpion, a kite, an hourglass, scales, an open book, someone waving, a key, a crane
const FIGURES = [
  { n: [[.04, -1], [-.44, -.12], [.42, -.06], [-.3, .42], [.3, .46], [.01, .06], [-.2, 1], [.24, .98]], e: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [0, 5], [3, 6], [4, 7], [6, 7]] },
  { n: [[0, -.92], [-.55, -.38], [-.93, .2], [-.76, .72], [-.3, .82], [.02, .42], [.38, .86], [.82, .68], [.9, .12], [.5, -.42]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]] },
  { n: [[-.98, .62], [-.62, .94], [-.5, .46], [.02, .88], [-.2, .18], [.04, -.12], [.18, -.48], [.42, -.84], [.8, -.82], [.98, -.46], [.74, -.2]], e: [[0, 2], [1, 2], [2, 4], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10]] },
  { n: [[.08, 1], [.66, .3], [.0, -.36], [-.6, .36], [.04, .34], [.16, -.66], [-.08, -.86], [.18, -1.08]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [4, 2], [3, 4], [4, 1], [2, 5], [5, 6], [6, 7]] },
  { n: [[-.62, .94], [.6, .98], [.34, .46], [.02, .02], [-.36, .42], [-.32, -.44], [-.6, -.96], [.62, -.92], [.36, -.42]], e: [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3], [3, 5], [5, 6], [6, 7], [7, 8], [8, 3]] },
  { n: [[.02, .98], [0, .62], [-.8, .5], [.82, .66], [-1.04, -.12], [-.56, -.16], [.6, .02], [1.06, 0], [.02, -.86], [-.4, -.98], [.42, -.95]], e: [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5], [4, 5], [3, 6], [3, 7], [6, 7], [1, 8], [8, 9], [8, 10]] },
  { n: [[0, -.5], [.02, .46], [-.48, .72], [-.98, .56], [-.94, -.4], [-.46, -.26], [.5, .74], [1, .54], [.93, -.42], [.48, -.24]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6], [6, 7], [7, 8], [8, 9], [9, 0]] },
  { n: [[.04, 1], [0, .58], [-.42, .42], [.4, .5], [-.7, -.06], [.78, .92], [.02, -.14], [-.32, -.56], [-.44, -1], [.36, -.54], [.42, -1.02]], e: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [1, 6], [6, 7], [7, 8], [6, 9], [9, 10]] },
  { n: [[-.9, .5], [-.6, .88], [-.2, .66], [-.24, .22], [-.68, .1], [.26, -.2], [.74, -.62], [.98, -.4], [1.0, -.86], [.52, -.86]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [3, 5], [5, 6], [6, 7], [6, 8], [5, 9]] },
  { n: [[-1.04, .3], [-.66, .3], [-.2, .02], [.02, .5], [.34, .94], [.4, -.08], [.12, -.42], [.3, -.96], [.9, -.2], [1.02, .1]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 5], [2, 6], [6, 7], [7, 5], [5, 8], [5, 9]] },
];
const WIDE = [[.5, .2], [.115, .25], [.895, .63], [.31, .17], [.7, .15], [.36, .6], [.17, .66], [.545, .62], [.725, .57], [.895, .2]];
const TALL = [[.7, .1], [.27, .13], [.74, .9], [.25, .37], [.74, .3], [.27, .6], [.73, .5], [.25, .83], [.74, .7], [.5, .235]];

// ---------- small tools
const rnd = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const s2l = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, l2s = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
function lab(hex) {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0, r = s2l((n >> 16) / 255), g = s2l((n >> 8 & 255) / 255), b = s2l((n & 255) / 255);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
const lch = (L, C, h) => [L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)];
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function rgb(c) { // oklab to srgb 0..1
  const l = (c[0] + .3963377774 * c[1] + .2158037573 * c[2]) ** 3, m = (c[0] - .1055613458 * c[1] - .0638541728 * c[2]) ** 3, s = (c[0] - .0894841775 * c[1] - 1.291485548 * c[2]) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(x => clamp(l2s(Math.max(0, x))));
}
function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(t); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp sampler2D;\n' + src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s);
  }
  gl.linkProgram(p); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
function target(gl, w, h) {
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fb); } };
}

// ---------- shaders
const NOISE = `
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 nd(vec2 x){vec2 i=floor(x),f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
 float a=h1(i),b=h1(i+vec2(1,0)),c=h1(i+vec2(0,1)),d=h1(i+vec2(1,1));
 return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
const mat2 M=mat2(.8,-.6,.6,.8);
float fbm(vec2 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*vn(p);p=M*p*2.03+7.1;a*=.5;}return s;}
float rid(vec2 p,int o){float s=0.,a=.5,w=1.;for(int i=0;i<o;i++){float n=1.-abs(vn(p)*2.-1.);n*=n;s+=a*n*w;w=clamp(n*1.6,0.,1.);p=M*p*2.05+3.7;a*=.55;}return s;}`;
const QUAD = `void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

// the Milky Way, painted once in the plane of the turning sky: r light, g warmth, b rose nebulae, a dust
const MILKY = `uniform float uSize,uTilt;out vec4 o;${NOISE}
void main(){vec2 p=(gl_FragCoord.xy/uSize*2.-1.);float c=cos(uTilt),s=sin(uTilt);p=mat2(c,-s,s,c)*p;
 vec2 C=vec2(.55,-2.62);float R=2.72;vec2 v=p-C;float d=length(v)-R;float l=atan(v.x,v.y)*R;
 vec2 q=vec2(l,d);
 vec2 wp=vec2(fbm(q*4.+3.,4),fbm(q*4.+17.,4))-.47;
 float bulge=exp(-pow((l-.52)/.34,2.));
 float w=.115+.10*bulge+.05*(fbm(vec2(l*2.4,4.),3)-.5);
 float dd=d+.05*wp.y;
 float body=exp(-pow(abs(dd)/w,1.55)),wide=exp(-pow(abs(dd)/(w*2.3),1.5));
 float cl=fbm(q*6.+wp*.9+2.,8),cl2=fbm(q*23.+wp*1.5+9.,7);
 float light=body*(.26+1.15*smoothstep(.26,.76,cl))*(.45+1.1*cl2)+wide*.17*(.4+1.2*cl);
 light*=1.+.85*bulge;light*=mix(.6,1.,smoothstep(-1.4,.1,l));
 // the great rift: branching dark lanes, thicker toward the bulge, crumbling into small dark clouds at the edges
 vec2 a=vec2(q.x*3.4,q.y*9.)+wp*1.5;
 float r1=rid(a+vec2(1.3,.4),8),r2=rid(vec2(q.x*8.+q.y*7.,q.y*12.-q.x*4.)+wp*1.5,8);
 float g1=fbm(q*vec2(13.,21.)+wp*2.+31.,8),g2=fbm(q*47.+wp*2.+3.,6);
 float core=exp(-pow((dd-.012-.03*sin(l*4.+1.))/(w*.46),2.));
 float dust=core*smoothstep(.30,.95,r1+.75*(g1-.5))*2.7+body*smoothstep(.5,1.0,r2+.8*(g1-.45))*1.5+body*smoothstep(.50,.78,g1)*1.35+(core+.25*body)*smoothstep(.45,.75,g2)*.8;
 dust*=.55+.6*smoothstep(-.9,.5,l);
 float tr=exp(-dust*1.15);
 float knots=pow(vn(q*110.),5.)*body*.9+pow(vn(q*61.+5.),7.)*body*1.2+pow(vn(q*230.+8.),3.)*body*.35;
 light=light*tr*(.86+.28*vn(q*300.))+knots*tr*.5;
 float neb=0.;for(int i=0;i<7;i++){float fi=float(i);vec2 k=vec2(-1.1+fi*.29+.1*h1(vec2(fi,2.)),(h1(vec2(fi,7.))-.5)*.15);float rr=length(q-k+wp*.05);neb+=exp(-pow(rr/(.012+.02*h1(vec2(fi,4.))),1.2))*(.5+h1(vec2(fi,9.)));}
 float warm=clamp(.10+bulge*.85+dust*.20*body-.16*cl2,0.,1.);
 o=vec4(clamp(light*.78,0.,1.),warm,clamp(neb*(.4+cl2)*tr,0.,1.),clamp(dust*body*.42,0.,1.));}`;

// mountains: a real height field walked once per pixel. r light from the sky, g light from the side, b distance, a cover
const LAND = `uniform vec2 uRes,uOff,uSeed;uniform float uH,uBase,uSS;out vec4 o;${NOISE}
float ter(vec2 x,int oc){vec2 p=x*.56;float s=0.,a=.56,w=1.;vec2 d=vec2(0);for(int i=0;i<oc;i++){vec3 n=nd(p);float v=2.*n.x-1.;float r=1.-sqrt(v*v+.0016);r*=r;d+=n.yz*(i<3?.5:.9);s+=a*r*w/(1.+.22*dot(d,d));w=clamp(r*1.7+.12,0.,1.);a*=.52;p=M*p*2.04+1.7;}return s;}
float env(vec2 p){float z=smoothstep(3.2,9.,p.y);float x=p.x;float pk=exp(-pow((x-3.3)/2.3,2.))*.72+exp(-pow((x+3.9)/1.9,2.))*.50;return z*(.62+pk)+.04*smoothstep(1.,4.,p.y);}
float hgt(vec2 p,int oc){return 2.25*ter(p+uSeed,oc)*env(p);}
vec4 shade(vec2 fc){vec2 px=vec2(fc.x-uRes.x*.5,fc.y-(uRes.y-uBase))/uH;
 vec3 rd=normalize(vec3(px.x*1.55,px.y*1.55,1.));vec3 ro=vec3(0.,.16,0.);float t=3.,pt=3.,h=1.;bool hit=false;
 for(int i=0;i<240;i++){vec3 p=ro+rd*t;h=p.y-hgt(p.xz,7);if(h<.0002*t){hit=true;break;}if(t>17.||p.y>2.6)break;pt=t;t+=max(.26*h,.0035*t);}
 if(!hit)return vec4(0);
 for(int i=0;i<5;i++){float m=.5*(pt+t);vec3 p=ro+rd*m;if(p.y<hgt(p.xz,7))t=m;else pt=m;}
 vec3 p=ro+rd*t;float e=.0011*t;float c=hgt(p.xz,10);
 vec3 n=normalize(vec3(hgt(p.xz-vec2(e,0),10)-hgt(p.xz+vec2(e,0),10),2.*e,hgt(p.xz-vec2(0,e),10)-hgt(p.xz+vec2(0,e),10)));
 vec3 n2=normalize(vec3(hgt(p.xz-vec2(.1,0),5)-hgt(p.xz+vec2(.1,0),5),.2,hgt(p.xz-vec2(0,.1),5)-hgt(p.xz+vec2(0,.1),5)));
 float alt=c;float sn=smoothstep(.36,.62,n.y+.12*(vn(p.xz*14.)-.5)+.25*(alt-.62))*smoothstep(.2,.5,alt+.2*vn(p.xz*5.));
 float alb=mix(.17+.09*vn(p.xz*22.),.94,sn);
 vec3 L=normalize(vec3(-.78,.42,-.25));
 float dif=clamp(dot(n,L),0.,1.)*(.35+.65*clamp(dot(n2,L)*1.5+.25,0.,1.));
 float sky=(.45+.55*n.y)*(.55+.45*clamp(n2.y*1.2,0.,1.));
 float hz=1.-exp(-pow(max(t-3.,0.)*.105,1.5));hz=max(hz,(1.-smoothstep(.0,.34,p.y))*.86);
 return vec4(alb*sky,alb*dif,hz,1.);}
void main(){vec4 s=vec4(0);vec2 f=gl_FragCoord.xy+uOff;
 int n=int(uSS);for(int i=0;i<n;i++){vec2 j=n==2?vec2(float(i),float(i))-.5:vec2(float(i&1),float(i>>1))-.5;vec4 c=shade(f+j*.5);s+=vec4(c.rgb*c.a,c.a);}s/=uSS;
 o=s;}`;

const SKY = `uniform vec2 uRes,uPole,uRot;uniform float uS,uT,uMilky,uHour,uLight,uBase,uH,uDpr,uCalm,uGrain;uniform vec3 uZen,uMid,uLow,uHor,uCool,uWarm,uRose,uAir,uRock,uSnow,uSun,uGround,uInk;
uniform sampler2D uMW,uLand;uniform vec4 uLandBox;out vec4 o;${NOISE}
void main(){vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);float e=clamp((uBase-px.y)/uBase,0.,1.);
 float az=(px.x-uRes.x*.24)/uRes.x;float side=exp(-az*az*3.4);
 vec3 c=mix(uHor,uLow,smoothstep(0.,mix(.13,.26,side),e));c=mix(c,uMid,smoothstep(.05,mix(.38,.56,side),e));c=mix(c,uZen,smoothstep(.28,1.05,e));
 vec2 q=(px-uPole)*vec2(1,-1);q=mat2(uRot.x,-uRot.y,uRot.y,uRot.x)*q/uS;
 vec4 m=texture(uMW,q*.5+.5);
 float ext=smoothstep(.02,.42,e);
 vec3 mc=mix(uCool,uWarm,m.g);
 float ml=m.r*uMilky*ext;
 if(uLight<.5){c*=1.-m.a*.34*uMilky*ext;c+=mc*(ml*.60+ml*ml*.55)+uRose*m.b*.30*uMilky*ext;
  float gn=h1(floor(px/uDpr*1.0)+3.);c+=mc*ml*step(.90,gn)*(gn-.9)*3.4;
  float ag=exp(-pow((e-.13)/.085,2.))*(.72+.5*vn(vec2(px.x/uH*2.2+uT*.012*uCalm,e*9.-uT*.006*uCalm)))+.35*exp(-pow((e-.25)/.05,2.))*vn(vec2(px.x/uH*3.1-uT*.01*uCalm,3.));
  c+=uAir*ag*uHour*(.75+.5*side);
 }else{c=mix(c,mix(vec3(1),mc,.25),clamp(ml*.62,0.,.6));}
 vec2 lu=(px-uLandBox.xy)/uLandBox.zw;
 if(lu.y>0.){vec4 l=texture(uLand,vec2(lu.x,1.-lu.y));if(l.a>.002){vec3 k=l.rgb/l.a;
  vec3 hz=mix(mix(uHor,uLow,.45),uMid,.38);
  vec3 g=uRock*(.45+k.r*.7)+uSnow*k.r*.72+uSun*pow(k.g,.85);g=mix(g,hz,k.b*mix(.66,.62,uLight));
  c=mix(c,g,l.a);}}

 float fy=1.-(uRes.y-px.y)/(uH*.205);
 if(fy>-.7){float mm=fbm(vec2(px.x/uH*2.4+uT*.008*uCalm,px.y/uH*7.),4);float band=exp(-pow((fy-.14)/.27,2.));c=mix(c,mix(uMid,uHor,.5),band*(.18+.62*mm)*mix(.55,.8,uLight));}

 float vg=length((px-uRes*.5)/uRes);c*=1.-mix(.22,.07,uLight)*smoothstep(.45,.85,vg);
 // printed: the photograph goes through a coarse screen, so up close the whole sky is dots of ink
 const vec3 K=vec3(.3,.6,.1);float g0=dot(uGround,K),v=clamp((dot(c,K)-g0)/(dot(uInk,K)-g0),0.,1.);v=uLight<.5?smoothstep(.06,.98,v):.78*smoothstep(.12,1.,v);
 float sc=2.9*uDpr;vec2 hq=mat2(.7071,-.7071,.7071,.7071)*px/sc;float hr=length(fract(hq)-.5),ht=sqrt(v)*.74;float dt=mix(1.,.9,uLight)*(1.-smoothstep(ht-.7/sc,ht+.7/sc,hr))*smoothstep(.015,.06,v);
 c=mix(mix(uGround,c,mix(.30,.12,uLight)),mix(c,uInk,.62),dt);
 vec2 gp=floor(px/uDpr);float gr=h1(gp)+h1(gp+91.7)-1.;float lum=dot(c,vec3(.3,.6,.1));c+=gr*(uGrain*(.35+1.3*sqrt(max(lum,0.))*(1.-lum))+1.2/255.);o=vec4(c,1);}`;

// the near hills go over the stars, so the twigs of the tree really stand in front of the sky
const FORE_V = `uniform vec2 uRes;uniform vec4 uForeBox;out vec2 vU;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vU=k;vec2 s=uForeBox.xy+k*uForeBox.zw;gl_Position=vec4(s/uRes*vec2(2,-2)+vec2(-1,1),0,1);}`;
const FORE_F = `in vec2 vU;uniform vec2 uRes;uniform float uT,uH,uLight,uCalm,uDpr,uGrain;uniform vec3 uMid,uHor,uNear,uLamp,uInk;uniform sampler2D uFore;out vec4 o;${NOISE}
void main(){vec4 f=texture(uFore,vU);if(f.a+f.g<.004)discard;vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);float fy=1.-(uRes.y-px.y)/(uH*.205);
 vec3 k=f.rgb/max(f.a,.004);float fr=smoothstep(.36,.6,k.r);vec3 g=mix(uNear,mix(uMid,uHor,.35),clamp(k.r*k.r*.6+fr*.34*smoothstep(.25,.72,fy),0.,1.))*(.86+.28*smoothstep(1.,.2,fy));
 float ir=(1.-uLight)*smoothstep(.125,.09,k.r);g=mix(g,uInk*.93,ir);// infrared: bark and people come out white
 float fl=.94+.06*sin(uT*7.)*sin(uT*3.1)*uCalm;vec2 gp=floor(px/uDpr);float gr=h1(gp)+h1(gp+91.7)-1.;
 float vg=1.-mix(.22,.07,uLight)*smoothstep(.45,.85,length((px-uRes*.5)/uRes));
 o=vec4(g*vg*f.a+uLamp*f.g*fl*mix(1.,.6,uLight)+gr*uGrain*.4*f.a,f.a);}`;
const LANDTEST = `uniform sampler2D uLand;uniform vec4 uLandBox;float seen(vec2 s){vec2 l=(s-uLandBox.xy)/uLandBox.zw;if(l.y<0.)return 1.;return l.y>1.?0.:1.-smoothstep(.3,.7,textureLod(uLand,vec2(clamp(l.x,0.,1.),1.-l.y),0.).a);}`;
const FIELD_V = `layout(location=0)in vec4 a;uniform vec2 uRes,uPole,uRot;uniform float uS,uT,uDpr,uHour,uBase,uLight,uCalm,uLong;uniform vec3 uCool,uWarm;out vec4 vC;out float vR;${LANDTEST}
void main(){vec2 q=mat2(uRot.x,uRot.y,-uRot.y,uRot.x)*a.xy*uS;vec2 s=uPole+q*vec2(1,-1);float e=(uBase-s.y)/uBase;
 float m=a.z,lim=mix(.42,1.,smoothstep(0.,.75,uHour));float on=1.-smoothstep(lim-.16,lim+.02,m);on*=smoothstep(.0,.22,e)*seen(s);
 float tw=1.-uCalm*(.18+.35*(1.-smoothstep(.05,.5,e)))*(.5+.5*sin(uT*(2.+a.w*37.)+a.w*411.));
 float b=pow(1.-m,1.7);vR=mix(.62,1.55,b)*uDpr;gl_PointSize=vR*4.+1.;vec3 k=mix(uCool,uWarm,step(.62,fract(a.w*7.))*fract(a.w*13.));
 vC=vec4(mix(k,vec3(1),.35),on*tw*mix(.34,1.,b)*mix(1.,.5,uLight)*(1.-uLong));gl_Position=vec4(s/uRes*vec2(2,-2)+vec2(-1,1),0,1);if(on<.01)gl_Position=vec4(9);}`;
const FIELD_F = `in vec4 vC;in float vR;uniform float uLight;out vec4 o;void main(){vec2 d=(gl_PointCoord-.5)*(vR*4.+1.);float g=exp(-dot(d,d)/(vR*vR*.9));float a=vC.a*g;o=vec4(vC.rgb*a,a*uLight);}`;

// long exposure: the shutter stays open while the lens zooms, so every star draws an arm of one great spiral
const TRAIL_V = `layout(location=0)in vec4 a;layout(location=1)in vec4 c;uniform vec2 uRes,uPole,uRot;uniform float uS,uDpr,uBase,uLong,uLight;out vec4 vC;out float vE;${LANDTEST}
vec2 at(float u){float g=u*uLong*c.w,z=exp(-g*.62);vec2 p=a.xy*z;float s=sin(-g),k=cos(-g);p=vec2(k*p.x-s*p.y,s*p.x+k*p.y);p=mat2(uRot.x,uRot.y,-uRot.y,uRot.x)*p*uS;return uPole+p*vec2(1,-1);}
void main(){float u=float(gl_VertexID>>1)/21.,e=float(gl_VertexID&1)*2.-1.;vec2 s=at(u),d=at(u+.01)-s;d/=max(length(d),1e-4);float w=(a.z*.5+.8)*uDpr;s+=vec2(-d.y,d.x)*e*w;vE=e*w/uDpr;
 float up=(uBase-s.y)/uBase;vC=vec4(c.rgb,a.w*pow(1.-u,1.25)*uLong*smoothstep(.0,.2,up)*seen(s)*mix(1.,.6,uLight));gl_Position=vec4(s/uRes*vec2(2,-2)+vec2(-1,1),0,1);}`;
const TRAIL_F = `in vec4 vC;in float vE;uniform float uLight,uDpr;out vec4 o;void main(){float a=vC.a*exp(-vE*vE*1.9);o=vec4(vC.rgb*a,a*uLight);}`;

// memory stars: p.xy plane position, p.z size, p.w seed; c type colour, c.w strength; k = lit, dim, twinkle depth, flare
const STAR_V = `layout(location=0)in vec4 p;layout(location=1)in vec4 c;layout(location=2)in vec4 k;uniform vec2 uRes,uPole,uRot;uniform float uS,uT,uDpr,uBase,uCalm;
out vec2 vP;out vec4 vC;out vec4 vK;out float vR;out float vT;out vec3 vChroma;${LANDTEST}
void main(){vec2 q=mat2(uRot.x,uRot.y,-uRot.y,uRot.x)*p.xy*uS;vec2 s=uPole+q*vec2(1,-1);float e=clamp((uBase-s.y)/uBase,0.,1.);
 float see=seen(s)*smoothstep(-.01,.04,e);float low=1.-smoothstep(.05,.7,e);float w=p.w*631.;
 float a=.5*sin(uT*(3.1+p.w*4.)+w)+.3*sin(uT*(7.3+p.w*5.)+w*1.7)+.2*sin(uT*(12.7+p.w*3.)+w*2.3);
 vT=1.+uCalm*a*(.10+.30*low)*k.z;vChroma=1.+uCalm*low*.35*k.z*vec3(sin(uT*9.+w),sin(uT*10.3+w+2.),sin(uT*11.1+w+4.));
 vR=p.z*uDpr*(1.+.5*k.x+k.w*1.4);float R=vR*(11.+k.x*15.+k.w*12.);vec2 cr=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=cr*R;vC=c;vK=k;vC.a*=see*(1.-k.y);
 vec2 o=s+vP*vec2(1,-1);gl_Position=vec4(o/uRes*vec2(2,-2)+vec2(-1,1),0,1);if(vC.a<.004)gl_Position=vec4(9);}`;
const STAR_F = `in vec2 vP;in vec4 vC;in vec4 vK;in float vR;in float vT;in vec3 vChroma;uniform float uLight,uT,uCalm,uDpr;uniform vec3 uInk;out vec4 o;
void main(){float r=length(vP)/vR;float lim=11.+vK.x*15.+vK.w*12.;float win=1.-smoothstep(.55,1.,r/lim);
 float core=exp(-r*r*.95),halo=.42*exp(-r*1.05)+.085/(1.+r*r*.16);halo*=win;
 vec2 p=vP/vR;float an=.12;vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*p;
 float sp=exp(-abs(q.x)*2.3)*exp(-abs(q.y)*.23)+exp(-abs(q.y)*2.3)*exp(-abs(q.x)*.23);vec2 q2=mat2(.7071,.7071,-.7071,.7071)*q;sp+=.35*(exp(-abs(q2.x)*3.)*exp(-abs(q2.y)*.4)+exp(-abs(q2.y)*3.)*exp(-abs(q2.x)*.4));
 sp*=win*(.10*smoothstep(1.5,2.6,vR/uDpr)+.62*vK.x+.8*vK.w);
 float ring=0.;if(vK.x>.01){float R=mix(17.,9.,vK.x)*uDpr*1.75;float d=length(vP);ring=(1.-smoothstep(.5*uDpr,1.3*uDpr,abs(d-R)))*vK.x;float a=atan(vP.y,vP.x)+uT*.25*uCalm;float seg=smoothstep(.0,.10,abs(fract(a/1.5708+.5)-.5)-.08);ring*=seg*.75;}
 vec3 tint=vC.rgb*vChroma;float A=vC.a*vT;
 if(uLight<.5){vec3 c=mix(tint,vec3(1),.62)*core*1.35+tint*(halo*1.7+sp)+mix(tint,uInk,.5)*ring;o=vec4(c*A,0.);}
 else{float body=smoothstep(1.75,1.2,r);float h=clamp(halo*1.15+sp*.8,0.,.8);float a=clamp(body+h,0.,1.);vec3 c=mix(vC.rgb,vec3(1),exp(-r*r*2.6)*.92);vec3 pm=c*a;a=max(a,ring);pm=mix(pm,uInk,ring);o=vec4(pm,a)*min(A,1.);}}`;

// constellation lines and meteors share one thin quad: a,b plane or screen ends, m = progress, strength, width, kind
const LINE_V = `layout(location=0)in vec4 a;layout(location=1)in vec4 c;layout(location=2)in vec4 m;uniform vec2 uRes,uPole,uRot;uniform float uS,uDpr,uBase;out vec2 vP;out vec4 vC;out vec4 vM;out float vL;${LANDTEST}
void main(){mat2 r=mat2(uRot.x,uRot.y,-uRot.y,uRot.x);vec2 A=a.xy,B=a.zw;if(m.w<.5){A=uPole+r*A*uS*vec2(1,-1);B=uPole+r*B*uS*vec2(1,-1);}
 vec2 d=B-A;float L=length(d);d/=max(L,1e-3);if(m.w<.5){float g=min(9.*uDpr,L*.22);A+=d*g;B-=d*g;L-=2.*g;}
 float W=(m.w<.5?3.:9.)*uDpr;vec2 n=vec2(-d.y,d.x);float x=float(gl_VertexID&1),y=float(gl_VertexID>>1)*2.-1.;vec2 s=mix(A-d*W,B+d*W,x)+n*y*W;
 vP=vec2(mix(-W,L+W,x),y*W);vL=L;vC=c;vM=m;vC.a*=seen(s)*smoothstep(.0,.1,(uBase-s.y)/uBase);gl_Position=vec4(s/uRes*vec2(2,-2)+vec2(-1,1),0,1);}`;
const LINE_F = `in vec2 vP;in vec4 vC;in vec4 vM;in float vL;uniform float uDpr,uLight;out vec4 o;
void main(){float x=vP.x/max(vL,1.),y=abs(vP.y)/uDpr;float a;vec3 c=vC.rgb;
 if(vM.w<.5){float on=1.-smoothstep(vM.x-.02,vM.x,x);float w=vM.z;a=(1.-smoothstep(w*.5,w*.5+.9,y))+.10*exp(-y*y*.5);a*=on*step(0.,vP.x)*step(vP.x,vL);
  float tip=vM.x<.999?exp(-pow((x-vM.x)*vL/uDpr*.35,2.)-y*y*.6):0.;a=(a*vM.y+tip*.9*step(.001,vM.x))*vC.a;}
 else{float hd=vM.x,tl=clamp((hd-x)*vM.z,0.,1.);float body=(x<=hd?pow(1.-tl,2.2):0.)*exp(-y*y/(.35+1.1*(1.-tl)));float head=exp(-(pow((x-hd)*vL/uDpr,2.)+y*y)*.35);a=(body*.85+head*1.2)*vM.y*vC.a;c=mix(c,vec3(1),clamp(1.-tl*1.6+head,0.,1.));}
 o=vec4(c*a,a*uLight);}`;
const TEXT_V = `layout(location=0)in vec4 a;layout(location=1)in vec4 c;layout(location=2)in vec4 m;uniform vec2 uRes;out vec2 vU;out vec4 vC;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 s=a.xy+k*a.zw;vU=vec2(k.x*m.z,mix(m.x,m.y,k.y));vC=c;gl_Position=vec4(s/uRes*vec2(2,-2)+vec2(-1,1),0,1);}`;
const TEXT_F = `in vec2 vU;in vec4 vC;uniform sampler2D uTex;out vec4 o;void main(){float a=texture(uTex,vU).a*vC.a;o=vec4(vC.rgb*a,a);}`;

// ---------- the foreground hill, drawn once with a pen. red = tone, green = lamp light, blue = rim
function foreground(w, h, k, H0, seed = 7, treeSeed = 21) {
  const cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h); const x = cv.getContext('2d'), R = rnd(seed), r = (a, b) => a + (b - a) * R();
  const W = w / k, H = h / k; x.scale(k, k);
  const n1 = (u, s) => { const i = Math.floor(u), f = u - i, g = f * f * (3 - 2 * f), H1 = q => rnd((q * 7919 + s * 104729) >>> 0)(); return lerp(H1(i + 500), H1(i + 501), g); };
  const tone = (v, a = 1) => `rgba(${v * 255 | 0},0,0,${a})`;
  const Q = H0 * .205, crest = (u, l) => H - Q + (l === 0 ? Q * (.38 + .10 * Math.sin(u / W * 3.4 + .4)) - Q * .07 * n1(u / 90, 1) - 5 * n1(u / 17, 2) : Q * (.70 - .15 * Math.cos(u / W * 2.9 - .75)) - Q * .06 * n1(u / 120, 3) - 4 * n1(u / 19, 4));
  function hill(l, v) {
    x.fillStyle = tone(v); x.beginPath(); x.moveTo(-5, H + 5); for (let u = -5; u <= W + 5; u += 2) x.lineTo(u, crest(u, l)); x.lineTo(W + 5, H + 5); x.fill();
    x.lineCap = 'round'; for (let u = 0; u < W; u += l ? .9 : 1.5) { const y = crest(u, l) + r(-1, 3), g = r(1.5, l ? 6.5 : 3.4) * (.5 + n1(u / 30, 9)); x.strokeStyle = tone(v * r(.7, 1.25)); x.lineWidth = r(.35, .8); x.beginPath(); x.moveTo(u, y + 2); x.quadraticCurveTo(u + r(-1, 1), y - g * .6, u + r(-2.4, 3.2), y - g); x.stroke(); }
  }
  function poplar(u, y, t, v) { // the tall thin ones that line every village in the north
    x.strokeStyle = tone(v); x.lineWidth = Math.max(.6, t * .016); x.beginPath(); x.moveTo(u, y + 2); x.quadraticCurveTo(u + t * .01, y - t * .5, u + t * .015, y - t * .97); x.stroke();
    const n = t * 9; for (let i = 0; i < n; i++) { const q = Math.pow(R(), .8), sp = t * .062 * Math.pow(Math.sin(Math.PI * Math.min(1, q * .92 + .1)), .8), a = r(-1, 1), yy = y - t * (.12 + q * .88), xx = u + a * sp + t * .015 * q; x.strokeStyle = tone(v * r(.75, 1.35), r(.6, 1)); x.lineWidth = r(.5, 1.05); x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + a * r(.4, 1.8), yy - r(1.2, 3.4)); x.stroke(); }
  }
  function cedar(u, y, t, v) {
    const lean = r(-.02, .02) * t, X = q => u + lean * q * q; x.strokeStyle = tone(v); x.lineWidth = Math.max(.6, t * .012); x.beginPath(); x.moveTo(u, y + 2); x.quadraticCurveTo(u, y - t * .5, X(1), y - t); x.stroke();
    let q = .07; while (q < .985) { // shelves of drooping boughs, each a ragged fan of needles
      for (const s of [-1, 1]) { if (R() < .08) continue; const L = (t * .23 * Math.pow(1 - q, .78) + 1.2) * r(.5, 1.18), yy = y - t * (q + r(-.008, .008)), dr = L * r(.10, .34), m = L * 2.6 + 3;
        for (let i = 0; i < m; i++) { const f = i / m, xx = X(q) + s * L * f, y2 = yy + dr * f * f - L * .05 * Math.sin(f * 3.1), th = (t * .045 * (1 - q * .7) + .8) * (1 - f * .8); x.lineWidth = r(.5, .95); x.strokeStyle = tone(v * r(.75, 1.3)); x.beginPath(); x.moveTo(xx, y2 - .4); x.lineTo(xx + s * r(.2, 2.2), y2 + th * r(.3, 1.1)); x.stroke(); } }
      q += r(.018, .042) * (1.15 - q * .5); }
  }
  // a bare tree: every branch forks, bends back toward the light and ends in twigs. lit = where the lantern hangs
  function bare(u, y, t, v, sd, lit) {
    const T = rnd(sd), tr = (a, b) => a + (b - a) * T(), segs = [];
    const grow = (px, py, an, len, wd, d) => {
      const n = Math.max(3, Math.round(len / t * 46)), bend = tr(-.5, .5) / n, w1 = wd * (d ? .62 : .7); let a = an, X = px, Y = py;
      for (let i = 0; i < n; i++) { a += bend + tr(-.13, .13) + (d > 1 ? (-Math.PI / 2 - a) * .035 : 0); const nx = X + Math.cos(a) * len / n, ny = Y + Math.sin(a) * len / n * .92; segs.push([X, Y, nx, ny, lerp(wd, w1, i / n), lerp(wd, w1, (i + 1) / n)]);
        if (d > 0 && d < 7 && i > 0 && T() < .24) grow(nx, ny, a + (T() < .5 ? -1 : 1) * tr(.5, 1.15), len * tr(.3, .6), w1 * tr(.3, .5), d + 2); X = nx; Y = ny; }
      if (d >= 8 || w1 < t * .0009 || len < t * .011) return; const k = d < 2 ? 3 : T() < .22 ? 3 : 2, sp = tr(.42, .82);
      for (let i = 0; i < k; i++) grow(X, Y, a + (k === 1 ? 0 : (i / (k - 1) - .5) * 2 * sp) + tr(-.16, .16), len * tr(.66, .9), w1 * (k === 3 ? tr(.56, .74) : tr(.62, .84)), d + 1);
    };
    grow(u, y + 3, -Math.PI / 2 + tr(-.08, .08), t * .235, t * .034, 0);
    for (const s of [-1, -.4, .5, 1.1]) grow(u + s * t * .012, y - t * .012, Math.PI / 2 - s * 1.12, t * .07, t * .013, 6); // roots
    if (lit) { let best = -1e9; for (const [, , c, d, w0] of segs) { const up = (y - d) / t; if (up < .34 || up > .56 || w0 < t * .0035) continue; const q = (c - u) / t - Math.abs(up - .43) * .6; if (q > best) { best = q; lit[0] = c; lit[1] = d; } } lit[2] = lit[1]; lit[1] += t * .10; }
    x.lineCap = 'round'; for (const [a, b, c, d, w0, w1] of segs) { x.strokeStyle = tone(v); x.lineWidth = Math.max(.42, (w0 + w1) / 2); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    if (lit) { x.globalCompositeOperation = 'lighter'; for (const [a, b, c, d, w0] of segs) { const dx = lit[0] - (a + c) / 2, dy = lit[1] - (b + d) / 2, q = Math.exp(-(dx * dx + dy * dy) / (t * t * .034)); if (q < .02) continue; const L = Math.hypot(dx, dy) || 1, o = Math.max(.35, w0 * .3); x.strokeStyle = `rgba(0,${Math.min(255, 235 * q) | 0},0,1)`; x.lineWidth = Math.max(.35, w0 * .34); x.beginPath(); x.moveTo(a + dx / L * o, b + dy / L * o); x.lineTo(c + dx / L * o, d + dy / L * o); x.stroke(); } x.globalCompositeOperation = 'source-over'; }
  }
  const lamp = (cx, cy, rad, a) => { x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad); g.addColorStop(0, `rgba(0,255,0,${a})`); g.addColorStop(.25, `rgba(0,255,0,${a * .32})`); g.addColorStop(1, 'rgba(0,255,0,0)'); x.fillStyle = g; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); x.globalCompositeOperation = 'source-over'; };
  const z = clamp(H0 * .205 / 170, .28, 1.25);
  hill(0, .62);
  const wide = W > 700, village = W * (wide ? .47 : .56); // a few stone houses far down on the first hill, one still awake
  for (let i = 0; i < 7; i++) { const u = village + (i - 3) * 15 * z + r(-3, 3), y = crest(u, 0) + 3, bw = r(9, 14) * z, bh = r(5, 8) * z; x.fillStyle = tone(r(.5, .72)); x.fillRect(u - bw / 2, y - bh, bw, bh + 3); x.fillStyle = tone(.85); x.fillRect(u - bw / 2 - .8, y - bh - .9, bw + 1.6, 1); if (i === 2 || i === 5) { x.fillStyle = 'rgba(120,255,0,1)'; x.fillRect(u - 1.2, y - bh * .62, 1.7, 2.1); lamp(u - .4, y - bh * .5, 13 * z, .5); } }
  for (let i = 0; i < W / 34; i++) { const c = R() < .62 ? village + (R() + R() - 1) * 130 * z : r(0, W); poplar(c, crest(c, 0) + 2, r(17, 36) * z, .5); }
  hill(1, .2);
  const groups = wide ? [[.95, 7], [1.0, 6], [.0, 4]] : [[.97, 5]];
  for (const [gx, n] of groups) for (let i = 0; i < n; i++) { const u = gx * W + (R() + R() - 1) * 62 * z, t = r(38, 112) * z * (1 - Math.abs(u - gx * W) / 210); cedar(u, crest(u, 1) + 4, t, .15); }
  // the old bare tree with a lantern in it; under it two people who should be asleep, and a telescope
  const tu = W * (wide ? .19 : .30), th = H * .86 * (wide ? 1 : .8), hang = [0, 0, 0];
  bare(wide ? W * .845 : W * .9, crest(W * .845, 1) + 3, th * .36, .16, 41); bare(tu, crest(tu, 1) + 2, th, .06, treeSeed, hang);
  const [lx, ly, ly0] = hang, u = lx + th * .10, y = crest(u, 1) + 1, f = z * 1.12; x.fillStyle = x.strokeStyle = tone(.08);
  const sit = (px, s, lean) => { const by = crest(px, 1) + 1; x.beginPath(); x.ellipse(px, by - 1.6 * f, 4.2 * f, 2.1 * f, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(px - 2.3 * f, by - 1 * f); x.quadraticCurveTo(px - 2.9 * f + lean, by - 6 * f * s, px - .9 * f + lean, by - 8.2 * f * s); x.lineTo(px + 1.4 * f + lean, by - 8.2 * f * s); x.quadraticCurveTo(px + 2.9 * f + lean, by - 5 * f * s, px + 2.3 * f, by - 1 * f); x.fill(); x.beginPath(); x.arc(px + .4 * f + lean, by - 10 * f * s, 1.75 * f, 0, TAU); x.fill(); };
  sit(u - 3.4 * f, 1, .9 * f); sit(u + 3.6 * f, .9, -1 * f);
  x.beginPath(); x.moveTo(u + 5 * f, crest(u + 5 * f, 1) - 7.6 * f); x.lineTo(u + 7.4 * f, crest(u + 5 * f, 1) - 9.4 * f); x.lineTo(u + 8 * f, crest(u + 8 * f, 1)); x.lineTo(u + 3 * f, crest(u, 1)); x.fill(); // her dupatta, caught by the wind
  const tx = u + 22 * f, ty = crest(tx, 1) + 1; x.lineWidth = .9 * f; for (const d of [-4.5, 0, 4.5]) { x.beginPath(); x.moveTo(tx, ty - 9 * f); x.lineTo(tx + d * f, ty); x.stroke(); }
  x.save(); x.translate(tx, ty - 9.6 * f); x.rotate(-.82); x.fillRect(-6 * f, -1.35 * f, 12.5 * f, 2.7 * f); x.fillRect(5.4 * f, -1.8 * f, 3 * f, 3.6 * f); x.fillRect(-8 * f, -.7 * f, 2.4 * f, 1.4 * f); x.restore();
  x.strokeStyle = tone(.1); x.lineWidth = .7 * f; x.beginPath(); x.moveTo(lx, ly0); x.lineTo(lx, ly - 5 * f); x.stroke(); x.fillStyle = tone(.12); x.beginPath(); x.moveTo(lx - 3.4 * f, ly - 3 * f); x.lineTo(lx, ly - 6 * f); x.lineTo(lx + 3.4 * f, ly - 3 * f); x.lineTo(lx + 2.7 * f, ly + 4 * f); x.lineTo(lx - 2.7 * f, ly + 4 * f); x.fill();
  x.fillStyle = 'rgba(150,255,0,1)'; x.fillRect(lx - 1.9 * f, ly - 2.6 * f, 3.8 * f, 5.8 * f); lamp(lx, ly, 74 * f, .6); lamp(lx, ly, 20 * f, .6);
  x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 260; i++) { const gx = lx + (R() + R() + R() - 1.5) * 120 * f, gy = crest(gx, 1), q = Math.exp(-Math.pow((gx - lx) / (62 * f), 2)); x.strokeStyle = `rgba(0,${120 * q | 0},0,1)`; x.lineWidth = .7; x.beginPath(); x.moveTo(gx, gy + 1); x.lineTo(gx + r(-1.5, 2), gy - r(1, 5)); x.stroke(); } x.globalCompositeOperation = 'source-over';
  return cv;
}

export default {
  id: 'sky', name: 'Night sky', line: 'Every memory is a star, and each kind of memory has its own constellation.',
  options: [
    { key: 'lines', label: 'Constellation lines', type: 'select', values: [['off', 'Off'], ['touch', 'When pointed at'], ['soft', 'Soft'], ['clear', 'Clear']], default: 'soft' },
    { key: 'names', label: 'Constellation names', type: 'toggle', default: false },
    { key: 'milky', label: 'Milky Way', type: 'range', min: 0, max: 1, step: .05, default: .7 },
    { key: 'hour', label: 'Dusk to deep night', type: 'range', min: 0, max: 1, step: .05, default: .8 },
    { key: 'turn', label: 'The sky turns', type: 'select', values: [['still', 'Not at all'], ['gentle', 'A little, and back'], ['full', 'All the way round'], ['long', 'Long exposure, in spirals']], default: 'gentle' },
  ],
  create(canvas, ctx) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This world needs WebGL2.');
    const P = { milky: program(gl, QUAD, MILKY), land: program(gl, QUAD, LAND), sky: program(gl, QUAD, SKY), fore: program(gl, FORE_V, FORE_F), field: program(gl, FIELD_V, FIELD_F), star: program(gl, STAR_V, STAR_F), trail: program(gl, TRAIL_V, TRAIL_F), line: program(gl, LINE_V, LINE_F), text: program(gl, TEXT_V, TEXT_F) };
    let opt = { lines: 'soft', names: false, milky: .7, hour: .8, turn: 'gentle' }, pal = ctx.palette, col = null, reduced = !!ctx.reduced;
    let W = 1, H = 1, D = 1, S = 1, pole = [0, 0], base = 1, zoom = 1, landBox = [0, 0, 1, 1], foreBox = [0, 0, 1, 1], fig = [];
    let IK = inks(ctx.palette), sheet = new Sheet(gl), sheetDirty = true, mw = null, land = null, fore = null, text = null, dead = false;
    const stars = new Map(); let list = [], anchors = [], focused = null, hovered = null, bucket = 1, first = true, now = 0, sawFrame = false;
    let turnExtra = 0, spin = 0, drag = null, ease = { hour: null, milky: null, long: null }, field = [];

    const empty = gl.createVertexArray();
    function layout(n) { // n vec4 attributes, one row per instance
      const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 16, i * 16); gl.vertexAttribDivisor(i, n > 1 ? 1 : 0); }
      return { vao, buf, data: new Float32Array(0), n: 0 };
    }
    const B = { field: layout(1), trail: layout(2), dust: layout(2), star: layout(3), line: layout(3), text: layout(3) };
    const upload = (b, rows, stride) => { b.n = rows.length / stride; if (b.data.length < rows.length) b.data = new Float32Array(rows.length * 2); b.data.set(rows); gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, rows.length), gl.DYNAMIC_DRAW); };

    function colours() {
      const g = lab(pal.ground), ink = lab(pal.ink), light = g[0] > .6, h = ease.hour ?? opt.hour, ty = TYPES.map(t => lab(pal.types[t] || pal.ink));
      const hue = d => ty.reduce((a, c) => { const v = Math.cos(Math.atan2(c[2], c[1]) - d * Math.PI / 180); return v > a[1] ? [c, v] : a; }, [ty[0], -2])[0];
      const warm = hue(60), rose = hue(10), green = hue(165), G = [g[0], g[1], g[2]];
      // a black or bone ground asks for a silver photograph with one loud ink; a coloured ground gets natural sky colours
      const plain = 1 - smooth(.008, .028, Math.hypot(g[1], g[2])) * (light ? .5 : 1), calmed = (a, k = .85) => [a[0], lerp(a[1], G[1], k * plain), lerp(a[2], G[2], k * plain)];
      const set = (a, b, t, k) => { const m = mixc(a, b, t); return mixc(m, [m[0], G[1], G[2]], lerp(k, .84, plain)); };
      const d = Math.pow(h, .8); let c;
      if (!light) {
        const lift = clamp((g[0] - .16) * .6, -.03, .08);
        c = { zen: set(lch(.29, .062, 262), lch(.135 + lift, .034, 264), d, .34), mid: set(lch(.47, .068, 248), lch(.205 + lift, .044, 256), d, .28), low: mixc(set(lch(.70, .085, 62), lch(.262 + lift, .046, 250), d, .16), warm, .22 * (1 - d)), hor: mixc(set(lch(.76, .125, 52), lch(.315 + lift, .040, 244), d, .14), warm, .25 * (1 - d)) };
        c.cool = lch(.80, .035, 250); c.warm = mixc(lch(.80, .07, 68), warm, .25); c.rose = mixc(lch(.62, .15, 12), rose, .5); c.air = mixc(lch(.42, .05, 170), green, .3);
        c.rock = mixc(c.zen, G, .4); c.rock[0] = lerp(.25, .12, d); c.snow = mixc(c.mid, lch(.8, .05, 255), .3); c.snow[0] = lerp(.5, .42, d); c.sun = mixc(lch(.72, .115, 48), lch(.40, .035, 250), smooth(.1, .75, h)); c.near = mixc(G, c.zen, .5); c.near[0] = lerp(.15, .085, d) + lift * .5;
      } else {
        c = { zen: set(lch(.76, .052, 240), lch(.50, .072, 252), d, .2), mid: set(lch(.86, .032, 215), lch(.70, .058, 240), d, .22), low: mixc(set(lch(.93, .045, 78), lch(.875, .052, 66), d, .3), warm, .08), hor: mixc(set(lch(.955, .05, 82), lch(.93, .072, 66), d, .25), warm, .1) };
        c.cool = lch(.99, .006, 240); c.warm = lch(.97, .03, 80); c.rose = rose; c.air = green;
        c.rock = mixc(c.mid, ink, .5); c.snow = mixc(c.mid, lch(.8, .05, 262), .6); c.sun = lch(.66, .075, 58); c.near = mixc(ink, c.zen, .34); c.near[0] = lerp(.5, .38, d);
      }
      if (plain > 0) {
        for (const k of ['cool', 'warm', 'snow', 'rock', 'near', 'air']) c[k] = calmed(c[k], k === 'warm' ? .6 : .85);
        if (!light) { const p = plain; c.zen[0] = lerp(c.zen[0], lerp(.21, .125, d), p); c.mid[0] = lerp(c.mid[0], lerp(.33, .165, d), p); c.low = mixc(c.low, mixc(lch(.235, .006, 80), [warm[0] * .62, warm[1] * .8, warm[2] * .75], Math.pow(1 - h, 1.15) * .85), p); c.hor = mixc(c.hor, mixc(lch(.29, .006, 85), mixc(hue(28), warm, .35), Math.pow(1 - h, 1.15) * .95), p); c.snow[0] = lerp(c.snow[0], .56, p * d); c.sun[0] = lerp(c.sun[0], .52, p * d); c.sun = mixc(c.sun, [c.sun[0], G[1], G[2]], p * d * .9); }
        else { c.low = calmed(c.low, .5); c.sun = calmed(c.sun, .55); c.zen[0] = lerp(c.zen[0], lerp(.72, .56, d), plain); }
      }
      c.lamp = mixc(lch(.84, .13, 70), warm, .3);
      IK = inks(pal); sheetDirty = true; col = { light: light ? 1 : 0, ink: rgb(ink), ground: rgb(g), plain, loud: IK.loud }; for (const k in c) col[k] = rgb(c[k]);
      if (light) { col.rock = col.rock.map(v => v * .5); col.snow = col.snow.map(v => v * .72); }
      col.air = col.air.map(v => v * .085); col.types = ty.map(t => { const C = Math.hypot(t[1], t[2]), u = light ? [Math.min(t[0], .66), t[1], t[2]] : [Math.max(t[0], .74 - Math.min(.16, C * .55)), t[1] * 1.12, t[2] * 1.12]; return rgb(u); });
      col.line = ty.map(t => rgb(light ? mixc(t, ink, .25) : mixc([Math.max(t[0], .72), t[1], t[2]], ink, .35)));
    }

    function place(it) { // where a star sits depends only on its seed and its type
      const R = rnd(it.seed ^ 0x51ab), ty = Math.max(0, TYPES.indexOf(it.type)), F = FIGURES[ty], slot = Math.floor(R() * F.n.length), a = R() * TAU, u = R();
      const e = F.e[Math.floor(R() * F.e.length)], far = R() < .42, t = R();
      const c = far ? [lerp(F.n[e[0]][0], F.n[e[1]][0], t), lerp(F.n[e[0]][1], F.n[e[1]][1], t)] : F.n[slot];
      const rad = far ? .08 + .5 * Math.pow(u, .8) : .34 * Math.pow(u, 1.7);
      const x = c[0] + Math.cos(a) * rad, y = c[1] + Math.sin(a) * rad; let best = 0, bd = 9; F.n.forEach((n, i) => { const d = Math.hypot(n[0] - x, n[1] - y); if (d < bd) { bd = d; best = i; } });
      return { ty, slot: best, dist: bd, x, y, mag: Math.pow(R(), 1.9), tw: R(), lit: 0, dim: 0 };
    }
    const home = s => { const f = fig[s.ty]; return [f.x + s.x * f.r, f.y + s.y * f.r]; };

    function relayout() {
      const tall = W / H < 1, top = H * .055, bottom = H * (tall ? .695 : .725), spots = tall ? TALL : WIDE; base = H * .895; pole = [W * .5, H * .33];
      S = Math.max(Math.hypot(Math.max(pole[0], W - pole[0]), Math.max(pole[1], H - pole[1])), 60);
      const r = tall ? Math.min(W * .19, (bottom - top) * .089) : Math.min(W * .078, (bottom - top) * .2);
      fig = spots.map(([u, v], i) => { const k = r * [1, .92, 1, 1.04, .94, .96, .96, 1.02, 1, 1.06][i]; return { x: (u * W - pole[0]) / S, y: -(top + v * (bottom - top) - pole[1]) / S, r: k / S, px: k }; });
      zoom = clamp(Math.min(W, H * 1.2) / 900, .74, 1.15);
      for (const s of list) [s.px, s.py] = home(s);
      join(true);
    }

    function bake() {
      const w = Math.max(1, Math.round(W * D)), h = Math.max(1, Math.round(H * D)), tall = W / H < 1;
      gl.disable(gl.BLEND); gl.bindVertexArray(empty); gl.enable(gl.SCISSOR_TEST);
      const strips = (t, n) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); for (let i = 0; i < n; i++) { const a = Math.floor(t.h * i / n), b = Math.floor(t.h * (i + 1) / n); gl.scissor(0, a, t.w, b - a); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); } };
      const size = clamp(Math.ceil(S * 2 * Math.min(D, 1.5) / 256) * 256, 512, 2560);
      if (!mw || mw.w !== size || mw.tall !== tall) { mw?.free(); mw = target(gl, size, size); mw.tall = tall; gl.useProgram(P.milky.p); gl.uniform1f(P.milky.u.uSize, size); gl.uniform1f(P.milky.u.uTilt, tall ? -1.02 : -.52); strips(mw, 12); }
      const y0 = Math.round(H * .56 * D), lh = Math.max(1, Math.round(H * .34 * D)); land?.free(); land = target(gl, w, lh); landBox = [0, y0, w, lh];
      gl.useProgram(P.land.p); gl.uniform2f(P.land.u.uRes, w, h); gl.uniform2f(P.land.u.uOff, 0, h - y0 - lh); gl.uniform2f(P.land.u.uSeed, 11.7, 4.2); gl.uniform1f(P.land.u.uH, Math.min(h, w * 1.5)); gl.uniform1f(P.land.u.uBase, base * D); gl.uniform1f(P.land.u.uSS, D > 1.4 ? 2 : 4); strips(land, 14);
      gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const fh = Math.max(1, Math.round(H * (tall ? .46 : .52) * D)), cv = foreground(w, fh, D, H); foreBox = [0, h - fh, w, fh]; fore ??= gl.createTexture(); pic(fore, cv);
      const f = [], R = rnd(99), n = Math.round(clamp(W * H / 210, 1200, 6500)), c = Math.cos(tall ? -1.02 : -.52), s = Math.sin(tall ? -1.02 : -.52);
      for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) { const x = R() * 2 - 1, y = R() * 2 - 1; if (x * x + y * y > 1.05) continue; const px = c * x - s * y, py = s * x + c * y, d = Math.hypot(px - .55, py + 2.62) - 2.72; if (R() > .34 + .66 * Math.exp(-Math.pow(d / .2, 2))) continue; f.push(x, y, Math.pow(R(), .42), R()); i++; }
      upload(B.field, f, 4); field = f;
      const tc = document.createElement('canvas'), k = Math.max(1, D), fs = 13; tc.width = 160 * k; tc.height = 24 * k * 10; const g = tc.getContext('2d'); g.scale(k, k); g.font = `500 ${fs}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`; g.fillStyle = '#fff'; g.textBaseline = 'middle'; text ??= { tex: gl.createTexture() }; text.w = NAMES.map((t, i) => { g.fillText(t, 2, i * 24 + 12); return g.measureText(t).width + 4; }); pic(text.tex, tc);
    }
    function pic(tex, cv) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }

    // the star nearest each corner of the drawing holds that corner; empty corners keep a faint field star
    function join(instant) {
      const next = TYPES.map((_, ty) => FIGURES[ty].n.map((n, i) => ({ s: null, x: n[0], y: n[1] }))), have = TYPES.map(() => 0);
      for (const s of list) { have[s.ty]++; const a = next[s.ty][s.slot]; if (s.dist < .42 && (!a.s || s.dist < a.s.dist)) a.s = s; }
      next.forEach((ns, ty) => { const f = fig[ty], was = anchors[ty]; if (!f) return; for (const [i, a] of ns.entries()) { const x = a.s ? a.s.x : a.x, y = a.s ? a.s.y : a.y; a.px = f.x + x * f.r; a.py = f.y + y * f.r; a.id = a.s?.item.id ?? null; a.since = was && was[i].id === a.id ? was[i].since : (instant || first ? (was ? was[i].since : -1e9) : now + .35); } ns.count = have[ty]; ns.born = was?.born ?? (first || instant ? null : now); if (!was?.count && have[ty] && !first && !instant) ns.born = now + .3; });
      anchors = next;
    }

    const world = {
      setData(items) {
        const seen = new Set(); let changed = false;
        for (const it of items) { seen.add(it.id); let s = stars.get(it.id); if (s && s.item.type === it.type && s.item.seed === it.seed) { s.item = it; continue; } s = Object.assign(place(it), { item: it, born: first || !sawFrame ? -1e9 : now + stars.size * 0, gone: 0 }); if (fig.length) [s.px, s.py] = home(s); stars.set(it.id, s); changed = true; }
        for (const id of [...stars.keys()]) if (!seen.has(id)) { stars.delete(id); changed = true; }
        list = [...stars.values()].sort((a, b) => a.mag - b.mag); const n = list.length, ages = list.map(s => s.item.age ?? 1).sort((a, b) => a - b), cut = Math.max(Math.min(.12, ages[Math.floor(n * .3)] ?? 0), ages[Math.min(2, n - 1)] ?? 0); for (const s of list) s.wet = (s.item.age ?? 1) <= cut; bucket = n <= 12 ? 1.5 : n <= 60 ? 1.22 : n <= 250 ? 1 : n <= 900 ? .82 : .68;
        if (focused && !stars.has(focused.id)) focused = null;
        if (changed && fig.length) join(false); first = false;
      },
      setOptions(o) { opt = { ...opt, ...o }; },
      setPalette(p) { pal = p; col = null; },
      resize(w, h, dpr) { w = Math.max(1, w); h = Math.max(1, h); const d = clamp(dpr || 1, .5, 2) * Math.min(1, Math.sqrt(4.6e6 / (w * h * Math.min(dpr || 1, 2) ** 2))); if (w === W && h === H && d === D && land) return; W = w; H = h; D = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); relayout(); bake(); sheetDirty = true; },
      frame(t, dt, pointer) {
        if (dead || gl.isContextLost() || !land) return; now = t; const still = !(dt > 0); if (!sawFrame) { sawFrame = true; }
        const k = still ? 1 : 1 - Math.exp(-dt * 7), slow = still ? 1 : 1 - Math.exp(-dt * 2.6), calm = reduced ? 0 : 1;
        if (ease.hour === null || Math.abs(ease.hour - opt.hour) > .002) { ease.hour = ease.hour === null ? opt.hour : lerp(ease.hour, opt.hour, slow); col = null; }
        ease.milky = ease.milky === null ? opt.milky : lerp(ease.milky, opt.milky, slow); if (!col) colours();
        const wantLong = opt.turn === 'long' ? 1 : 0; ease.long = ease.long === null ? wantLong : Math.abs(ease.long - wantLong) < .002 ? wantLong : lerp(ease.long, wantLong, still ? 1 : 1 - Math.exp(-dt * 1.6));
        // turning: a slow swing or a full circle, plus her own hand
        let auto = reduced || opt.turn === 'still' ? 0 : opt.turn === 'full' || opt.turn === 'long' ? t * TAU / 1500 : .05 * Math.sin(t * TAU / 180);
        if (pointer?.down && pointer.inside) { const a = Math.atan2(pointer.y - pole[1], pointer.x - pole[0]); if (!drag) drag = { a, x: pointer.x, y: pointer.y, on: false }; else { if (!drag.on && Math.hypot(pointer.x - drag.x, pointer.y - drag.y) > 8) { drag.on = true; drag.a = a; } if (drag.on) { let d = a - drag.a; d -= TAU * Math.round(d / TAU); d *= Math.min(1, Math.hypot(pointer.x - pole[0], pointer.y - pole[1]) / 120); turnExtra -= d; if (dt > 0) spin = lerp(spin, -d / dt, .3); drag.a = a; } } }
        else { drag = null; if (!still && !reduced) { turnExtra += spin * dt; spin *= Math.exp(-dt * 2.2); } }
        if (focused || (opt.turn !== 'full' && opt.turn !== 'long' && !drag && Math.abs(spin) < .02)) { const want = Math.round((turnExtra + auto) / TAU) * TAU - (focused ? auto : 0); turnExtra += (want - turnExtra) * (focused ? slow : still ? 1 : 1 - Math.exp(-dt * .25)); }
        world.ang = auto + turnExtra; const rot = [Math.cos(world.ang), Math.sin(world.ang)];
        hovered = pointer?.inside && !drag?.on ? world.hit(pointer.x, pointer.y) : null;
        const hot = focused || hovered, hs = hot && stars.get(hot.id), hotType = hs ? hs.ty : -1;

        // lines
        const L = [], light = col.light, lineA = { off: 0, touch: 0, soft: light ? .62 : .46, clear: light ? .95 : .8 }[opt.lines] ?? .26, wid = opt.lines === 'clear' ? 1.3 : .85;
        anchors.forEach((ns, ty) => {
          if (!ns.count) return; if (ns.born === null || ns.born === undefined) ns.born = reduced ? -1e9 : t; ns.glow = lerp(ns.glow ?? 0, hotType === ty ? 1 : 0, k); ns.fade = lerp(ns.fade ?? 0, hotType >= 0 && hotType !== ty ? 1 : 0, k);
          const E = FIGURES[ty].e; E.forEach(([a, b], i) => { const A = ns[a], Z = ns[b], since = Math.max(ns.born + ty * .12 + i * .16, A.since, Z.since), p = still || reduced ? 1 : clamp((t - since) / .75); if (p <= 0) return; const both = (A.s ? .5 : .2) + (Z.s ? .5 : .2), st = (Math.max(lineA, opt.lines === 'off' ? 0 : ns.glow * (light ? .85 : .7)) * lerp(.55, 1, both)) * (1 - .55 * ns.fade); if (st < .004) return; const e = p * p * (3 - 2 * p); L.push(A.px, A.py, Z.px, Z.py, ...mix3(col.ink, col.line[ty], .15 + .85 * (ns.glow || 0)), 1, e * 1.02, st, wid, 0); });
        });
        // memory stars, plus a faint placeholder at every empty corner
        const tone = s => s.wet ? col.loud : mix3(mix3(col.ink, col.types[s.ty], .22), col.types[s.ty], (anchors[s.ty]?.glow || 0));
        const crowd = Math.min(W, H) < 480 ? lerp(1, Math.min(W, H) < 360 ? .42 : .7, clamp(list.length / 320)) : 1;
        const V = [], add = (s, flare) => { const b = 1 - s.mag; V.push(s.px, s.py, lerp(1.25, 2.4, Math.pow(b, 1.6)) * (s.wet ? 1.12 : 1) * bucket * zoom * crowd * (1 + .28 * (1 - s.item.age)), s.tw, ...tone(s), s.alpha, s.lit, s.dim, 1, flare); };
        for (const s of list) {
          const on = hs === s ? 1 : 0; s.lit = lerp(s.lit, on, k); s.dim = lerp(s.dim, hotType >= 0 && s.ty !== hotType ? .5 : hotType >= 0 && !on ? .08 : 0, k); const a = still ? 99 : t - s.born, fall = reduced ? 0 : .42;
          s.alpha = (.62 + .38 * (1 - s.mag)) * (reduced ? smooth(0, .7, a) : smooth(fall - .05, fall + .12, a)); const flare = reduced || a > 3 ? 0 : a < fall ? 0 : Math.exp(-(a - fall) * 3.4);
          if (s.alpha > .003) add(s, flare);
          if (!reduced && a >= 0 && a < fall + .5) { const [x, y] = at(s, rot), l = Math.max(W, H) * .42, dx = s.tw < .5 ? -.78 : .78; L.push((x + dx * l) * D, (y - l * .62) * D, x * D, y * D, ...col.types[s.ty], 1, Math.pow(clamp(a / fall), 1.25), 1 - smooth(fall, fall + .5, a), 3.2, 1); }
        }
        anchors.forEach((ns, ty) => { if (ns.count) for (const a of ns) if (!a.s) V.push(a.px, a.py, .74 * zoom, (a.px * 7 + 9) % 1, ...col.line[ty], light ? .4 : .34, 0, (ns.fade || 0) * .5, .5, 0); });
        // one meteor now and then, chosen by the clock so any moment can be drawn again
        if (!reduced) { const every = 17, i = Math.floor(t / every), R = rnd(i * 7907 + 13), s0 = R() * (every - 3), a = t - i * every - s0, dur = .55 + R() * .6; if (a > 0 && a < dur + .35) { const x0 = W * lerp(.1, .9, R()), y0 = H * lerp(.03, .3, R()), dir = (R() < .5 ? 1 : -1), len = lerp(150, 420, R()) * zoom, sl = lerp(.25, .62, R()); L.push(x0 * D, y0 * D, (x0 + dir * len) * D, (y0 + len * sl) * D, ...(light ? [1, 1, 1] : [.78, .92, .95]), 1, clamp(a / dur), (1 - smooth(dur * .8, dur + .35, a)) * lerp(.5, 1, R()), 2.4, 1); } }
        const N = []; anchors.forEach((ns, ty) => { if (!ns.count) return; const f = fig[ty], a = Math.max(opt.names ? .62 : 0, (ns.glow || 0) * .9) * (1 - .5 * (ns.fade || 0)); if (a < .01) return; const lowest = Math.min(...ns.map(q => q.py)), [x, y] = at({ px: f.x, py: lowest }, rot), w = text.w[ty]; N.push(Math.round((x - w / 2) * D), Math.round((y + 11 + 14 * (hs && hs.ty === ty ? hs.lit : 0)) * D), w * D, 24 * D, ...mix3(col.line[ty], col.ink, .55), a, ty / 10, (ty + 1) / 10, w / 160, 0); });

        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND);
        const common = p => { gl.useProgram(p.p); const u = p.u; gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uPole, pole[0] * D, pole[1] * D); gl.uniform2f(u.uRot, rot[0], rot[1]); gl.uniform1f(u.uS, S * D); gl.uniform1f(u.uT, t % 5000); gl.uniform1f(u.uDpr, D); gl.uniform1f(u.uHour, ease.hour); gl.uniform1f(u.uBase, base * D); gl.uniform1f(u.uLight, light); gl.uniform1f(u.uCalm, calm); gl.uniform3fv(u.uCool, col.cool); gl.uniform3fv(u.uWarm, col.warm); gl.uniform1i(u.uLand, 1); gl.uniform4fv(u.uLandBox, landBox); return u; };
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mw.tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, land.tex); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, fore); gl.activeTexture(gl.TEXTURE0);
        let u = common(P.sky); gl.uniform1i(u.uMW, 0); gl.uniform1f(u.uH, H * D); gl.uniform1f(u.uGrain, .012 + .03 * col.plain); gl.uniform1f(u.uMilky, ease.milky * lerp(.12, 1, smooth(.05, .8, ease.hour)) * (light ? .8 : 1.15));
        for (const [n, v] of [['uZen', 'zen'], ['uMid', 'mid'], ['uLow', 'low'], ['uHor', 'hor'], ['uRose', 'rose'], ['uAir', 'air'], ['uRock', 'rock'], ['uSnow', 'snow'], ['uSun', 'sun'], ['uGround', 'ground'], ['uInk', 'ink']]) gl.uniform3fv(u[n], col[v]);
        gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform1f(common(P.field).uLong, ease.long * .6); gl.bindVertexArray(B.field.vao); gl.drawArrays(gl.POINTS, 0, B.field.n);
        if (ease.long > .01) {
          if (B.dust.of !== field || B.dust.col !== col) { const G = []; B.dust.of = field; B.dust.col = col; for (let i = 0; i < field.length; i += 4) { if (field[i + 2] > .72) continue; const w = field[i + 3], b = 1 - field[i + 2], m = mix3(col.cool, col.warm, (w * 13) % 1); G.push(field[i], field[i + 1], b, (.2 + .5 * b) * (light ? .5 : .6), ...m, .55 + .5 * w); } upload(B.dust, G, 8); }
          const G = []; for (const s of list) G.push(s.px, s.py, 1.5 + (1 - s.mag) * 1.2, s.alpha * (1 - s.dim) * (light ? .8 : .85), ...tone(s), 1.35 + .5 * s.tw);
          upload(B.trail, G, 8); gl.uniform1f(common(P.trail).uLong, ease.long); for (const b of [B.dust, B.trail]) { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 44, b.n); }
        }
        u = common(P.fore); gl.uniform1i(u.uFore, 2); gl.uniform4fv(u.uForeBox, foreBox); gl.uniform1f(u.uH, H * D); gl.uniform1f(u.uGrain, .012 + .03 * col.plain); for (const [n, v] of [['uMid', 'mid'], ['uHor', 'hor'], ['uNear', 'near'], ['uLamp', 'lamp'], ['uInk', 'ink']]) gl.uniform3fv(u[n], col[v]); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (L.length) { upload(B.line, L, 12); common(P.line); gl.bindVertexArray(B.line.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.line.n); }
        if (V.length) { upload(B.star, V, 12); u = common(P.star); gl.uniform3fv(u.uInk, col.ink); gl.bindVertexArray(B.star.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.star.n); }
        if (N.length) { upload(B.text, N, 12); gl.useProgram(P.text.p); gl.uniform2f(P.text.u.uRes, canvas.width, canvas.height); gl.uniform1i(P.text.u.uTex, 0); gl.bindTexture(gl.TEXTURE_2D, text.tex); gl.bindVertexArray(B.text.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.text.n); }
        gl.bindVertexArray(null);
        if (sheetDirty) { sheet.paint({ w: W, h: H, dpr: D, C: IK, seed: 13, lines: ['Exposed all night from a hill with no signal. The dot is a memory, the line is a guess. If you can see two people under the tree, they said they would be home by eleven.'] }); sheetDirty = false; }
        const hp = hs ? at(hs, rot) : null; sheet.draw(W, H, D, IK, light ? .35 : .4, hp ? [hp[0], hp[1], hs.lit * .7, 30] : null, 7);
      },
      hit(x, y) {
        if (drag?.on) return null;
        const a = world.ang || 0, rot = [Math.cos(a), Math.sin(a)]; let best = null, bd = 1;
        for (const s of list) { const [sx, sy] = at(s, rot); if (sy > base) continue; const d = Math.hypot(sx - x, sy - y) / (26 + 6 * (1 - s.mag)); if (d < bd) { bd = d; best = s; } }
        return best ? best.item : null;
      },
      focus(item) { focused = item && stars.has(item.id) ? item : null; if (focused) spin = 0; },
      destroy() { if (dead) return; dead = true; gl.deleteTexture(sheet.tex); gl.deleteProgram(sheet.P.p); mw?.free(); land?.free(); gl.deleteTexture(fore); if (text) gl.deleteTexture(text.tex); for (const b of Object.values(B)) { gl.deleteBuffer(b.buf); gl.deleteVertexArray(b.vao); } gl.deleteVertexArray(empty); for (const p of Object.values(P)) gl.deleteProgram(p.p); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
      ang: 0,
    };
    const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const at = (s, r) => [pole[0] + (r[0] * s.px - r[1] * s.py) * S, pole[1] - (r[1] * s.px + r[0] * s.py) * S];
    return world;
  },
};
