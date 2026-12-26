// grow.js: the light, the camera and the moment code turns into a flower. Plain WebGL2, no libraries.
import { STRIDE, rng, clamp, lerp, norm, cross, add } from './flora.js';

const COMMON = `
float shp(float id,float u){ const float p=3.14159265; u=clamp(u,.0005,.9995);
  if(id<.5) return pow(sin(p*.5*min(u/.6,1.)),.8)*sqrt(max(0.,1.-pow(max(0.,(u-.5)/.5),2.3)));
  if(id<1.5) return pow(sin(p*pow(u,.74)),.82)*(1.-.12*u);
  if(id<2.5) return mix(.5,1.,smoothstep(0.,1.,u));
  if(id<3.5) return pow(sin(p*.5*min(u/.66,1.)),.72)*sqrt(max(0.,1.-pow(max(0.,(u-.6)/.4),2.6)));
  if(id<4.5) return pow(sin(p*pow(u,.62)),.9);
  if(id<5.5) return mix(.3,1.,smoothstep(.1,.8,u))*sqrt(1.-pow(max(0.,(u-.74)/.26),3.));
  return pow(sin(p*pow(u,.42)),.6); }`;

const VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 g; layout(location=1) in vec4 i0; layout(location=2) in vec4 i1; layout(location=3) in vec4 i2; layout(location=4) in vec4 i3; layout(location=5) in vec4 i4;
layout(location=6) in vec4 i5; layout(location=7) in vec4 i6; layout(location=8) in vec4 i7; layout(location=9) in vec4 i8; layout(location=10) in vec4 i9;
uniform mat4 uVP; uniform float uTime,uWind,uBloom; uniform vec3 uOff;
out vec3 vP,vN; out vec2 vU; flat out vec4 vA,vB,vC,vD,vE; ${COMMON}
float B;
vec3 surf(vec2 q){ float u=q.x,v=q.y; vec3 A=i1.xyz,D=i2.xyz,S=cross(A,D); float mode=i0.w, len=i1.w*mix(.3,1.,B)*smoothstep(0.,.12,B), wid=i2.w*mix(.45,1.,B);
  if(mode>1.5){ float a=(u-.5)*3.14159,b=v*3.14159; vec3 X=(A*sin(a)*i1.w+(D*cos(b)+S*sin(b))*cos(a)*i2.w*(1.+.07*cos(b*i4.w)*step(.5,i4.w)))*B; return i0.xyz+X; }
  float o=i3.x*mix(i8.w,1.,B), k=mode>.5?i3.y:i3.y*mix(.2,1.,B), th=o+k*u; vec3 C;
  if(mode>.5) len=i1.w*B;
  if(abs(k)<.01) C=len*u*(A*cos(o)+D*sin(o)); else C=len/k*(A*(sin(th)-sin(o))+D*(cos(o)-cos(th)));
  vec3 N=A*sin(th)-D*cos(th); C+=i0.xyz;
  if(mode>.5){ float b=v*3.14159,R=i2.w*(1.-i9.x*u)*(1.+.12*cos(b*i4.w)*step(.5,i4.w))*smoothstep(0.,.05,B); return C+(S*cos(b)+N*sin(b))*R; }
  float W=shp(i4.z,u)*wid, e=abs(v), kink=i5.w*40., wave=i3.w*u*u*(sin(v*i4.x+kink+u*3.)*(.3+.7*e*e)+.45*sin(v*i4.x*2.6+kink*2.1+u*8.)*e);
  float notch=i4.z>2.5&&i4.z<3.5 ? .018*sin(v*3.+kink)*pow(u,4.) : i4.z>4.5&&i4.z<5.5 ? .05*sin(v*8.+kink)*pow(u,6.) : 0.;
  wave*=smoothstep(0.,.55,W/max(wid,1e-4)); float cu=i3.z*mix(1.5,1.,B)+1e-4; vec3 X=C+(S*sin(cu*v)+N*(1.-cos(cu*v)))*W/cu;
  X+=N*(wave*len-i9.x*pow(u,4.)*len*B-i4.y*pow(e,3.5)*u*u*W*.9*B)+(A*cos(th)+D*sin(th))*notch*len;
  X+=N*i9.w*uWind*sin(uTime*2.6+i8.y+u*4.+kink)*u*u*(.6+.6*e); return X; }
