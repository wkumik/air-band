// Painted backdrops: whole-picture shaders behind the 3D figures.

// The painted city: rows of towers, abstract signs, rain, and all of it upside down in the wet roof.
export const CITY = `#version 300 es
precision highp float; out vec4 c; uniform vec2 mid; uniform float unit,ledge,time,pan,tip,bend,level,boom,blast,shot,siren,flash,bolt,scan,spark,fly,dir;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
// one made-up sign: a few strokes on a small grid, not letters of any language
float mark(vec2 q,float s){ vec2 g=q*vec2(4.,4.),i=floor(g),f=fract(g)-.5; float on=step(.42,h1(s*7.7+i.x*3.1+i.y*11.3)),l=0.; if(i.x>=0.&&i.x<4.&&i.y>=0.&&i.y<4.) l=on*smoothstep(.5,.36,max(abs(f.x)*(h1(s+i.y)>.5?.6:1.),abs(f.y)*1.2)); return l; }
vec4 city(vec2 p,float px){
vec3 low=mix(vec3(.55,.17,.1),vec3(.04,.38,.45),bend),fogc=mix(vec3(.035,.05,.085),low,.16+.5*level); float up=clamp(p.y,0.,1.6);
vec3 x=vec3(0.); float b=0.; bool hit=false;
for(int L=4;L>=0&&!hit;L--){ float l=float(L),sc=mix(9.,2.05,l/4.),px0=p.x+pan*(.25+l*.3)+l*7.31; float id=floor(px0*sc),f=fract(px0*sc),s=id*1.37+l*31.7; float w=.36+.13*h1(s+3.),ht=mix(.5,.66,l/4.)*(.32+1.5*h1(s)*h1(s+9.))+.08; if(L==4) ht=h1(s+77.)<.45?ht*.3:ht*1.25+.12;
  float cx=abs(f-.5),stp=ht*(cx>w*.62?.8:1.); float in_=smoothstep(0.,px*sc,w-cx)*step(p.y,stp); float ant=step(.55,h1(s+5.))*step(cx,.012*sc*.35)*step(p.y,ht+.1)*step(ht,p.y); float far=1.-l/4.; vec3 wall=mix(vec3(.008,.01,.02),fogc,.08+.5*far);
  if(in_>0.||ant>0.){ vec3 t=wall*(1.+.5*smoothstep(w,w-.06,cx)*smoothstep(.0,.5,f)); float ns=mix(95.,42.,l/4.); vec2 g=vec2(px0*ns,p.y*ns*.8),gi=floor(g),gf=fract(g); float on=step(.6+.18*h1(s+2.),h2(gi+l*17.)),wd=ns*px; float win=mix(smoothstep(.12,.12+wd,gf.x)*smoothstep(.88,.88-wd,gf.x)*smoothstep(.25,.25+wd,gf.y)*smoothstep(.8,.8-wd,gf.y),.42,smoothstep(.3,.9,wd)); vec3 wc=mix(vec3(1.,.72,.38),vec3(.5,.85,1.),step(.68,h2(gi*1.7+3.))); float lum=on*win*(.4+.6*h2(gi+5.))*(.5+.75*l/4.)*(1.+1.4*boom*step(.5,h2(gi+9.))); t+=wc*lum*mix(1.,.45,far*.6);
    // signs on the nearer towers
    if(L>1){ float n=h1(s+21.); if(n>.38){ vec2 q=vec2((f-.5)/sc,p.y); float x0=(h1(s+4.)-.5)*.3/sc,sw=.055+.03*h1(s+6.),nr=3.+floor(h1(s+8.)*3.),y1=ht*(.55+.35*h1(s+11.)); vec2 r=vec2((q.x-x0)/sw+.5,(y1-q.y)/sw); if(r.x>-.15&&r.x<1.15&&r.y>-.15&&r.y<nr+.15){ vec3 nc=n>.8?vec3(1.,.18,.5):n>.6?vec3(.12,.9,1.):n>.48?vec3(1.,.5,.12):vec3(.55,.35,1.); float fk=h1(s+40.)>.8?step(.25,vn(vec2(time*9.,s)))*spark:1.; float m=mark(vec2(r.x,fract(r.y)*1.12),s+floor(r.y)); float fr=smoothstep(.07,0.,abs(max(abs(r.x-.5)-.58,abs(r.y-nr*.5)-nr*.5-.08))); t=mix(t,vec3(.012,.012,.03),.75); t+=nc*(m+fr*.6)*fk*1.05*(.55+.45*l/4.)*(1.+.5*level); b+=(m+fr*.5)*fk*.42*in_*(.4+.15*l); } }
      // a big screen of drifting colour
      if(L>1&&h1(s+61.)>.84){ vec2 q=vec2((f-.5)/w,(p.y-ht*.62)/(ht*.2)); if(max(abs(q.x)*1.2,abs(q.y))<1.){ q+=s; float v=sin(q.x*3.+time*.7+sin(q.y*2.5+time)*1.5)+sin(length(q-s-vec2(sin(time*.4)*.6,h1(s)-.5))*7.-time*2.); vec3 k=mix(h1(s+3.)>.5?vec3(.9,.15,.45):vec3(1.,.45,.08),h1(s+5.)>.5?vec3(.05,.5,.8):vec3(.3,.1,.6),.5+.5*sin(v*1.4+bend*3.)); float ln=.75+.25*sin(p.y*700.); t=k*(.4+.35*v*.5+.2)*ln*(1.+.6*level); b+=.16*in_; } } }
    t=mix(t,fogc*1.15,smoothstep(.3,-.02,p.y)*(.25+.45*far)); if(ant>0.){ t=wall*.6; float bk=step(ht+.088,p.y)*step(.5,fract(time*.6+h1(s))); t+=vec3(1.,.1,.08)*bk*2.; b+=bk*.8*ant; }
    x=t; hit=true; } }
if(!hit){
x=mix(fogc*1.25,vec3(.018,.022,.055),smoothstep(0.,.95,up)); float cl=vn(vec2(p.x*1.4+pan+time*.02,p.y*4.))*.6+vn(vec2(p.x*3.+time*.03,p.y*9.))*.4; x+=fogc*cl*.35*smoothstep(1.4,.3,up)+(vec3(.4,.45,.62)*cl+.05)*flash*.9;
if(bolt>.45){ float y=1.35-p.y,X=.42*sin(shot*20.); X+=(vn(vec2(y*7.,shot*50.))-.5)*.36+(vn(vec2(y*23.,shot*9.))-.5)*.1; float d=abs(p.x-X); float k=smoothstep(0.,.1,y)*exp(-d*170.)*step(.25,p.y); x+=vec3(.8,.88,1.)*k*2.*bolt; b+=k*bolt; }
// searchlights sweep across the clouds
for(int i=0;i<2;i++){ float q=float(i),a=1.57+(q-.5)*.7+sin(time*(.35+q*.13)+q*2.)*.4+(scan>0.?sin((1.-scan)*9.+q*1.5)*.5*scan:0.); vec2 o=vec2(q*1.5-.75-pan*.5,.12),d=vec2(cos(a),sin(a)),r=p-o; float al=dot(r,d),ac=abs(dot(r,vec2(-d.y,d.x))); x+=mix(vec3(.4,.5,.62),vec3(.2,1.,.9),scan)*smoothstep(.03+al*.09,0.,ac)*step(0.,al)*exp(-al*1.3)*(.09+.75*scan); }
}
x+=fogc*.5*exp(-p.y*9.)*(.7+.6*vn(vec2(p.x*3.-time*.08,p.y*6.)));
// a far explosion: a dome of light behind the towers
if(boom>0.){ float r=length((p-vec2(-.35,.1))*vec2(1.,1.25)),q=1.-boom,R=.1+q*1.7; float ring=exp(-abs(r-R)*22.)*boom; x+=vec3(1.,.55,.2)*(boom*boom*1.4*exp(-r*2.6)+ring*.6); b+=boom*boom*.5*exp(-r*3.); }
// police lights from the street
if(siren>0.){ float f=sin(time*13.); x+=(f>0.?vec3(1.,.06,.1):vec3(.08,.2,1.))*siren*(.55*exp(-length(p-vec2(f>0.?.75:-.75,.0))*2.3)); }
// the swell of the big chord
x+=low*level*.55*exp(-abs(p.y-.16)*3.)*(.8+.2*sin(time*2.+p.x*3.));
// a flying car crosses, close by
if(fly>=0.){ float e=smoothstep(0.,1.,fly)*.5+fly*.5; vec2 o=vec2(mix(-2.1,2.1,e)*-dir,.62+.16*sin(fly*3.1)-.1*fly),q=(p-o)/(.8+.5*sin(fly*3.14)); q.x*=-dir; q=mat2(.995,.1,-.1,.995)*q; float body=min(length(q*vec2(.42,1.7))-.074,length((q-vec2(.01,.035))*vec2(.75,1.5))-.062),aa=px*1.5; float m=smoothstep(aa,-aa,body); float glass=smoothstep(aa,-aa,length((q-vec2(.035,.045))*vec2(.95,1.9))-.05); vec3 k=vec3(.05,.06,.09)+vec3(.35,.4,.5)*smoothstep(.0,.07,q.y); k=mix(k,vec3(.95,.75,.45)*.75,glass*.8); x=mix(x,k,m); float hl=exp(-length(q-vec2(.17,-.005))*40.),tl=exp(-length(q-vec2(-.17,.01))*46.),un=exp(-abs(q.y+.055)*60.)*smoothstep(.16,.05,abs(q.x)),be=smoothstep(.0,.1,q.x-.17)*smoothstep(.02+(q.x-.17)*.24,0.,abs(q.y+.005+(q.x-.17)*.1))*exp(-(q.x-.17)*2.6); x+=vec3(1.,.93,.8)*(hl*2.+be*.55)+vec3(1.,.08,.1)*tl*2.+vec3(.2,.8,1.)*un*1.1; float bk=step(.5,fract(time*5.)); x+=vec3(.3,.5,1.)*exp(-length(q-vec2(0.,.1))*55.)*bk*2.; b+=hl+tl*.8+un*.5+be*.12; }
// bolts of light
if(blast>=0.) for(int i=0;i<2;i++){ float q=float(i),e=blast*1.25-q*.16; if(e<0.||e>1.) continue; vec2 a=vec2(1.5,.3+shot*.5),z=vec2(-1.7,.85-shot*.3+q*.05),d=normalize(z-a),h=mix(a,z,e); float k=seg(p,h,h-d*.2); x+=vec3(1.,.25,.12)*exp(-k*45.)*1.6+vec3(1.,.9,.75)*exp(-k*190.)*1.5; b+=exp(-k*60.); }
return vec4(x,clamp(b,0.,1.)); }
float rain(vec2 p,float s,float v){ p.x+=p.y*.09; vec2 g=vec2(p.x*s,p.y*s*.055+time*v); float k=h1(floor(g.x)*1.31); g.y+=k*17.; float n=h2(vec2(floor(g.x),floor(g.y))); vec2 f=fract(g); return step(.74,n)*smoothstep(.12,0.,abs(f.x-.5))*smoothstep(0.,.5,f.y)*smoothstep(.62,.5,f.y); }
void main(){
vec2 p=(gl_FragCoord.xy-mid)*2./unit; p.y-=tip; float px=2./unit,roof=ledge,HZ=roof+.1; vec4 k;
if(p.y>roof) k=city(vec2(p.x,p.y-HZ),px);
else { // the wet roof mirrors the city; puddles are sharp, the rest is a smear
  float dp=1./(roof+.1-p.y+.35); vec2 g=vec2(p.x*dp*2.,dp*5.); float pud=smoothstep(.42,.62,vn(g*1.4)*.7+vn(g*4.)*.3); vec2 r=vec2(p.x,roof-p.y); float rp=0.; for(int i=0;i<2;i++){ vec2 c0=g*(3.+float(i)*2.),ci=floor(c0),cf=fract(c0)-.5; float t=fract(time*1.3+h2(ci)); float d=length(cf*vec2(1.,1.))-t*.45; rp+=sin(d*50.)*exp(-abs(d)*22.)*(1.-t); }
  float deep=roof-p.y; r.x+=(vn(vec2(p.x*26.,p.y*7.+time*.15))-.5)*mix(.022,.005,pud)*(.4+deep*2.)+rp*.01; r.y+=(h1(gl_FragCoord.x*.37+floor(gl_FragCoord.y*.5)*1.7)-.5)*mix(.09,.0,pud); vec4 q=city(r,px*mix(4.,1.4,pud)); k=vec4(q.rgb*mix(.34,.7,pud)+vec3(.006,.008,.014)+rp*.05*vec3(.5,.7,.9),q.a*.35*pud); float jt=smoothstep(.02,.0,abs(fract(g.x*.5)-.5)*.5); k.rgb*=1.-.25*jt*(1.-pud); }
float ra=rain(p,34.,2.6)*.5+rain(p+3.,20.,2.1)*.8+rain(p+9.,11.,1.7); k.rgb+=ra*(vec3(.16,.19,.25)+k.rgb*.5+flash*.4)*.75;
vec3 x=k.rgb; x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14); c=vec4(pow(clamp(x*.95,0.,1.),vec3(1./1.9)),clamp(k.a,0.,1.)); }`;

