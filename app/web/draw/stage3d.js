// A small WebGL2 renderer: simple solids, a soft key light with shadows, contact shading, glow and particles. No libraries.
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  mad: (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
};
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const look = (e, t, up = [0, 1, 0]) => { const z = V.norm(V.sub(e, t)), x = V.norm(V.cross(up, z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); };
const persp = (f, a, n, r) => { const k = 1 / Math.tan(f / 2); return new Float32Array([k / a, 0, 0, 0, 0, k, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); };
const ortho = (s, n, f) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
// A frame with its y axis along d. "side" steers the x axis.
export const frame = (o, d, side = [1, 0, 0], s = [1, 1, 1]) => { const y = V.norm(d); let x = V.mad(side, y, -V.dot(side, y)); if (V.len(x) < 1e-3) x = V.cross([0, 0, 1], y); x = V.norm(x); const z = V.cross(x, y); return new Float32Array([x[0] * s[0], x[1] * s[0], x[2] * s[0], 0, y[0] * s[1], y[1] * s[1], y[2] * s[1], 0, z[0] * s[2], z[1] * s[2], z[2] * s[2], 0, o[0], o[1], o[2], 1]); };
export const at = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const lin = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

// Rounds a coarse outline into a smooth curve (Catmull-Rom).
export const curve = (P, k = 4) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; o.push([0, 1].map(q => .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } } o.push(P[P.length - 1]); return o.map(([r, y]) => [Math.max(0, r), y]); };

// ---- meshes: flat arrays of position + normal, plain triangles
export function lathe(prof, seg = 40, smooth = false) {
  const out = [], ns = prof.slice(1).map((p, i) => { const q = prof[i], dr = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
  const nAt = (i, s) => { if (!smooth) return ns[s]; const a = ns[Math.max(0, i - 1)], b = ns[Math.min(ns.length - 1, i)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const v = (i, s, a) => { const [r, y] = prof[i], n = nAt(i, s), c = Math.cos(a), d = Math.sin(a); return [r * c, y, r * d, n[0] * c, n[1], n[0] * d]; };
  for (let s = 0; s < prof.length - 1; s++) for (let k = 0; k < seg; k++) { const a = k / seg * 2 * Math.PI, b = (k + 1) / seg * 2 * Math.PI, A = v(s, s, a), B = v(s + 1, s, a), C = v(s + 1, s, b), D = v(s, s, b); out.push(...A, ...B, ...C, ...A, ...C, ...D); }
  return out;
}
const ball = (seg = 26, n = 14) => lathe(Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI; return [Math.max(0, Math.cos(a)), Math.sin(a)]; }), seg, true);
function torus(t, n = 40, m = 8) { const o = [], P = (a, b) => { const c = Math.cos(a), s = Math.sin(a), x = Math.cos(b), y = Math.sin(b); return [(1 + t * x) * c, t * y, (1 + t * x) * s, x * c, y, x * s]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i / n * 2 * Math.PI, a2 = (i + 1) / n * 2 * Math.PI, b = j / m * 2 * Math.PI, b2 = (j + 1) / m * 2 * Math.PI, A = P(a, b), B = P(a, b2), C = P(a2, b2), D = P(a2, b); o.push(...A, ...B, ...C, ...A, ...C, ...D); } return o; }
function box() { const o = []; for (let x = 0; x < 3; x++) for (const s of [-1, 1]) { const u = (x + 1) % 3, w = (x + 2) % 3, q = (a, b) => { const p = [0, 0, 0, 0, 0, 0]; p[x] = s * .5; p[u] = a * .5; p[w] = b * .5; p[3 + x] = s; return p; }; const A = q(-1, -1), B = q(1, -1), C = q(1, 1), D = q(-1, 1); o.push(...A, ...B, ...C, ...A, ...C, ...D); } return o; }
// A symmetric plate: width(y) for y in 0..1, unit thickness, slightly domed front and back.
export function plate(width, n = 60) {
  const o = [], tri = (a, b, c) => o.push(...a, ...b, ...c), dome = u => .5 + .55 * (1 - u * u);
  for (let i = 0; i < n; i++) { const y0 = i / n, y1 = (i + 1) / n, w0 = width(y0), w1 = width(y1);
    for (const s of [-1, 1]) { for (let j = 0; j < 8; j++) { const u0 = -1 + j / 4, u1 = -1 + (j + 1) / 4, P = (u, y, w) => { const nx = u * .22; const l = Math.hypot(nx, 1); return [u * w, y, s * dome(u), nx / l, 0, s / l]; }; const A = P(u0, y0, w0), B = P(u1, y0, w0), C = P(u1, y1, w1), D = P(u0, y1, w1); tri(A, B, C); tri(A, C, D); }
      const l = Math.hypot(1, (w1 - w0) * n), nx = s / l, ny = -(w1 - w0) * n / l, E = (y, w, z) => [s * w, y, z * .5, nx, ny, 0], A = E(y0, w0, -1), B = E(y0, w0, 1), C = E(y1, w1, 1), D = E(y1, w1, -1); tri(A, B, C); tri(A, C, D); } }
  return o;
}

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in mat4 M; layout(location=6) in vec4 tint; layout(location=7) in vec4 look; uniform mat4 VP,LP; out vec3 w,N; out vec4 s; out vec3 o; flat out vec3 col; flat out vec4 mt;
void main(){ vec3 q=p; q.xz*=mix(1.,tint.w,p.y); vec4 W=M*vec4(q,1.); w=W.xyz; mat3 m=mat3(M); o=q*vec3(length(m[0]),length(m[1]),length(m[2])); N=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))); s=LP*W; col=tint.rgb; mt=look; gl_Position=VP*W; }`;
const FLATV = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 M,VP; void main(){ gl_Position=VP*(M*vec4(p,1.)); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow; in vec3 w,N; in vec4 s; in vec3 o; out vec4 c;
flat in vec3 col; flat in vec4 mt; uniform vec3 eye,lamp,bg,fog; uniform float span; uniform sampler2DShadow map;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float shade(vec3 n,vec3 l){ if(dot(n,l)<-.22) return 0.; vec3 q=s.xyz/s.w*.5+.5; if(any(greaterThan(abs(q-.5),vec3(.5)))) return 1.; float b=.0016+.005*(1.-max(dot(n,l),0.)),k=0.,a=ign(gl_FragCoord.xy)*6.283; for(int i=0;i<8;i++){ float t=a+float(i)*2.39996,R=sqrt((float(i)+.5)/8.)*3.6/2048.; k+=texture(map,vec3(q.xy+R*vec2(cos(t),sin(t)),q.z-b)); } return k/8.; }
vec3 room(vec3 r,float f){ float up=r.y*.5+.5; vec3 g=mix(bg,vec3(dot(bg,vec3(.3,.6,.1))),.5),a=mix(g*.22,mix(g,vec3(1.),.45),smoothstep(.1,.95,up)); float e=mix(.04,.4,f); a+=2.6*smoothstep(-e,e,r.y-.4)*smoothstep(-e,e,.95-r.y)*smoothstep(-e,e,.42-abs(r.x+.4)); a+=1.5*smoothstep(-e,e,r.x-.74)*smoothstep(-e,e,.6-abs(r.y-.1)); return a; }
float wood(vec3 p){ vec3 q=p*vec3(1.,.16,1.); float n=sin(q.x*71.+sin(q.y*55.+q.z*31.)*1.3)+sin(q.z*83.+sin(q.y*47.+q.x*23.)*1.1); float ring=sin((length(q.xz+vec2(.021,.013))*420.)+n*1.6+p.y*9.); return ring*.5+n*.2; }
void main(){
float rough=mt.y,metal=mt.z,grain=max(mt.w,0.); vec3 glow=col*mt.x,back=pow(bg,vec3(.4545)); float mist=fog.z*smoothstep(fog.x,fog.y,length(eye-w));
vec3 n=normalize(N),v=normalize(eye-w),l=normalize(lamp-w),h=normalize(v+l); if(dot(n,v)<0.) n=-n;
float sh=shade(n,l);
if(mt.w<0.){ float r=length(w.xz)/span,f=smoothstep(4.2,.9,r); c=vec4(back*mix(1.,mix(.62,1.05,sh),f),0.); return; }
if(rough>.99&&metal<=0.){ c=vec4(mix(pow(col,vec3(.4545))*mix(.62,1.04,sh)*(n.y>.5?1.:.8),back,mist),0.); return; }
float gr=grain>0.?wood(o)*grain:0.; vec3 base=col*(1.+gr*.13),k0=col; float ro=clamp(rough+gr*.05,.04,1.);
float nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),nh=max(dot(n,h),0.),a=max(ro*ro,.02),d=nh*nh*(a*a-1.)+1.,D=a*a/(3.14*d*d),k=a*.5,G=1./((nl*(1.-k)+k)*(nv*(1.-k)+k)*4.);
vec3 F0=mix(vec3(.04),base,metal),F=F0+(1.-F0)*pow(1.-max(dot(h,v),0.),5.),Fe=F0+(1.-F0)*pow(1.-nv,5.)*(1.-ro*.75)*step(ro,.985);
vec3 sky=mix(vec3(1.),bg,.35)*.72,gnd=bg*.5+.03,amb=mix(gnd,sky,n.y*.5+.5),dif=base*(1.-metal);
float wrap=max((dot(n,l)+.22)/1.22,0.); vec3 warm=vec3(1.04,1.,.94);
vec3 x=dif*(amb*.42+1.62*warm*wrap*mix(.0,1.,sh))+min(D*G,14.)*F*nl*sh*2.2*warm+Fe*room(reflect(-v,n),ro)*mix(.6,1.,metal)*mix(.7,1.,sh);
float rim=pow(1.-nv,3.)*smoothstep(-.2,.7,dot(n,normalize(vec3(.75,.45,-.55)))); x+=(dif*.9+.12)*rim*1.2;
float hot=dot(glow,vec3(.34)); x+=glow;
x=x*(2.51*x*.6+.03)/(x*(2.43*x*.6+.59)+.14)*1.02; x=pow(clamp(x,0.,1.),vec3(.4545));
x=mix(x,back,mist); c=vec4(x,(1.-mist)*clamp(hot*.6+max(D*G*nl*sh-4.,0.)*.02*metal,0.,1.));
}`;
// Soft dots: one buffer of [x,y,z,size, r,g,b,a]
const DOTV = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec4 k; uniform mat4 VP; uniform float px; out vec4 q; void main(){ gl_Position=VP*vec4(p.xyz,1.); gl_PointSize=clamp(p.w*px/gl_Position.w,1.,220.); q=k; }`;
const DOTF = `#version 300 es
precision mediump float; in vec4 q; out vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.,a=q.a*(smoothstep(1.,.15,d)); c=vec4(q.rgb*a,a); }`;
const HAZEF = `#version 300 es
precision mediump float; uniform vec4 tint; out vec4 c; void main(){ c=vec4(tint.rgb*tint.a,tint.a); }`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
// Contact shading from the depth picture: how much nearby geometry covers each point.
const AOF = `#version 300 es
precision highp float; in vec2 uv; out vec4 c; uniform highp sampler2D dep; uniform vec4 pr; uniform vec2 px,nf;
float z(vec2 u){ float d=texture(dep,u).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
vec3 at(vec2 u){ float d=z(u); return vec3((u*2.-1.-pr.zw)*d/pr.xy,-d); }
void main(){ if(texture(dep,uv).r>.99999){ c=vec4(1.); return; } vec3 P=at(uv),a=at(uv+vec2(px.x,0.))-P,b=P-at(uv-vec2(px.x,0.)),e=at(uv+vec2(0.,px.y))-P,f=P-at(uv-vec2(0.,px.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));
float r=.13,o=0.,t=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; vec2 k=r*pr.xy/-P.z*.5;
for(int i=0;i<8;i++){ float g=t+float(i)*2.39996,m=(float(i)+.5)/8.; vec3 q=at(uv+k*m*vec2(cos(g),sin(g)))-P; float d2=dot(q,q); o+=max(dot(q,n)-.004-.004*-P.z*.4,0.)/(d2+.0006)*max(0.,1.-d2/(r*r)); }
c=vec4(clamp(1.-o*.04,0.,1.)); }`;
const BLURF = `#version 300 es
precision mediump float; in vec2 uv; out vec4 c; uniform sampler2D t; uniform vec2 d; uniform float pre;
void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-4;i<=4;i++){ float k=exp(-float(i*i)/8.); vec4 x=texture(t,uv+d*float(i)); s+=k*(pre>0.?vec4(x.rgb*x.a,1.):x); w+=k; } c=s/w; }`;
const LASTF = `#version 300 es
precision highp float; in vec2 uv; out vec4 c; uniform sampler2D pic,ao,blm; uniform vec4 mid; uniform float useAO;
void main(){ vec3 x=texture(pic,uv).rgb,b=texture(blm,uv).rgb; if(useAO>0.){ float a=texture(ao,uv).r; x*=mix(vec3(1.),mix(vec3(.12,.07,.09),vec3(1.),a),.8); } x=1.-(1.-x)*(1.-min(b*1.5,vec3(.95)));
float r=dot((uv-mid.xy)*mid.zw,(uv-mid.xy)*mid.zw); x*=mix(1.05,.8,smoothstep(.0,2.2,r)); x+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; c=vec4(x,1.); }`;
export class Stage {
  constructor(canvas) {
    this.c = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const prog = this.prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null; } const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.main = prog(VS, FS); this.dark = prog(VS, '#version 300 es\nprecision mediump float; void main(){}'); this.dot = prog(DOTV, DOTF); this.haze = prog(FLATV, HAZEF); this.aop = prog(QUAD, AOF); this.blur = prog(QUAD, BLURF); this.fin = prog(QUAD, LASTF); if (![this.main, this.dark, this.dot, this.haze, this.aop, this.blur, this.fin].every(Boolean)) return;
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.m = {}; this.colors = {}; this.scale = 1; this.slow = 0; this.last = 0; this.inset = { top: 0, right: 0, bottom: 0, left: 0 }; this.empty = gl.createVertexArray();
    this.dots = gl.createVertexArray(); this.dotBuf = gl.createBuffer(); this.inst = gl.createBuffer(); this.room = new Float32Array(24 * 512); gl.bindVertexArray(this.dots); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
    this.mesh('ball', ball()); this.mesh('box', box()); this.mesh('cyl', lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 28)); this.mesh('ring', torus(.06)); this.mesh('ball_s', ball(10, 7)); this.mesh('cyl_s', lathe([[0, 0], [1, 0], [1, 1], [0, 1]], 10)); this.mesh('ring_s', torus(.06, 24, 6)); this.mesh('ring_x', torus(.06, 10, 3)); this.mesh('ball_x', ball(7, 4)); this.mesh('cyl_x', lathe([[1, 0], [1, 1], [0, 1]], 6)); this.mesh('floor', [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]].flatMap(([x, z]) => [x * 12, 0, z * 12, 0, 1, 0]));
    this.ok = true;
  }
  mesh(name, data) { const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); } for (let i = 2; i < 8; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } this.m[name] = { vao, n: data.length / 6 }; }
  rgb(h) { return this.colors[h] || (this.colors[h] = lin(h)); }
  begin(fine = .022) { this.groups = {}; this.stills = []; this.count = 0; this.fine = fine; this.specks = []; this.hazes = []; }
  // Light effects, drawn after the solids: a soft dot, and a flat ring.
  speck(p, size, colour, a) { const c = this.rgb(colour); this.specks.push(p[0], p[1], p[2], size, c[0] ** .4545, c[1] ** .4545, c[2] ** .4545, a); }
  halo(p, r, colour, a, n = [0, 1, 0], flat = .5) { this.hazes.push({ M: frame(p, n, [1, 0, 0], [r, r * flat, r]), c: this.rgb(colour), a }); }
  // Pictures the scene is drawn into before the final pass.
  targets(W, H) {
    const gl = this.gl; if (this.W === W && this.H === H) return; this.W = W; this.H = H; for (const x of this.old || []) x();
    this.old = []; const tex = (w, h, f, filter) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); this.old.push(() => gl.deleteTexture(t)); return t; };
    const fb = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); this.old.push(() => gl.deleteFramebuffer(f)); return f; }, buf = (f, a) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); this.old.push(() => gl.deleteRenderbuffer(b)); };
    const pic = (w, h) => { const t = tex(w, h, gl.RGBA8, gl.LINEAR), f = fb(); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
    this.ms = fb(); buf(gl.RGBA8, gl.COLOR_ATTACHMENT0); buf(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
    this.pic = pic(W, H); this.depth = tex(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0);
    const h2 = [Math.ceil(W / 2), Math.ceil(H / 2)], h4 = [Math.ceil(W / 5), Math.ceil(H / 5)]; this.ao = [pic(...h2), pic(...h2)]; this.bl = [pic(...h4), pic(...h4)];
  }
  // mat = { c: '#colour', r: roughness, m: metalness, g: glow 0..1 }
  put(mesh, M, mat, taper = 1) { (this.groups[mesh] || (this.groups[mesh] = [])).push(M, mat, taper); this.count++; }
  // Parts that never move are worked out once and replayed; they cast no shadow of their own.
  still(key, fn) { const all = this.kept || (this.kept = {}); if (!all[key]) { const g = this.groups, n = this.count; this.groups = {}; fn(); const o = all[key] = { n: this.count - n, g: {} }; for (const k in this.groups) { const a = o.g[k] = new Float32Array(this.groups[k].length * 8); this.pack(this.groups[k], a, 0); } this.groups = g; this.count = n; } this.stills.push(all[key]); this.count += all[key].n; }
  // Parts that change slowly: rebuilt only when asked to, replayed in between. Unlike still parts they cast shadows.
  live(key, fresh, fn) {
    const all = this.lively || (this.lively = {}); let o = all[key]; if (!o || fresh) { const g = this.groups, n = this.count; this.groups = {}; fn(); const old = o ? o.g : {}; o = all[key] = { n: this.count - n, g: {}, cast: true }; for (const k in this.groups) { const l = this.groups[k].length * 8, a = o.g[k] = old[k] && old[k].length === l ? old[k] : new Float32Array(l); this.pack(this.groups[k], a, 0); } this.groups = g; this.count = n; }
    this.stills.push(o); this.count += o.n;
  }
  pack(q, D, z) { for (let i = 0; i < q.length; i += 3, z += 24) { const m = q[i + 1], c = this.rgb(m.c); D.set(q[i], z); D[z + 16] = c[0]; D[z + 17] = c[1]; D[z + 18] = c[2]; D[z + 19] = q[i + 2]; D[z + 20] = m.g ?? 0; D[z + 21] = m.r ?? .55; D[z + 22] = m.m ?? 0; D[z + 23] = m.w ?? 0; } return z; }
  // Small parts use simpler shapes; nobody can count the corners on a screw.
  cyl(a, b, r, mat, r2 = r) { const d = V.sub(b, a), l = V.len(d); if (l > 1e-4) this.put(r < this.fine * .5 ? 'cyl_x' : r < this.fine ? 'cyl_s' : 'cyl', frame(a, d, [1, 0, 0], [r, l, r]), mat, r2 / r); }
  ball(p, r, mat, d = [0, 1, 0], side) { const q = Array.isArray(r) ? r : [r, r, r]; this.put(Math.max(q[0], q[1], q[2]) < this.fine * .4 ? 'ball_x' : Math.max(q[0], q[1], q[2]) < this.fine ? 'ball_s' : 'ball', frame(p, d, side, q), mat); }
  box(p, s, mat, d = [0, 1, 0], side) { this.put('box', frame(p, d, side, s), mat); }
  ring(p, r, mat, d = [0, 1, 0]) { this.put(r < this.fine ? 'ring_x' : r < this.fine * 3 ? 'ring_s' : 'ring', frame(p, d, [1, 0, 0], [r, r, r]), mat); }
  pill(a, b, r, mat, r2 = r) { this.cyl(a, b, r, mat, r2); this.ball(a, r, mat); this.ball(b, r2, mat); }
  end(cam, bg, now) {
    const gl = this.gl, dt = now - this.last; this.last = now;
    // Lower the resolution only when the average stays under about 50 pictures a second, not for a single stutter.
    if (dt < 400) this.avg = (this.avg ?? 16) + (Math.min(dt, 50) - (this.avg ?? 16)) * .03; this.slow = this.avg > 20 ? this.slow + 1 : 0; if (this.slow > 100 && !this.keep && this.scale > .62) { this.scale *= .85; this.slow = 0; this.avg = 16; }
    const q = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(1.15e6 / Math.max(1, this.c.clientWidth * this.c.clientHeight))) * this.scale, W = Math.max(1, Math.round(this.c.clientWidth * q)), H = Math.max(1, Math.round(this.c.clientHeight * q)); if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    const cw = Math.max(1, this.c.clientWidth), ch = Math.max(1, this.c.clientHeight), I = this.inset || {}, L = I.left || 0, T = I.top || 0, fw = Math.max(cw * .25, cw - L - (I.right || 0)), fh = Math.max(ch * .25, ch - T - (I.bottom || 0));
    // Aim the camera at the free area between the controls, and step back when it is narrow.
    const asp = fw / fh, fov = 2 * Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.max(1, (cam.asp || 1.15) / asp)), lamp = cam.lamp || [-1.6, 4, 2.4], span = cam.span || 1, P = persp(fov, asp, .1, 25), kx = fw / cw, ky = fh / ch, ox = (2 * L + fw) / cw - 1, oy = 1 - (2 * T + fh) / ch;
    P[0] *= kx; P[5] *= ky; P[8] = -ox; P[9] = -oy; this.vp = mul(P, look(cam.eye, cam.at)); const lp = mul(ortho(1.75 * span, .5, 9 * Math.max(1, span)), look(lamp, cam.lit || [0, .7, 0])); this.targets(W, H);
    // Everything of one shape goes to the graphics card in one call.
    const sky = cam.sky; if (!sky) this.groups.floor = [frame([0, 0, 0], [0, 1, 0]), { c: bg, w: -1 }, 1]; const total = this.count + 1; if (this.room.length < total * 24) this.room = new Float32Array(total * 36);
    let z = 0; const D = this.room, first = {}, num = {}, cast = {}; for (const q of this.stills) for (const k in q.g) if (!this.groups[k]) this.groups[k] = [];
    for (const k in this.groups) { first[k] = z / 24; z = this.pack(this.groups[k], D, z); for (const q of this.stills) if (q.cast && q.g[k]) { D.set(q.g[k], z); z += q.g[k].length; } cast[k] = z / 24 - first[k]; for (const q of this.stills) if (!q.cast && q.g[k]) { D.set(q.g[k], z); z += q.g[k].length; } num[k] = z / 24 - first[k]; } const o = z / 24;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); gl.bufferData(gl.ARRAY_BUFFER, D.subarray(0, o * 24), gl.STREAM_DRAW);
    const names = Object.keys(this.groups).filter(k => k !== 'wire' && k !== 'floor'); this.frames = (this.frames || 0) + 1;
    const link = k => { gl.bindVertexArray(this.m[k].vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.inst); for (let i = 0; i < 6; i++) gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, 96, first[k] * 96 + i * 16); };
    for (const k in this.groups) link(k);
    const run = (P, all) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.LP, false, lp); gl.uniformMatrix4fv(P.u.VP, false, all ? this.vp : lp); for (const k of all ? Object.keys(this.groups) : names) { gl.bindVertexArray(this.m[k].vao); const n = all ? num[k] : cast[k]; if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, this.m[k].n, n); } };
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); if (!cam.lazy || this.frames % 2) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT); run(this.dark, false); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.viewport(0, 0, W, H); const b = this.rgb(bg), e = b.map(x => x ** .4545); gl.clearColor(e[0], e[1], e[2], 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (sky) { gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty); gl.useProgram(sky.p.p); const u = sky.p.u, m = W / cw; gl.uniform2f(u.mid, (L + fw / 2) * m, (ch - T - fh / 2) * m); gl.uniform1f(u.unit, Math.min(fh, fw * 1.1) * m); for (const k in sky.v) { const v = sky.v[k]; if (u[k] === undefined) continue; if (Array.isArray(v)) gl['uniform' + v.length + 'f'](u[k], ...v); else gl.uniform1f(u[k], v); } gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); }
    const u = this.main.u; gl.useProgram(this.main.p); gl.uniform3fv(u.eye, cam.eye); gl.uniform3fv(u.lamp, lamp); gl.uniform3fv(u.bg, b); gl.uniform1f(u.span, span); gl.uniform3fv(u.fog, cam.fog || [1, 2, 0]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.map, 0); run(this.main, true);
    // light effects
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (this.hazes.length) { const z = this.haze; gl.useProgram(z.p); gl.uniformMatrix4fv(z.u.VP, false, this.vp); gl.bindVertexArray(this.m.ring.vao); for (const h of this.hazes) { gl.uniformMatrix4fv(z.u.M, false, h.M); gl.uniform4f(z.u.tint, h.c[0] ** .4545, h.c[1] ** .4545, h.c[2] ** .4545, h.a); gl.drawArrays(gl.TRIANGLES, 0, this.m.ring.n); } }
    if (this.specks.length) { const z = this.dot; gl.useProgram(z.p); gl.uniformMatrix4fv(z.u.VP, false, this.vp); gl.uniform1f(z.u.px, P[5] * H); gl.bindVertexArray(this.dots); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.specks), gl.STREAM_DRAW); gl.drawArrays(gl.POINTS, 0, this.specks.length / 8); }
    gl.disable(gl.BLEND); gl.depthMask(true);
    // resolve, contact shading, glow, final picture
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.pic.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.empty);
    const pass = (P, to, tex, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); gl.useProgram(P.p); tex.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], i); }); set(P.u); gl.drawArrays(gl.TRIANGLES, 0, 3); }, B = (from, to, x, y, pre = 0) => pass(this.blur, to, [['t', from.t]], u => { gl.uniform2f(u.d, x / to.w, y / to.h); gl.uniform1f(u.pre, pre); });
    const useAO = this.scale > .7; if (useAO) { pass(this.aop, this.ao[0], [['dep', this.depth]], u => { gl.uniform4f(u.pr, P[0], P[5], -P[8], -P[9]); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform2f(u.nf, .1, 25); }); B(this.ao[0], this.ao[1], 1, 0); B(this.ao[1], this.ao[0], 0, 1); }
    B(this.pic, this.bl[0], 1.3, 0, 1); B(this.bl[0], this.bl[1], 0, 1.3); B(this.bl[1], this.bl[0], 2.6, 0); B(this.bl[0], this.bl[1], 0, 2.6);
    pass(this.fin, null, [['pic', this.pic.t], ['ao', this.ao[0].t], ['blm', this.bl[1].t]], u => { gl.uniform1f(u.useAO, useAO ? 1 : 0); gl.uniform4f(u.mid, ox * .5 + .5, oy * .5 + .5, 2 * cw / Math.min(cw, ch * 1.6), 2 * ch / Math.min(ch, cw)); });
    for (let i = 3; i--;) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
  }
  paint(f) { return this.prog(QUAD, f); }      // a full-picture painted backdrop
  screen(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w <= 0) return null; const q = at(m, p); return [(q[0] / w * .5 + .5) * this.c.clientWidth, (.5 - q[1] / w * .5) * this.c.clientHeight]; }
}