void main(){ float ord=i7.w; B=clamp((uBloom*1.6-ord)/.6,0.,1.); B=B*B*(3.-2.*B);
  vec2 q=vec2(sin(g.x*1.5707963),g.y); if(i0.w>.5) q.x=g.x; const float e=.012; vec2 c=vec2(clamp(q.x,.004,.984),clamp(q.y,-.985,.985)); if(i0.w>.5) c=vec2(clamp(q.x,.02,.98),q.y);
  vec3 X=surf(q), X0=surf(c), X1=surf(c+vec2(e,0.)), X2=surf(c+vec2(0.,e)); vN=cross(X1-X0,X2-X0); if(i0.w>.5) vN=i0.w>1.5?normalize(X0-i0.xyz)/i1.w:-vN;
  float sw=abs(i8.x)*(i8.x<0.?pow(q.x,1.6):1.), t=uTime, w=sin(t*.8+i8.y+X.x*1.1)*.55+sin(t*1.73+i8.y*2.)*.22+sin(t*.31+X.x*.5)*.55;
  X+=vec3(w,-abs(w)*.12,.35*cos(t*.67+i8.y))*sw*uWind; X+=uOff;
  vP=X; vU=q; vA=vec4(i5.rgb,i5.w); vB=i6; vC=i7; vD=vec4(i1.w,i2.w,i4.w,i4.z+i0.w*10.); vE=vec4(i8.z,i9.y,i9.z,B); gl_Position=uVP*vec4(X,1.); }`;

const FRAG = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vP,vN; in vec2 vU; flat in vec4 vA,vB,vC,vD,vE; out vec4 o;
uniform vec3 uEye,uK,uKC,uR,uRC,uSky,uGnd,uFogC,uCodeC; uniform float uFog,uReveal,uExpo,uFocus,uBlur; uniform sampler2DShadow tS; uniform mat4 uLVP; uniform sampler2D tCode; uniform vec4 uPtr; uniform vec2 uRes; uniform float uScale,uPix,uPaint;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float shadow(vec3 p,float r){ vec4 q=uLVP*vec4(p,1.); vec3 s=q.xyz*.5+.5; if(any(lessThan(s,vec3(0.)))||any(greaterThan(s,vec3(1.)))) return 1.; float a=0.; vec2 t=r/vec2(textureSize(tS,0)); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; mat2 R=mat2(cos(j),sin(j),-sin(j),cos(j));
  a+=texture(tS,s+vec3(R*vec2(.9,.1)*t,0.)); a+=texture(tS,s+vec3(R*vec2(-.3,.8)*t,0.)); a+=texture(tS,s+vec3(R*vec2(-.7,-.5)*t,0.)); a+=texture(tS,s+vec3(R*vec2(.3,-.9)*t,0.)); a+=texture(tS,s+vec3(R*vec2(1.6,-1.2)*t,0.)); a+=texture(tS,s+vec3(R*vec2(-1.7,1.3)*t,0.)); return a/6.; }
void main(){
  float u=vU.x,v=vU.y,e=abs(v),mode=floor(vD.w/10.+.001),id=vD.w-mode*10.,rnd=vA.w; vec3 V=normalize(uEye-vP),N=normalize(vN); bool back=dot(N,V)<0.; if(back) N=-N;
  // ---- code first, flower after
  vec2 sp=(gl_FragCoord.xy/uRes-uPtr.xy)*vec2(uRes.x/uRes.y,1.); float near=exp(-dot(sp,sp)/.012)*uPtr.z;
  float r=clamp((uReveal*1.7-vC.w*.7),0.,1.); r=min(r,1.-near*.75);
  float glyph=0.,hot=0.;
#ifndef SOLID
  if(r<.999&&uPix>.5){ float k=h2(floor(vec2(v*vD.y,u*vD.x)*64.)+floor(rnd*60.)),q=r*1.25; if(k>q) discard; hot=smoothstep(.13,0.,q-k); }
  else if(r<.999){ vec2 T=vec2(v*vD.y,u*vD.x)*uScale+rnd*7.; vec2 cell=floor(T*vec2(96.,48.)); float ch=texture(tCode,vec2(T.x,-T.y)).r, seen=step(h2(cell+3.1),r*2.6), fill=step(n2(T*26.)*.7+h2(floor(T*vec2(192.,96.)))*.3,smoothstep(.42,.97,r)*1.05);
    if(max(ch*seen,fill)<.42) discard; glyph=1.-fill; }
#endif
  // ---- what the petal is made of
  float grain=n2(vec2(v*34.+rnd*90.,u*5.)), blot=n2(vec2(v*2.6+rnd*31.,u*3.4)); vec3 c=mix(vA.rgb,vB.rgb,smoothstep(0.,.46,u+(blot-.5)*.12)); c=mix(c,vC.rgb,smoothstep(.36,1.,u+(blot-.5)*.22));
  float line=0.,fine=0.; if(vD.z>.5&&mode<.5){ float x=id>3.5&&id<4.5 ? u*vD.z-e*1.9 : v*vD.z*.5+(n2(vec2(v*7.,u*4.)+rnd*17.)-.5)*.34*u, fw=fwidth(x); line=(1.-smoothstep(.02,.07+fw,abs(fract(x)-.5)))*clamp(1.2-fw*2.,0.,1.);
    float y=id>3.5&&id<4.5 ? e*vD.z*1.3+u*4. : x*3.7+n2(vec2(v*19.,u*11.))*.5, fy=fwidth(y); fine=(1.-smoothstep(.02,.12+fy,abs(fract(y)-.5)))*clamp(1.-fy*2.,0.,1.); if(id>3.5&&id<4.5){ line=max(line,(1.-smoothstep(.015,.05,e))*1.3); } }
  bool leaf=id>3.5&&id<4.5&&mode<.5; c*=1.+(grain-.5)*.2+(blot-.5)*.12; c=leaf?mix(c,c*1.7+.012,line*.45+fine*.1):mix(c,c*c*1.05+c*.3,line*.24*(1.-u*.5)+fine*.06);
  c=mix(c,vC.rgb*1.08,smoothstep(.8,1.,e)*u*.3*step(mode,.5)); if(back&&mode<.5) c=mix(c,vec3(dot(c,vec3(.3,.6,.1))),.18)*(leaf?1.25:.92);
  float ht=leaf?(line*.5+grain*.15)*.0008:(line*.7+fine*.16+grain*.3)*.0011; vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); N=normalize(abs(det)*N-sign(det)*(dFdx(ht)*r1+dFdy(ht)*r2)*clamp(1.6-fwidth(v)*14.,0.,1.));
  // ---- or, in the river painting, laid on with a loaded brush: strokes that follow the petal, thick at the ridges, a dark line round the edge
  float ridge=0.,edge=0.,dab=0.; if(uPaint>.001){ float W=max(vD.y,.001),Ln=max(vD.x,.01),px=length(vec2(dFdx(v),dFdy(v)))*W; float sw=max(.0125,px*3.2); float lanes=max(1.,floor(W/sw+.5)), y=mode<.5?v*lanes*.5+.35*sin(u*4.+rnd*30.)*(lanes>1.?1.:0.):v*4., ln=floor(y+.5*lanes), fy=fract(y+.5*lanes);
    float sl=max(.055,sw*4.5)/Ln, x=u/sl+h2(vec2(ln,floor(rnd*99.)))*3.7, sg=floor(x), fx=fract(x); float k=h2(vec2(ln*7.+sg,floor(rnd*199.))), k2=h2(vec2(sg*3.+ln,floor(rnd*77.)+5.)); dab=k; float br=n2(vec2(fy*7.+k*40.,fx*1.6+k2*9.));
    ridge=(br-.5)*.9+smoothstep(.0,.16,fy)*smoothstep(1.,.84,fy)*.35+smoothstep(.1,0.,fx)*.35; vec3 dk=c*c*.8+c*.16+vec3(.0,.003,.014), lt=min(c*1.45+.035,vec3(1.)); vec3 q=k<.26?dk:k<.6?c:k<.86?lt:mix(c,vec3(c.r*.8+.12,c.g*.9+.1,c.b*.5+.02),.6); float hi=max(c.r,max(c.g,c.b)),pale=smoothstep(.45,.8,dot(c,vec3(.3,.6,.1)))*smoothstep(.45,.15,(hi-min(c.r,min(c.g,c.b)))/max(hi,.001)); q=mix(q,k<.3?vec3(.34,.47,.68):k<.52?vec3(.72,.7,.38):k<.7?vec3(.62,.62,.78):vec3(.98,.97,.9),pale*.62); q=mix(q,vec3(.05,.12,.32),step(.955,k2)*.5); q*=.82+.36*br; c=mix(c,q,uPaint);
    float ew=clamp(px*2.2/W,.05,.5); edge=mode<.5?smoothstep(1.-ew*1.6,1.-ew*.6,e+(br-.5)*.12)*smoothstep(.02,.2,u)*step(px*5.,W):smoothstep(.72,.95,e)*step(px*4.,W); N=normalize(N+cross(N,normalize(dFdx(vP)+1e-6))*(br-.5)*.5*uPaint); }
  // ---- how the light meets it
  float nl=dot(N,uK), sh=shadow(vP+N*.006+uK*.008,3.4), so=shadow(vP+uK*.035,5.), ao=mode<.5?mix(vE.x,1.,smoothstep(0.,.72,u)):mix(.8,1.,u);
  float d=smoothstep(-.28,1.,nl)*mix(.12,1.,sh); if(uPaint>.001){ float j=(dab-.5)*.3, p3=(smoothstep(.12,.2,d+j*.5)+smoothstep(.4,.48,d+j)+smoothstep(.7,.78,d+j))/3.; d=mix(d,p3*.86+.08,uPaint*.8); } vec3 cs=mix(c*c*1.5+c*.12,c,clamp(d*1.5,0.,1.)); float thin=vE.z*step(mode,.5);
  vec3 L=cs*uKC*d; L+=pow(c,vec3(.72))*c*uKC*thin*so*(pow(max(0.,-nl),.8)*1.25+pow(max(0.,dot(-V,uK)),4.)*.8); L+=cs*mix(uGnd,uSky,N.y*.5+.5)*ao;
  float nv=max(0.,dot(N,V)); vec3 H=normalize(uK+V); L+=uRC*(c*.8+.06)*pow(1.-nv,2.6)*(max(0.,dot(N,uR))*1.5+.12)*(vE.y+.25)*mix(ao,1.,.5); L+=uKC*pow(max(0.,dot(N,H)),mix(10.,120.,vB.w))*vB.w*.42*sh*(1.-line*.4);
  if(uPaint>.001){ L+=vec3(.05,.11,.26)*(1.-d)*.42*uPaint*(c+.12); L*=1.+ridge*.34*uPaint; L=mix(L,vec3(.012,.026,.085)+c*.07,edge*.82*uPaint); }
  float dist=length(uEye-vP); L=mix(uFogC,L,exp(-max(0.,dist-uFocus)*uFog)); L*=uExpo; L=L*(2.51*L+.03)/(L*(2.43*L+.59)+.14); L=pow(clamp(L,0.,1.),vec3(1./2.2));
  L=mix(L,mix(uCodeC,L*1.3+.12,.62),glyph); L=mix(L,mix(uCodeC,vec3(1.),hot*.5),hot*.9); o=vec4(L,clamp(abs(dist-uFocus)*uBlur,0.,1.)); }`;