// The painted desert: a low sun, two moons, dunes with a lit and a shaded side, and whatever moves out there.
export const DESERT = `#version 300 es
precision highp float; out vec4 c; uniform vec2 mid; uniform float unit,time,pan,tip,bend,level,drum,thop,dir,worm,horn,chant,wind;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
float crest(float x,float l){ float f=mix(2.6,.75,l/4.),s=l*17.3,y=vn(vec2(x*f+s,s))*.75+vn(vec2(x*f*2.3+s,s+4.))*.25; return .02-l*.115+mix(.07,.2,l/4.)*(y-.35); }
void main(){
vec2 p=(gl_FragCoord.xy-mid)*2./unit; p.y-=tip; float px=2./unit,up=clamp(p.y,0.,1.4),glow=0.,q=clamp(level*(.35+.65*bend),0.,1.);
vec3 hazec=mix(vec3(.97,.70,.42),vec3(.98,.46,.20),q),x=mix(hazec,mix(vec3(.55,.45,.42),vec3(.36,.14,.13),q),smoothstep(0.,1.15,up));
vec2 sp=vec2(.62-pan*.25,.30); float sd=length(p-sp),sr=.23+.02*horn; x+=vec3(1.,.72,.38)*(exp(-sd*2.6)*(.34+.5*horn)+exp(-sd*7.)*.3); float disc=smoothstep(sr+px*2.,sr-px*2.,sd); x=mix(x,vec3(1.,.93,.74),disc); glow+=disc*(.25+.5*horn);
for(int i=0;i<2;i++){ vec2 mp=i==0?vec2(-.86-pan*.2,.80):vec2(-.60-pan*.2,.93); float r=i==0?.085:.04,d=length(p-mp),m=smoothstep(r+px,r-px,d),li=smoothstep(-.6,1.,dot((p-mp)/r,normalize(sp-mp))); x=mix(x,x*.75+vec3(.62,.52,.44)*(.35+.65*li)*(.85+.25*vn((p-mp)*60.)),m*.75); }
x+=hazec*(vn(vec2(p.x*1.6-time*.03+pan,p.y*11.))-.5)*.13*smoothstep(.9,.05,up);
// ornithopter: a long body and wings that beat too fast to see
if(thop>=0.){ float e=thop; vec2 o=vec2(mix(-2.1,2.1,e)*-dir,.52+.12*sin(e*3.1)),v=(p-o)/(.75+.7*sin(e*3.14)); v.x*=-dir; vec3 k=vec3(.13,.08,.07); float b=min(length(v*vec2(.36,1.5))-.033,seg(v,vec2(-.02,.0),vec2(-.24,.02))-.006); b=min(b,seg(v,vec2(-.20,.0),vec2(-.25,.045))-.004);
  float blur=0.; for(int i=0;i<3;i++){ float a0=(float(i)-1.)*.16; vec2 r=vec2(.045+.0*a0,.02),w=v-r+vec2(float(i)*.045,0.); float a=atan(w.y,abs(w.x)+.0001),l=length(w); blur+=smoothstep(.62,.0,abs(a-.05))*smoothstep(.27,.2,l)*smoothstep(.01,.05,l)*.22; float ph=sin(time*83.+float(i)*2.)*.55; blur+=smoothstep(.006,.001,abs(w.y-w.x*tan(ph)*sign(w.x)))*smoothstep(.27,.24,l)*.5; } x=mix(x,k,clamp(blur,0.,.75)); x=mix(x,k,smoothstep(px*1.5,-px*1.5,b)); }
bool hit=false; float near=-1.;
for(int L=4;L>=0&&!hit;L--){ float l=float(L),X=p.x+pan*(.12+.2*l),y=crest(X,l); if(L==3&&chant>0.){ for(int i=0;i<9;i++){ float fx=-1.15+float(i)*.115+.02*h2(vec2(float(i),3.)); float gy=crest(fx+pan*.72,3.)-.012,hh=(.105+.02*h2(vec2(float(i),7.)))*smoothstep(0.,.25,chant); vec2 v=p-vec2(fx,gy); v.y-=.008*sin(time*13.)*chant; float w=mix(.026,.010,clamp(v.y/hh,0.,1.)); float m=smoothstep(px,-px,abs(v.x)-w)*step(0.,v.y+.02)*smoothstep(px,-px,v.y-hh); m=max(m,smoothstep(px,-px,length(v-vec2(0.,hh+.004))-.0125)); if(p.y>y) { x=mix(x,vec3(.16,.09,.07),m*smoothstep(0.,.2,chant)); if(m>.5) hit=true; } } if(hit) break; }
  // the worm breaches behind the third dune
  if(L==1&&worm>=0.){ float up1=sin(clamp(worm,0.,1.)*3.1416); vec2 o=vec2(-.52-pan*.4,-.62+.62*up1); vec2 v=p-o; float r=v.y<0.?abs(v.x):length(v),a=v.y<0.?(v.x<0.?3.1416-v.y*2.8:-.01+v.y):atan(v.y,v.x),hd=mix(3.4,.25,clamp(worm*1.5,0.,1.)),d=abs(r-.36)-.105; vec2 hc=.36*vec2(cos(hd),sin(hd)); float headd=length(v-hc)-.105; bool on=(d<0.&&a>hd)||headd<0.; if(on){ float t=(r-.36)/.105,rg=.5+.5*sin(a*46.),li=clamp(.55+.55*t*sin(min(a,3.1416))+.35*cos(min(a,3.1416)),0.,1.); vec3 k=mix(vec3(.20,.11,.08),vec3(.74,.46,.27),li)*(.72+.28*rg); if(headd<0.){ vec2 m=(v-hc)/.105; float mr=length(m),ma=atan(m.y,m.x); float tooth=smoothstep(.35,.5,mr)*(.5+.5*sin(ma*34.)); if(mr<.78) k=mix(vec3(.05,.02,.02),vec3(.86,.74,.58),tooth*.75*smoothstep(.78,.7,mr)); } x=mix(k,hazec,.22); hit=true; break; }
    float dust=exp(-abs(p.x-o.x)*2.4)*smoothstep(.42,.0,p.y+.05)*up1; x=mix(x,vec3(.93,.66,.40),clamp(dust*(.35+.9*vn(vec2(p.x*7.,p.y*7.-time*2.))),0.,.9)); }
  if(p.y<y){ float dy=y-p.y,s=crest(X+.012,l)-crest(X-.012,l),bendy=crest(X+dy*1.3+.02,l)-crest(X+dy*1.3-.02,l),lit=smoothstep(.0035,-.0035,mix(s,bendy,.75)); float far=1.-l/4.; vec3 light=mix(vec3(.93,.60,.31),vec3(.98,.56,.27),q),dark=mix(vec3(.47,.25,.16),vec3(.36,.13,.10),q);
    float rip=sin((p.y*mix(420.,120.,l/4.)+vn(vec2(X*9.,p.y*22.))*5.))*.5+.5; vec3 k=mix(dark,light,lit)*(1.-.07*rip*l/4.)*(.94+.1*vn(vec2(X*40.,p.y*90.))); k+=vec3(1.,.8,.5)*exp(-dy*70.)*.16*(1.-lit*.4); k=mix(k,hazec,clamp(far*.72*exp(-dy*2.)+.06,0.,1.)); x=k; near=l; hit=true; } }
// sand smoking off the crests, more of it when the wind or a drum gets up
float st=vn(vec2(p.x*2.2-time*1.1*(1.+wind),p.y*26.))*vn(vec2(p.x*7.-time*2.3,p.y*60.+3.)); x=mix(x,vec3(1.,.80,.55),clamp(st*smoothstep(.3,-.15,abs(p.y+.12)-.25)*(.28+.6*wind),0.,.6));
if(drum>0.){ float r=length((p-vec2(-.1,-.55))*vec2(.55,1.5)),e=1.-drum; x+=vec3(1.,.72,.4)*exp(-abs(r-e*1.5)*11.)*drum*.34*step(p.y,.12); x*=1.+.07*drum*sin(time*70.); }
x=mix(x,x*vec3(1.05,.96,.86),.5); c=vec4(clamp(x,0.,1.),clamp(glow,0.,1.)); }`;
