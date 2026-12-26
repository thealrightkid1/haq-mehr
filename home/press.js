// press.js: what happens to a picture between the world and the paper. One pass over the finished frame.
const V = `#version 300 es
out vec2 p; void main(){ p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const F = `#version 300 es
precision highp float; in vec2 p; out vec4 o; uniform sampler2D tA; uniform vec2 uRes; uniform float uMode,uGrain,uT,uS; uniform vec3 uInk;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 px=gl_FragCoord.xy/uS; vec3 c=texture(tA,p).rgb; float l=dot(c,vec3(.3,.59,.11)), gr=h2(floor(px)+uT*1.7)-.5;
  if(uMode<1.5){ vec2 drag=vec2((n2(vec2(px.y*.02,3.))-.5)*.0016,0.); c=texture(tA,p+drag).rgb; l=dot(c,vec3(.34,.56,.1)); vec2 h=mat2(.707,.707,-.707,.707)*px/3.1; float d=sin(h.x*3.14159)*sin(h.y*3.14159)*.36; float toner=(n2(p*vec2(5.,7.))-.5)*.2+(n2(p*vec2(1.2,90.))-.5)*.05;
    float L=clamp((pow(l,.5)-.2)/.68,0.,1.); float k=smoothstep(-.08,.08,L-.5+d+gr*(.1+uGrain*.45)*(.35+L)+toner*(.3+L)); c=mix(vec3(.045,.045,.042),vec3(.914,.898,.855),k); c=mix(c,vec3(.045),step(.9993-uGrain*.0006,h2(floor(px/1.7)+4.))*k); float bar=smoothstep(.0012,0.,abs(p.x-.873))*step(.35,n2(vec2(p.y*22.,2.))); c=mix(c,vec3(.914,.898,.855),bar*.5); }
  else if(uMode<2.5){ vec3 n=1.-pow(c,vec3(.68)); float m=dot(n,vec3(.3,.59,.11)); c=mix(n,mix(vec3(.05,.06,.1),vec3(.93,.93,.95),smoothstep(.03,.98,m)),.45); c*=vec3(.93,.95,1.02); c+=gr*.1*uGrain; }
  else if(uMode<3.5){ float heat=clamp(l*1.1+max(0.,c.r-c.g)*.55+max(0.,c.g-c.b)*.12,0.,1.); vec3 k=mix(vec3(.012,.035,.026),vec3(.04,.36,.2),smoothstep(0.,.28,heat)); k=mix(k,vec3(.874,1.,.106),smoothstep(.24,.58,heat)); k=mix(k,vec3(.98,1.,.93),smoothstep(.6,.95,heat)); c=k+gr*.16*uGrain; }
  else if(uMode<4.5){ float s=abs(l*2.05-.62); s=smoothstep(.02,.92,s); float eg=abs(l-textureLod(tA,p+vec2(1.6,1.6)/uRes,0.).g); vec3 k=mix(vec3(.05,.05,.055),vec3(.86,.85,.83),s); c=mix(k,k*(.5+c*1.1),.25)+eg*.5; c+=gr*.16*uGrain; }
  else { vec2 h=mat2(.94,.34,-.34,.94)*px/3.6; float d=(length(fract(h)-.5)-.36); float k=smoothstep(-.1,.1,pow(l,.6)*.95-.36+(-d)*.62+gr*uGrain*.3); c=mix(vec3(.043),uInk,k); }
  float x=floor(px.x/1.3), cut=step(.9991,h2(vec2(x,floor(uT/3.))))*step(.45,n2(vec2(px.y*.012+x,uT))); c+=cut*.18*uGrain*2.; o=vec4(c,1.); }`;
export const TREATMENTS = [['clean', 'Clean'], ['copy', 'Photocopy'], ['negative', 'Negative'], ['infrared', 'Infrared'], ['solar', 'Solarised'], ['ink', 'One ink']];
const MODE = { copy: 1, negative: 2, infrared: 3, solar: 4, ink: 5 };

export class Press {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false }); if (!gl) throw new Error('no webgl2'); this.cv = canvas;
    const p = this.p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); gl.useProgram(p);
    this.u = Object.fromEntries(['tA', 'uRes', 'uMode', 'uGrain', 'uT', 'uS', 'uInk'].map(n => [n, gl.getUniformLocation(p, n)])); gl.bindVertexArray(gl.createVertexArray()); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  // must run in the same task as the world's own frame, while its picture is still there
  print(src, treatment, { grain = .4, ink = [.87, 1, .1], t = 0, scale = 1 } = {}) {
    const gl = this.gl, u = this.u; if (this.cv.width !== src.width || this.cv.height !== src.height) { this.cv.width = src.width; this.cv.height = src.height; } if (!src.width) return; gl.viewport(0, 0, src.width, src.height); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.uniform1i(u.tA, 0); gl.uniform2f(u.uRes, src.width, src.height); gl.uniform1f(u.uMode, MODE[treatment] || 1); gl.uniform1f(u.uGrain, grain); gl.uniform1f(u.uT, Math.floor(t * 8) % 977); gl.uniform1f(u.uS, Math.max(1, scale)); gl.uniform3fv(u.uInk, ink); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