const DEPTH_FRAG = `#version 300 es
precision mediump float; flat in vec4 vC; uniform float uReveal; void main(){ if(uReveal*1.7-vC.w*.7<.72) discard; }`;

const BACK_V = `#version 300 es
out vec2 p; void main(){ p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,.9999,1.); }`;
const STUDIO = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec2 p; out vec4 o; uniform vec2 uRes,uPan; uniform vec3 uG0,uG1,uEye; uniform float uTime,uDay,uInk,uSoft; uniform sampler2D tSky,tPost; uniform vec4 uBox,uPlane; uniform sampler2DShadow tS; uniform mat4 uLVP;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float crease(float d,float w){ return smoothstep(w,0.,abs(d))*sign(d); }
void main(){ vec2 q=(p-vec2(.5,.56))*vec2(min(uRes.x/uRes.y,1.6),1.); float d=length(q); vec3 c=mix(uG1,uG0,smoothstep(0.,.78,d)); if(uDay>.001) c=mix(c,texture(tSky,(p-.5)*.94+.5+uPan).rgb,uDay);
  if(uInk>.001){ vec2 b=(p-uBox.xy)/(uBox.zw-uBox.xy); vec2 bp=(uBox.zw-uBox.xy)*uRes; vec2 e=(b-.5)*bp; float edge=(n2(b*vec2(70.,90.))-.5)*2.2; vec2 ed=abs(e)-bp*.5+edge*.6; float in_=smoothstep(1.,-1.,max(ed.x,ed.y));
    if(in_>0.){ vec2 t=vec2(b.x,1.-b.y); vec3 k=texture(tPost,t).rgb; float S=bp.y/900.; vec2 g=e/S;
      float wear=fb(b*vec2(5.,7.)+2.), fine=h2(floor(e/max(1.,S*1.1))), sc=0.; for(int i=0;i<5;i++){ float f=float(i),an=1.35+h2(vec2(f,3.))*.5; vec2 dr=vec2(cos(an),sin(an)); float o1=dot(b-vec2(h2(vec2(f,1.)),.5),vec2(dr.y,-dr.x)); sc+=smoothstep(.0016,.0,abs(o1+(n2(vec2(b.y*4.,f))-.5)*.02))*step(.55,n2(vec2(b.y*9.+f*3.,f))); }
      float lum=dot(k,vec3(.3,.6,.1)); k=mix(k,vec3(.91,.89,.84),clamp(sc*.55+smoothstep(.71,.76,wear+fine*.12)*.5,0.,.75)); k=mix(k,vec3(.04),smoothstep(.29,.25,wear+fine*.08)*.55);
      float cx=b.x-.5+(n2(vec2(b.y*11.,2.))-.5)*.006, c1=b.y-.335+(n2(vec2(b.x*9.,5.))-.5)*.005, c2=b.y-.668+(n2(vec2(b.x*9.,8.))-.5)*.005; k*=1.+.2*(crease(cx,.02)+crease(-c1,.016)+crease(-c2,.016)); k+=(smoothstep(.0013,.0,abs(cx))+smoothstep(.001,.0,abs(c1))+smoothstep(.001,.0,abs(c2)))*.32*step(.42,n2(b*vec2(60.,60.)));
      k*=.86+.28*fb(b*vec2(2.,2.6)+9.); k+=(fine-.5)*.09; k*=1.-.35*dot(b-.5,b-.5);
      // the flower really stands in front of it
      vec3 w=vec3(uPlane.xy+uPlane.zw*p,-.62); vec4 l=uLVP*vec4(w,1.); vec3 z=l.xyz*.5+.5; float sh=0.; for(int i=0;i<9;i++){ float a=float(i)*2.4+h2(gl_FragCoord.xy)*6.28,r=sqrt(float(i)+.5)*3.6; sh+=texture(tS,z+vec3(vec2(cos(a),sin(a))*r/2048.,-.002)); } k*=mix(.2,1.,sh/9.);
      // printed dot by dot
      vec2 h=mat2(.8,.6,-.6,.8)*e/(5.5*S); float dot_=length(fract(h)-.5)*1.45, ink=clamp(uInk*1.9-(1.-b.y)*.35-fb(b*4.)*.55,0.,1.); in_*=smoothstep(dot_-.12,dot_+.12,ink*1.25); c=mix(c,k,in_); } }
  c+=(h2(gl_FragCoord.xy+fract(uTime))-.5)/170.; o=vec4(c,uSoft); }`;
const POST = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform sampler2D tA,tB; uniform vec2 uRes; uniform float uBloomK,uTime,uVig,uMode,uGrain,uWear;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec4 a=texture(tA,p); vec3 b=texture(tB,p).rgb; vec3 c=mix(a.rgb,b,smoothstep(.08,.85,a.a)); vec3 g=b*smoothstep(.35,1.1,dot(b,vec3(.4))); c=1.-(1.-c)*(1.-g*uBloomK); vec2 q=p-.5; c*=1.-dot(q,q)*uVig;
  float t=floor(uTime*8.), S=max(1.,uRes.y/900.); float gr=h2(floor(gl_FragCoord.xy/S)+t*1.7)-.5; float l=dot(c,vec3(.3,.59,.11));
  if(uMode>.5){ if(uMode<1.5){ vec2 h=mat2(.707,.707,-.707,.707)*gl_FragCoord.xy/(4.4*S); float d=(sin(h.x*3.14159)*sin(h.y*3.14159))*.34; float k=smoothstep(-.06,.06,pow(l,.62)-.46+d+gr*.42+(n2(p*vec2(5.,7.))-.5)*.16); c=mix(vec3(.05,.05,.047),vec3(.9,.88,.83),k); }
    else if(uMode<2.5){ vec3 n=1.-pow(c,vec3(.72)); float m=dot(n,vec3(.3,.59,.11)); c=mix(n,mix(vec3(.05,.06,.12),vec3(.93,.94,.97),m),.55); c=mix(c,c*vec3(.86,.9,1.08),.8); }
    else { float heat=clamp(l*1.05+max(0.,c.r-c.g)*.55,0.,1.); c=mix(vec3(.015,.045,.03),vec3(.05,.42,.2),smoothstep(0.,.3,heat)); c=mix(c,vec3(.874,1.,.106),smoothstep(.26,.6,heat)); c=mix(c,vec3(.98,1.,.93),smoothstep(.6,.95,heat)); } }
  float x=floor(p.x*uRes.x/S/1.3), cut=step(.9988,h2(vec2(x,floor(uTime*3.))))*step(.4,n2(vec2(p.y*7.+x,t))); float du=step(.99986,h2(floor(gl_FragCoord.xy/(2.2*S))+floor(uTime*5.)*3.)); c+=(cut*.2+du*.55)*uWear; c+=gr*uGrain; o=vec4(c,1.); }`;
