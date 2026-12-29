// The lightsaber scene: one full-screen WebGL shader, no libraries.
const N = 9;       // current blade + 8 fading copies behind it
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 mid; uniform float unit; uniform vec3 col, R, U, H[${N}], D[${N}]; uniform float len, air, flash, time;
const float FLOOR = -1.05;
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }

// Closest approach of a ray and a segment: x = distance, y = how far along the ray.
vec2 near(vec3 ro, vec3 rd, vec3 a, vec3 b){
vec3 v=b-a, w=ro-a; float B=dot(rd,v), C=dot(v,v), d=dot(rd,w), e=dot(v,w), q=C-B*B;
float s=clamp(q>1e-5 ? (e-B*d)/q : 0., 0., 1.);
float t=max(0., dot(a+v*s-ro, rd));
s=clamp(dot(ro+rd*t-a,v)/max(C,1e-5),0.,1.);
return vec2(length(ro+rd*t-a-v*s), t);
}
vec3 bladeLight(vec3 p, vec3 n){          // the blade as a line-shaped lamp
vec3 s=vec3(0.);
for(int i=0;i<4;i++){ vec3 l=H[0]+D[0]*(.12+len*(float(i)+.5)/4.)-p; float d2=dot(l,l); s+=vec3(max(dot(n,l)/sqrt(d2),0.)/(d2+.05)); }
return s*col*len*(.5+.35*air+1.6*flash);
}
vec3 blade(vec3 ro, vec3 rd, float far, float soft){
vec3 c=vec3(0.);
for(int i=0;i<${N};i++){
  float f=i==0?1.:.34*pow(.74,float(i))*air; vec2 q=near(ro,rd,H[i]+D[i]*.125,H[i]+D[i]*(.125+len));
  if(q.y>far||len<.01) continue;
  float d=max(q.x-.004,0.);
  c+=f*col*(.0011*(1.+air+3.*flash)/(d*d+.0009+soft)+.0085*max(1./(d+.05+soft)-.9,0.));
  if(i==0) c+=vec3(1.)*smoothstep(.017+soft*4.,.008,q.x)*(1.3-soft*20.);
}
return c;
}
float hilt(vec3 p){                       // p in the hilt's own frame, y along the blade
float r=length(p.xz), y=p.y;
float rad=.0235+.003*smoothstep(.07,.085,y)-.004*smoothstep(.045,.05,y)*smoothstep(.075,.07,y);
if(y<.02&&y>-.12) rad-=.0025*smoothstep(-.2,.5,sin(y*330.));
rad+=.003*smoothstep(-.135,-.145,y);
float d=max(r-rad, abs(y+.02)-.145);
vec3 b=abs(p-vec3(0.,.034,.024))-vec3(.006,.011,.006);
return min(d*.8, length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.001);
}
vec3 world(vec3 ro, vec3 rd, out float t, out vec3 n, out float gloss){
t=60.; n=vec3(0.,1.,0.); gloss=0.; vec3 base=vec3(0.);
if(rd.y<0.){ t=(FLOOR-ro.y)/rd.y; vec3 p=ro+rd*t; vec2 g=abs(fract(p.xz*.8)-.5); float seam=smoothstep(.485,.497,max(g.x,g.y)); base=vec3(.17,.18,.2)*(1.-.6*seam)*(.85+.3*hash(floor(p.xz*.8+.0))); gloss=1.-seam; }
for(int i=0;i<10;i++){
  float side=mod(float(i),2.)<.5?-1.:1.; vec2 c=vec2(side*2.1,-1.2-2.6*floor(float(i)/2.)), o=ro.xz-c;
  float a=dot(rd.xz,rd.xz), b=dot(o,rd.xz), h=b*b-a*(dot(o,o)-.11);
  if(h>0.){ float k=(-b-sqrt(h))/a; if(k>0.&&k<t){ t=k; vec3 p=ro+rd*k; n=vec3((p.xz-c)/.332,0.).xzy; float an=atan(n.z,n.x); n=normalize(n+vec3(-n.z,0.,n.x)*.35*sin(an*16.)); base=vec3(.3,.29,.29)*(.75+.25*step(.04,abs(p.y+.55))); gloss=0.; } }
}
if(t>59.) return vec3(.006,.008,.013);
vec3 p=ro+rd*t, c=base*(bladeLight(p,n)*.55+vec3(.02,.025,.038)*(.6+.4*n.y));
return mix(vec3(.006,.008,.013), c, exp(-.15*t));
}
void main(){
vec2 uv=(gl_FragCoord.xy-mid)*2./unit;
vec3 ro=vec3(.0,.5,1.02), f=normalize(vec3(0.,.06,-.62)-ro), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f);
uv+=flash*.02*vec2(sin(time*90.),cos(time*77.));
vec3 rd=normalize(f*1.55+uv.x*r+uv.y*u), n; float t, g;
vec3 c=world(ro,rd,t,n,g);
if(g>0.&&t<40.){ vec3 p=ro+rd*t, q=reflect(rd,n), m; float t2,g2; float fr=.42+.5*pow(1.-max(dot(-rd,n),0.),4.); c+=g*fr*(world(p+n*.001,q,t2,m,g2)+blade(p,q,t2,.0012)); }
vec2 k=near(ro,rd,H[0]-D[0]*.17,H[0]+D[0]*.13);
if(k.x<.05){
  float s=k.y-.07; vec3 p;
  for(int i=0;i<44;i++){ p=ro+rd*s-H[0]; float d=hilt(vec3(dot(p,R),dot(p,D[0]),dot(p,U))); if(d<.0004||s>k.y+.09) break; s+=d; }
  if(s<k.y+.09&&s<t){
    vec3 q=vec3(dot(p,R),dot(p,D[0]),dot(p,U)); vec2 e=vec2(.0006,0.);
    vec3 m=normalize(vec3(hilt(q+e.xyy)-hilt(q-e.xyy),hilt(q+e.yxy)-hilt(q-e.yxy),hilt(q+e.yyx)-hilt(q-e.yyx)));
    m=normalize(R*m.x+D[0]*m.y+U*m.z); bool grip=q.y<.02&&q.y>-.12, btn=q.z>.0245&&q.y>.02&&q.y<.047;
    vec3 a=grip?vec3(.07):vec3(.55,.56,.58), l=normalize(vec3(-.5,.8,.6)), rr=reflect(rd,m);
    c=a*(.12+.75*max(dot(m,l),0.))+(grip?.15:.7)*pow(max(dot(rr,l),0.),24.)+(grip?.1:.4)*col*smoothstep(.2,1.,dot(rr,D[0]))*(.6+air+flash)*step(.01,len);
    if(btn) c=vec3(.75,.06,.04)*(.4+.8*max(dot(m,l),0.)); t=s;
  }
}
c+=blade(ro,rd,t+.03,0.);
c+=col*flash*.12;
c=c/(1.+.55*c); c=pow(c,vec3(.4545)); c=mix(c,c*c*(3.-2.*c),.75);
c*=max(0.,1.-.22*min(dot(uv*.55,uv*.55),2.5)); c+=(hash(gl_FragCoord.xy+time)-.5)/200.;
gl_FragColor=vec4(c,1.);
}`;
export class Saber3D {
  constructor(canvas) {
    this.c = canvas; this.trail = []; this.len = 0; this.last = 0; this.scale = 1; this.slow = 0;
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) return;
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return; }
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['mid', 'unit', 'col', 'R', 'U', 'H', 'D', 'len', 'air', 'flash', 'time']) this.u[k] = gl.getUniformLocation(pr, k);
    this.ok = true;
  }
  draw(s, now) {           // s: pitch, yaw, roll in degrees; air, flash 0..1; on
    const gl = this.gl, u = this.u, dt = Math.min(100, now - this.last || 16); this.last = now;
    // Drop the resolution only after a long run of slow frames, not for a single stutter.
    this.slow = dt > 24 && dt < 90 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 90 && this.scale > .5) { this.scale *= .85; this.slow = 0; }
    const q = Math.min(1.25, devicePixelRatio || 1) * this.scale, W = Math.round(this.c.clientWidth * q), H = Math.round(this.c.clientHeight * q);
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    gl.viewport(0, 0, W, H);
    this.len += ((s.on ? 1 : 0) - this.len) * (1 - Math.exp(-dt / 90));
    const r = Math.PI / 180, P = s.pitch * r, Y = s.yaw * r, A = s.roll * r, cp = Math.cos(P), sp = Math.sin(P), cy = Math.cos(Y), sy = Math.sin(Y);
    const D = [-sy * cp, sp, -cy * cp], R0 = [cy, 0, -sy], U0 = [sy * sp, cp, cy * sp], ca = Math.cos(A), sa = Math.sin(A);
    const R = R0.map((v, i) => v * ca + U0[i] * sa), U = U0.map((v, i) => v * ca - R0[i] * sa), h = [-.16 * sy, .1 * sp, .12];
    this.trail.unshift([h, D]); this.trail.length = Math.min(this.trail.length, 9);
    const T = Array.from({ length: 9 }, (_, i) => this.trail[Math.min(i, this.trail.length - 1)]);
    const I = this.inset || {}, cw = this.c.clientWidth, ch = this.c.clientHeight, fw = Math.max(cw * .25, cw - (I.left || 0) - (I.right || 0)), fh = Math.max(ch * .25, ch - (I.top || 0) - (I.bottom || 0));
    gl.uniform2f(u.mid, ((I.left || 0) + fw / 2) * W / cw, (ch - (I.top || 0) - fh / 2) * H / ch); gl.uniform1f(u.unit, Math.min(fw, fh) * W / cw); gl.uniform3f(u.col, .12, 1, .22); gl.uniform3fv(u.R, R); gl.uniform3fv(u.U, U);
    gl.uniform3fv(u.H, T.flatMap(t => t[0])); gl.uniform3fv(u.D, T.flatMap(t => t[1]));
    gl.uniform1f(u.len, this.len * 1.25); gl.uniform1f(u.air, s.air); gl.uniform1f(u.flash, s.flash); gl.uniform1f(u.time, now / 1000 % 100);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