const BLUR = `#version 300 es
precision mediump float; in vec2 p; out vec4 o; uniform sampler2D tA; uniform vec2 uD; void main(){ vec4 s=texture(tA,p)*.1964; s+=(texture(tA,p+uD*1.411)+texture(tA,p-uD*1.411))*.2969; s+=(texture(tA,p+uD*3.294)+texture(tA,p-uD*3.294))*.0945; s+=(texture(tA,p+uD*5.176)+texture(tA,p-uD*5.176))*.0104; o=s; }`;

const FLY_V = `#version 300 es
precision highp float; layout(location=0) in vec2 g; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 ca; layout(location=4) in vec4 cb; layout(location=5) in vec4 s;
uniform mat4 uVP; uniform vec3 uX,uY; uniform float uT,uTime,uType,uText; uniform vec3 uHub; uniform vec2 uCell; out vec2 vG; out vec4 vC;
void main(){ float q=clamp(uT*2.-b.w*.55-s.z*.45,0.,1.), e=q*q*(3.-2.*q), f=pow(sin(3.14159*q),.8), w=s.w*6.283; vec3 P=mix(a.xyz,b.xyz,min(1.,e*1.35)); vec2 c=P.xy-uHub.xy; float turn=uHub.z*(1.-e)*(1.-e)*step(.0001,q)*smoothstep(0.,.25,q), R=length(c);
  float wind=pow(1.-e,1.6)*smoothstep(0.,.3,q); float a0=atan(c.y,c.x)+turn; float rad=mix(R,mix(R,.18+1.15*pow(1.-e,1.15)*(.55+.45*s.w),.85),wind); a0=mix(a0,floor(s.z*5.)*1.2566+(1.-e)*6.2+w*.035,wind*.92); P.xy=uHub.xy+vec2(cos(a0),sin(a0))*rad; P.z+=f*(.32*sin(w*3.+e*2.)+.1); float text=uText*(1.-smoothstep(0.,.06,q));
  vec2 h=mix(vec2(.0075,.0125)*(.8+.7*s.w),uCell*.5,text); float al=mix(ca.a,1.,smoothstep(0.,.05,q))*(1.-smoothstep(.86,1.,q))*mix(1.,step(a.w,uType),uText*step(q,.0001)); if(uText<.5) al*=smoothstep(0.,.08,q); if(al<.01) h*=0.;
  float r=f*(s.w-.5)*5.; vec2 k=g*h; k=vec2(cos(r)*k.x-sin(r)*k.y,sin(r)*k.x+cos(r)*k.y); gl_Position=uVP*vec4(P+uX*k.x+uY*k.y,1.);
  vec2 t=g*.5+.5; vG=(vec2(mod(s.x,16.),floor(s.x/16.))+vec2(.5+(t.x-.5)*.62,1.-t.y))/vec2(16.,8.); vC=vec4(mix(ca.rgb,cb.rgb,smoothstep(.1,.7,e))*(1.+f*.35),al); }`;
const FLY_F = `#version 300 es
precision mediump float; in vec2 vG; in vec4 vC; out vec4 o; uniform sampler2D tG; void main(){ float a=texture(tG,vG).a*vC.a; if(a<.02) discard; o=vec4(vC.rgb*a,a); }`;

// ---------- lit pixels with corners. they arrive on a spiral, lock to a grid, and shrink away as the real petals come up under them
const CUBE_V = `#version 300 es
precision highp float; layout(location=0) in vec3 g; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 ca; layout(location=4) in vec4 cb;
uniform mat4 uVP; uniform float uT,uTime,uGone,uGrid,uThrow; uniform vec3 uHub,uC1,uC2,uOff; out vec3 vN; out vec4 vC; flat out float vE;
void main(){ float r=ca.w,s=cb.w,ord=b.w, q=clamp(uT*2.1-ord*.55-r*.55,0.,1.); vec3 P,k=mix(uC1,uC2,step(.62,s)); k=mix(k,vec3(.93,.92,.88),step(.9,s)); float size,glow,spin;
  if(uThrow>.5){ float e=q*q*(3.-2.*q); P=mix(a.xyz,b.xyz,e); vec3 mid=vec3(uHub.x+(s-.5)*2.2,uHub.y+1.+r*.7,uHub.z+(r-.5)*1.6); P=mix(mix(a.xyz,mid,e),mix(mid,b.xyz,e),e); float w=sin(3.14159*q); float an=w*(2.+4.*s); vec2 d=P.xz-uHub.xz; d=vec2(cos(an)*d.x-sin(an)*d.y,sin(an)*d.x+cos(an)*d.y); P.xz=mix(P.xz,uHub.xz+d,w*.5);
    size=mix(.011,.0065,q)*(.6+.8*r)*smoothstep(0.,.04,uT)*(1.-smoothstep(.88,1.,q)); glow=.35+.65*w; spin=1.; k=mix(ca.rgb,mix(k,cb.rgb,smoothstep(.45,.95,q)),smoothstep(0.,.3,q)); }
  else { vec3 snap=(floor(b.xyz/uGrid)+.5)*uGrid; float e=1.-pow(1.-q,3.); vec3 A=a.xyz-uHub,D=snap-uHub; float R=mix(length(A.xz),length(D.xz),e), an=atan(A.z,A.x)+(1.-e)*(1.-e)*-7.-uTime*.12*(1.-e); float an1=atan(D.z,D.x); float lock=smoothstep(.55,.97,q); vec3 fly=uHub+vec3(cos(an)*R,mix(A.y,D.y,smoothstep(.1,.9,q))+.05*sin(uTime*1.3+r*20.)*(1.-e),sin(an)*R); vec3 near_=uHub+vec3(cos(an1+(1.-e)*5.)*R,D.y,sin(an1+(1.-e)*5.)*R); P=mix(fly,near_,smoothstep(.15,.6,q)); { float tl=.95*(1.-smoothstep(.1,.62,q)); vec3 z=P-uHub; z.yz=vec2(cos(tl)*z.y-sin(tl)*z.z,sin(tl)*z.y+cos(tl)*z.z); P=uHub+z; } P=mix(P,snap,lock);
    float gone=clamp(uGone*1.8-ord*.55-r*.25,0.,1.); size=mix(.0045+.0055*r,uGrid*.5,smoothstep(.8,1.,q))*(1.-smoothstep(0.,1.,gone))*smoothstep(0.,.1,uT+.06); float land=smoothstep(.84,.95,q)*(1.-smoothstep(.95,1.,q)); glow=mix(1.,.1,smoothstep(.86,1.,q))+land*.8+sin(gone*3.14159)*1.1; spin=1.-lock; k=mix(k,ca.rgb,smoothstep(.88,1.,q)*(1.-sin(gone*3.14159)*.45)); float scan=smoothstep(.05,0.,abs(P.y-uHub.y-1.1+fract(uTime*.33)*2.4)); glow+=scan*.7*smoothstep(.9,1.,q); }
  float t=(uTime*1.4+r*40.)*spin,c=cos(t),n=sin(t); mat3 M=mat3(c,0,-n,0,1,0,n,0,c)*mat3(1,0,0,0,cos(t*.7*spin),sin(t*.7*spin),0,-sin(t*.7*spin),cos(t*.7*spin)); vec3 N=abs(g.x)>1.5?vec3(sign(g.x),0,0):abs(g.y)>1.5?vec3(0,sign(g.y),0):vec3(0,0,sign(g.z)); vec3 G=clamp(g,-1.,1.); vN=M*N; vC=vec4(k,1.); vE=glow; gl_Position=uVP*vec4(P+uOff+M*G*size*.94,1.); if(size<.0004) gl_Position=vec4(3.,3.,3.,1.); }`;
const CUBE_F = `#version 300 es
precision highp float; in vec3 vN; in vec4 vC; flat in float vE; out vec4 o; uniform vec3 uK; void main(){ float d=.2+.95*max(0.,dot(normalize(vN),uK))+.12*max(0.,vN.y); vec3 c=vC.rgb*d; c=mix(c,vC.rgb*1.25+.06,clamp(vE,0.,1.)); c+=max(0.,vE-1.)*.55; o=vec4(min(c,1.),0.); }`;

// ---------- matrices, column major
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp = (f, asp, n, r, sx = 0, sy = 0) => { const t = 1 / Math.tan(f / 2), q = 1 / (n - r); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (r + n) * q, -1, 0, 0, 2 * r * n * q, 0]); };
const ortho = (w, h, n, f) => new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const look = (e, c, up) => { const z = norm(add(e, c, -1)), x = norm(cross(up, z)), y = cross(z, x), d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, e), -d(y, e), -d(z, e), 1]); };

const CELL = 64; export const GLYPHS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '♥…';
export const glyphIndex = c => Math.max(0, GLYPHS.indexOf(c));
function glyphSheet(font) { const c = document.createElement('canvas'); c.width = CELL * 16; c.height = CELL * 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `500 47px ${font}`; [...GLYPHS].forEach((ch, i) => g.fillText(ch, (i % 16 + .5) * CELL, (Math.floor(i / 16) + .54) * CELL)); return c; }
function codeSheet(font, text) { const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.fillStyle = '#fff'; g.font = `600 17px ${font}`; g.textBaseline = 'middle'; const t = text.replace(/\s+/g, ' '); let k = 0; for (let y = 0; y < 48; y++) for (let x = 0; x < 96; x++) { g.fillText(t[k++ % t.length], x * S / 96, (y + .5) * S / 48); } return c; }

// ---------- where a point on a petal is, for the characters that fly to it
const shapes = [u => Math.sin(Math.PI * .5 * Math.min(u / .6, 1)) ** .8 * Math.sqrt(1 - Math.max(0, (u - .5) / .5) ** 2.3), u => Math.sin(Math.PI * u ** .74) ** .82 * (1 - .12 * u), u => lerp(.5, 1, u), u => Math.sin(Math.PI * .5 * Math.min(u / .66, 1)) ** .72 * Math.sqrt(1 - Math.max(0, (u - .6) / .4) ** 2.6), u => Math.sin(Math.PI * u ** .62) ** .9, u => lerp(.3, 1, u), u => Math.sin(Math.PI * u ** .42) ** .6];
export function pointOn(f, o, u, v) { const A = [f[o + 4], f[o + 5], f[o + 6]], D = [f[o + 8], f[o + 9], f[o + 10]], S = cross(A, D), len = f[o + 7], wid = f[o + 11], mode = f[o + 3], at = [f[o], f[o + 1], f[o + 2]]; if (mode === 2) return add(at, A, (u - .5) * len);
  const op = f[o + 12], k = f[o + 13] || .001, th = op + k * u, q = len / k; let C = add(add(at, A, q * (Math.sin(th) - Math.sin(op))), D, q * (Math.cos(op) - Math.cos(th))); if (mode === 1) return C;
  const N = add(add([0, 0, 0], A, Math.sin(th)), D, -Math.cos(th)), cu = f[o + 14] + 1e-4, W = shapes[f[o + 18]](clamp(u, .01, .99)) * wid / cu; return add(add(C, S, Math.sin(cu * v) * W), N, (1 - Math.cos(cu * v)) * W); }

export class Garden {
  constructor(canvas, { font = 'monospace', code = 'const flower = petal => petal * sun; ', maxDpr = 1.75, shadow = 2048, msaa = 4 } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no-webgl2');
    this.cv = canvas; this.maxDpr = maxDpr; this.quality = 1; this.msaa = Math.min(msaa, gl.getParameter(gl.MAX_SAMPLES)); this.shadowSize = shadow; this.beds = []; this.fly = null; this.time = 0;
    this.eye = [0, 0, 5.2]; this.aim = [0, 0, 0]; this.fov = 2 * Math.atan(1 / 5.2); this.ptr = [0, 0, 0, 0]; this.shift = [0, 0]; this.day = 0; this.sky = null; this.skyEvery = 9; this.tick = 0; this.shadowEvery = 1; this.wind = 1; this.lightBox = 1.7; this.lightAim = [0, 0, 0];
    this.look = { key: [-.55, .75, .62], keyC: [2.15, 1.98, 1.78], rim: [.75, .35, -.7], rimC: [1.3, 1.15, 1.45], sky: [.2, .19, .25], gnd: [.1, .065, .07], fogC: [.02, .016, .02], fog: 0, expo: .92, focus: 5.2, blur: 0, g0: [.043, .034, .042], g1: [.135, .095, .115], bloom: .3, vig: .6, codeC: [.98, .8, .72], scale: .55 };
    const P = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    this.pMain = P(VERT, FRAG); this.pSolid = P(VERT, FRAG.replace('precision highp float;', '#define SOLID\nprecision highp float;')); this.pFast = P(VERT, `#version 300 es\nprecision mediump float; void main(){}`); this.pDepth = P(VERT, DEPTH_FRAG); this.program = P; this.pBack = P(BACK_V, STUDIO); this.pPost = P(BACK_V, POST); this.pBlur = P(BACK_V, BLUR); this.pFly = P(FLY_V, FLY_F); this.pCube = P(CUBE_V, CUBE_F);
    this.grid = { fine: this.mesh(20, 14), mid: this.mesh(10, 8), low: this.mesh(5, 4) }; this.empty = gl.createVertexArray();
    this.quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.tG = this.tex(glyphSheet(font), true); this.tCode = this.tex(codeSheet(font, code), true, gl.REPEAT);
    this.tS = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tS); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadow, shadow); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    this.fS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tS, 0); gl.drawBuffers([gl.NONE]); this.resize();
  }
  tex(src, mip, wrap) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap || gl.CLAMP_TO_EDGE); return t; }
  mesh(nu, nv) { const gl = this.gl, v = [], ix = []; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) v.push(i / nu, j / nv * 2 - 1); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); return { vb, ib, n: ix.length }; }
  // a bed goes to the graphics card once; after that growing it costs two numbers
  plantBed(bed, o = {}) { const gl = this.gl, parts = []; for (const lod of ['fine', 'mid', 'low']) { const d = new Float32Array(bed[lod]); if (!d.length) continue; const b = gl.createBuffer(), va = gl.createVertexArray(), g = o.mesh?.[lod] || this.grid[lod]; gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, g.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); for (let k = 0; k < 10; k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, STRIDE * 4, k * 16); gl.vertexAttribDivisor(k + 1, 1); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ib); gl.bindVertexArray(null); parts.push({ va, b, n: g.n, count: d.length / STRIDE, data: d, lod }); }
    const B = { parts, bloom: 1, reveal: 1, off: [0, 0, 0], shadow: true, ...o }; this.beds.push(B); return B; }
  remove(B) { const gl = this.gl; this.beds = this.beds.filter(x => x !== B); if (B) for (const p of B.parts) { gl.deleteBuffer(p.b); gl.deleteVertexArray(p.va); } }
  // n random places on a bed, spread by petal size: [x,y,z,order, r,g,b]
  scatter(B, n, seed = 9) { const r = rng(seed), w = [], pool = []; let sum = 0; for (const p of B.parts) for (let i = 0; i < p.count; i++) { const o = i * STRIDE; sum += p.data[o + 7] * p.data[o + 11] + .0004; w.push(sum); pool.push([p.data, o]); } const out = new Float32Array(n * 7); for (let k = 0; k < n; k++) { const x = r() * sum; let lo = 0, hi = w.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; w[m] < x ? lo = m + 1 : hi = m; } const [d, o] = pool[lo], u = r.r(.05, .97), P = pointOn(d, o, u, r.r(-.95, .95)), c = u < .5 ? 24 : 28, g = x => Math.min(1, (x * 1.5) ** (1 / 2.2)); out.set([P[0] + B.off[0], P[1] + B.off[1], P[2] + B.off[2], d[o + 31], g(d[o + c]), g(d[o + c + 1]), g(d[o + c + 2])], k * 7); } return out; }
  // characters on the move. from/to: Float32Array rows of 7; chars: glyph indices
  flight(from, to, chars, { text = false, visible = null, cell = [.01, .02], hub = [0, .2, 3] } = {}) { const gl = this.gl, n = to.length / 7, f = new Float32Array(n * 20), r = rng(21); for (let i = 0; i < n; i++) { const a = i * 7; f.set([from[a], from[a + 1], from[a + 2], from[a + 3], to[a], to[a + 1], to[a + 2], to[a + 3], from[a + 4], from[a + 5], from[a + 6], visible ? visible[i] : 0, to[a + 4], to[a + 5], to[a + 6], 1, chars[i], 0, r(), r()], i * 20); }
    if (this.fly) { gl.deleteBuffer(this.fly.b); gl.deleteVertexArray(this.fly.va); } const b = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW); for (let k = 0; k < 5; k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, 80, k * 16); gl.vertexAttribDivisor(k + 1, 1); } gl.bindVertexArray(null); return this.fly = { b, va, n, t: 0, type: 1, text, cell, hub }; }
  // from: rows of 7 or null (a wide spiral of loose pixels); to: rows of 7 from scatter()
  pixels(from, to, { grid = .04, hub = [0, 0, 0], c1 = [.874, 1, .106], c2 = [.24, .26, 1] } = {}) { const gl = this.gl, n = to.length / 7, f = new Float32Array(n * 16), r = rng(77), seen = new Set(); let m = 0;
    for (let i = 0; i < n; i++) { const a = i * 7; if (!from) { const key = Math.floor(to[a] / grid) * 73856093 ^ Math.floor(to[a + 1] / grid) * 19349663 ^ Math.floor(to[a + 2] / grid) * 83492791; if (seen.has(key)) continue; seen.add(key); }
      let p, c; if (from) { const b = a % from.length; p = [from[b], from[b + 1], from[b + 2], from[b + 3]]; c = [from[b + 4], from[b + 5], from[b + 6]]; } else { const u = r(), arm = Math.floor(r() * 5) * 1.2566, R = .16 + 2.1 * u ** .75, an = arm + Math.log(R + .1) * 2.3 + r.n() * .2; p = [hub[0] + Math.cos(an) * R, hub[1] + r.n() * (.05 + .16 * (1 - u)), hub[2] + Math.sin(an) * R, 0]; c = [to[a + 4], to[a + 5], to[a + 6]]; }
      f.set([...p, to[a], to[a + 1], to[a + 2], to[a + 3], ...c, r(), to[a + 4], to[a + 5], to[a + 6], r()], m++ * 16); }
    if (!this.cubeMesh) { const v = []; for (const ax of [0, 1, 2]) for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [x, y] of q) { const p = [0, 0, 0]; p[ax] = s * 2; p[(ax + 1) % 3] = x; p[(ax + 2) % 3] = y; v.push(...p); } } this.cubeMesh = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeMesh); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); }
    this.dropPixels(); const b = gl.createBuffer(), va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, this.cubeMesh); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, f.subarray(0, m * 16), gl.STATIC_DRAW); for (let k = 0; k < 4; k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, 64, k * 16); gl.vertexAttribDivisor(k + 1, 1); } gl.bindVertexArray(null); return this.cubes = { b, va, n: m, t: 0, gone: 0, grid, hub, c1, c2, thrown: !!from, off: [0, 0, 0] }; }
  dropPixels() { if (this.cubes) { this.gl.deleteBuffer(this.cubes.b); this.gl.deleteVertexArray(this.cubes.va); this.cubes = null; } }
  // the print behind a flower
  setPrint(canvas) { if (this.tPost) this.gl.deleteTexture(this.tPost); this.tPost = canvas ? this.tex(canvas, true) : null; }
  // the sky is slow, so it is painted a few times a second into its own picture
  setSky(k) { this.strokes = k.strokes || 0; this.figures = k.sprites; this.sheets = new Map(); if (k.sprites) this.pSprite = this.program(`#version 300 es
uniform vec4 uAt; out vec2 t; void main(){ t=vec2(gl_VertexID%2,gl_VertexID/2); gl_Position=vec4(uAt.xy+t*uAt.zw,0.,1.); }`, `#version 300 es
precision mediump float; in vec2 t; out vec4 o; uniform sampler2D tA; void main(){ o=texture(tA,vec2(t.x,1.-t.y)); }`); this.brush = k.strokes ? this.program(k.vert, k.frag) : null; this.sky = this.program(BACK_V, k.under || k); this.skyDirty = true; }
  paintSky(time) { const gl = this.gl, w = Math.min(1280, this.w), h = Math.round(w / this.aspect); if (!this.tSky || this.skyW !== w || this.skyH !== h) { if (this.tSky) { gl.deleteTexture(this.tSky); gl.deleteFramebuffer(this.fSky); } this.skyW = w; this.skyH = h; this.tSky = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tSky); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); this.fSky = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fSky); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tSky, 0); }
    const S = this.sky; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fSky); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(S.p); gl.bindVertexArray(this.empty); gl.uniform2f(S.u.uRes, w, h); gl.uniform1f(S.u.uTime, time); gl.uniform1f(S.u.uAsp, this.aspect); if (S.u.uHor) gl.uniform1f(S.u.uHor, this.horizon ?? .36); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.brush) { const { p, u } = this.brush; gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uAsp, this.aspect); gl.uniform1f(u.uHor, this.horizon ?? .36); gl.uniform1f(u.uN, this.strokes); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 14, this.strokes);
      if (this.figures) { const S = this.pSprite; gl.useProgram(S.p); gl.uniform1i(S.u.tA, 0); for (const [make, x, y, h] of this.figures(this.aspect, this.horizon ?? .36)) { let q = this.sheets.get(make); if (!q) { const c = make(); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); q = [this.tex(c, true), c.width / c.height]; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.sheets.set(make, q); } this.bind(0, q[0]); const w = h * q[1] / this.aspect; gl.uniform4f(S.u.uAt, (.5 + x - w / 2) * 2 - 1, y * 2 - 1, w * 2, h * 2); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } } gl.disable(gl.BLEND); } }
  resize() { const gl = this.gl, d = Math.min(window.devicePixelRatio || 1, this.maxDpr) * this.quality, w = Math.max(2, Math.round(this.cv.clientWidth * d)), h = Math.max(2, Math.round(this.cv.clientHeight * d)); this.aspect = w / h; if (w === this.w && h === this.h) return; this.w = this.cv.width = w; this.h = this.cv.height = h;
    for (const k of ['rC', 'rD']) if (this[k]) gl.deleteRenderbuffer(this[k]); for (const k of ['fM', 'fA', 'fB', 'fC']) if (this[k]) gl.deleteFramebuffer(this[k]); for (const k of ['tA', 'tB', 'tC']) if (this[k]) gl.deleteTexture(this[k]);
    this.rC = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.RGBA8, w, h); this.rD = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, this.msaa, gl.DEPTH_COMPONENT24, w, h);
    this.fM = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fM); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rD);
    const T = (a, b) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, a, b); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return [t, f]; };
    this.bw = Math.max(2, w >> 2); this.bh = Math.max(2, h >> 2); [this.tA, this.fA] = T(w, h); [this.tB, this.fB] = T(this.bw, this.bh);[this.tC, this.fC] = T(this.bw, this.bh); }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }
  draw(time) {
    const gl = this.gl, k = this.look, K = norm(k.key), R = norm(k.rim); this.time = time; const V = look(this.eye, this.aim, [0, 1, 0]), VP = this.VP = mul(persp(this.fov, this.aspect, .5, 60, ...this.shift), V), b = this.lightBox, LV = mul(ortho(b, b, .1, 14), look(add(this.lightAim, K, 7), this.lightAim, [0, 1, .01]));
    const near = this.ptr[2] > .01, solid = B => B.reveal >= 1 && !near, petals = (P, vp, shadow, only) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.uniform1f(P.u.uTime, time); gl.uniform1f(P.u.uWind, this.wind); for (const B of this.beds) { if (shadow && !B.shadow || B.reveal <= 0 || B.bloom <= 0 || only !== undefined && solid(B) !== only || P === this.pFast && B.flat) continue; gl.uniform1f(P.u.uBloom, B.bloom); gl.uniform1f(P.u.uReveal, B.reveal); gl.uniform3fv(P.u.uOff, B.off); for (const p of B.parts) { if (shadow && p.lod === 'low') continue; gl.bindVertexArray(p.va); gl.drawElementsInstanced(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0, p.count); } } };
    if (this.sky && this.day > 0 && (this.skyDirty || this.skyH !== Math.round(this.skyW / this.aspect) || this.tick % this.skyEvery === 0)) { this.paintSky(time); this.skyDirty = false; }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); const castNow = this.tick++ % this.shadowEvery === 0; if (castNow) this.LV = LV;
    if (castNow) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fS); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); this.bind(0, null); this.bind(1, null); this.bind(2, null); petals(this.pDepth, LV, true); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fM); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.depthMask(false); gl.useProgram(this.pBack.p); const ub = this.pBack.u; gl.bindVertexArray(this.empty); gl.uniform2f(ub.uRes, this.w, this.h); gl.uniform1f(ub.uTime, time); if (ub.uG0) gl.uniform3fv(ub.uG0, k.g0); if (ub.uG1) gl.uniform3fv(ub.uG1, k.g1); gl.uniform1f(ub.uDay, this.sky ? this.day : 0); gl.uniform1f(ub.uSoft, this.soft || 0); const bx = this.box, inkOn = this.tPost && bx ? this.ink : 0; gl.uniform1f(ub.uInk, inkOn); if (inkOn > 0) { gl.uniform4fv(ub.uBox, bx); const lo = this.unproject(0, this.cv.clientHeight, -.62), hi = this.unproject(this.cv.clientWidth, 0, -.62); gl.uniform4f(ub.uPlane, lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]); gl.uniformMatrix4fv(ub.uLVP, false, this.LV); } this.bind(1, this.tPost || null); gl.uniform1i(ub.tPost, 1); this.bind(2, this.tS); gl.uniform1i(ub.tS, 2); gl.uniform2fv(ub.uPan, this.pan || [0, 0]); this.bind(0, this.tSky || null); gl.uniform1i(ub.tSky, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    if (this.beds.some(solid)) { gl.colorMask(false, false, false, false); petals(this.pFast, VP, false, true); gl.colorMask(true, true, true, true); }
    for (const [M, only] of [[this.pSolid, true], [this.pMain, false]]) { if (!this.beds.some(B => solid(B) === only)) continue; const u = M.u; gl.useProgram(M.p); this.bind(0, this.tS); this.bind(1, this.tCode); gl.uniform1i(u.tS, 0); gl.uniform1i(u.tCode, 1); gl.uniformMatrix4fv(u.uLVP, false, this.LV); gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uK, K); gl.uniform3fv(u.uKC, k.keyC); gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uRC, k.rimC); gl.uniform3fv(u.uSky, k.sky); gl.uniform3fv(u.uGnd, k.gnd); gl.uniform3fv(u.uFogC, k.fogC); gl.uniform1f(u.uFog, k.fog); gl.uniform1f(u.uExpo, k.expo); gl.uniform1f(u.uFocus, k.focus); gl.uniform1f(u.uBlur, k.blur); gl.uniform4fv(u.uPtr, this.ptr); gl.uniform2f(u.uRes, this.w, this.h); gl.uniform3fv(u.uCodeC, k.codeC); gl.uniform1f(u.uScale, k.scale); gl.uniform1f(u.uPix, this.pix ? 1 : 0); gl.uniform1f(u.uPaint, this.paint || 0); petals(M, VP, false, only); }
    const cu = this.cubes; if (cu && cu.gone < 1 && !(cu.thrown && cu.t >= 1)) { const { p, u } = this.pCube; gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uT, cu.t); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uGone, cu.gone); gl.uniform1f(u.uGrid, cu.grid); gl.uniform1f(u.uThrow, cu.thrown ? 1 : 0); gl.uniform3fv(u.uHub, cu.hub); gl.uniform3fv(u.uC1, cu.c1); gl.uniform3fv(u.uC2, cu.c2); gl.uniform3fv(u.uOff, cu.off); gl.uniform3fv(u.uK, K); gl.bindVertexArray(cu.va); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, cu.n); }
    const f = this.fly; if (f && f.t < 1) { const p = this.pFly; gl.useProgram(p.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.bind(0, this.tG); gl.uniform1i(p.u.tG, 0); gl.uniformMatrix4fv(p.u.uVP, false, VP); gl.uniform3f(p.u.uX, V[0], V[4], V[8]); gl.uniform3f(p.u.uY, V[1], V[5], V[9]); gl.uniform1f(p.u.uT, f.t); gl.uniform1f(p.u.uTime, time); gl.uniform1f(p.u.uType, f.type); gl.uniform1f(p.u.uText, f.text ? 1 : 0); gl.uniform2f(p.u.uCell, ...f.cell); gl.uniform3f(p.u.uHub, ...f.hub); gl.bindVertexArray(f.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, f.n); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fM); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fA); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); const q = this.pBlur; gl.useProgram(q.p); gl.uniform1i(q.u.tA, 0); gl.viewport(0, 0, this.bw, this.bh); const pass = (src, dst, x, y) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst); this.bind(0, src); gl.uniform2f(q.u.uD, x / this.bw, y / this.bh); gl.drawArrays(gl.TRIANGLES, 0, 3); }; pass(this.tA, this.fB, .6, .6); pass(this.tB, this.fC, 1, 0); pass(this.tC, this.fB, 0, 1); if (k.blur) { pass(this.tB, this.fC, 1.7, 0); pass(this.tC, this.fB, 0, 1.7); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); const z = this.pPost; gl.useProgram(z.p); this.bind(0, this.tA); this.bind(1, this.tB); gl.uniform1i(z.u.tA, 0); gl.uniform1i(z.u.tB, 1); gl.uniform2f(z.u.uRes, this.w, this.h); gl.uniform1f(z.u.uBloomK, k.bloom); gl.uniform1f(z.u.uTime, time); gl.uniform1f(z.u.uVig, k.vig); gl.uniform1f(z.u.uMode, this.print || 0); gl.uniform1f(z.u.uGrain, this.grain ?? .035); gl.uniform1f(z.u.uWear, this.wear ?? .5); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
  // where a pixel sits on the plane z (camera looking straight ahead)
  unproject(px, py, z = 0) { const d = (this.eye[2] - z) * Math.tan(this.fov / 2), nx = px / this.cv.clientWidth * 2 - 1 - this.shift[0], ny = 1 - py / this.cv.clientHeight * 2 - this.shift[1]; return [this.eye[0] + nx * d * this.aspect, this.eye[1] + ny * d, z]; }
  perPixel(z = 0) { return 2 * (this.eye[2] - z) * Math.tan(this.fov / 2) / this.cv.clientHeight; }
  project(p) { const m = this.VP, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * .5 + .5) * this.cv.clientWidth, (.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w * .5) * this.cv.clientHeight, w]; }
}
