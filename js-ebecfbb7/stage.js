// 汉风国学 · 星尘舞台 — a small, dependency-free WebGL2 renderer.
// Night sky, real stars, real Moon, sea, figures made of dust, bloom and film grade.
// Everything is driven by one plain state object, so the website and the 4K film share the same code.

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265359
#define TAU 6.28318530718
float sat(float x){ return clamp(x,0.,1.); }
float pw(float x,float y){ return pow(max(x,1e-6),y); }
vec3 safe(vec3 c){ return clamp(c,vec3(0.),vec3(200.)); }
uint uh(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
vec4 h4(uint n){ uint a=uh(n+1u),b=uh(a^0x9e3779b9u),c=uh(b^0x85ebca6bu),d=uh(c^0xc2b2ae35u); return vec4(a>>8,b>>8,c>>8,d>>8)/16777216.; }
`;
const VS_TRI = HEAD + `out vec2 uv; void main(){ vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2)); uv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

// Tileable value noise: r,g = two different fbm fields, b = a sharper one, a = white noise
const FS_NOISE = HEAD + `in vec2 uv; out vec4 o;
float hs(ivec2 p,int m,uint s){ p=((p%m)+m)%m; return float(uh(uint(p.x)*7919u+uint(p.y)*104729u+s*1299709u)>>8)/16777216.; }
float vn(vec2 p,int m,uint s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(hs(i,m,s),hs(i+ivec2(1,0),m,s),f.x),mix(hs(i+ivec2(0,1),m,s),hs(i+ivec2(1,1),m,s),f.x),f.y); }
float fb(int m,uint s,int oct){ float a=.5,v=0.,n=0.; for(int k=0;k<oct;k++){ v+=a*vn(uv*float(m),m,s+uint(k)*17u); n+=a; a*=.52; m*=2; } return v/n; }
void main(){ o=vec4(fb(5,1u,7),fb(7,101u,7),fb(19,211u,5),hs(ivec2(gl_FragCoord.xy),4096,9u)); }`;

const SKYLIB = `
const float SKA=1.95;                                   // the sky map covers this many radians either side of north (-z)
vec2 skyUV(vec3 d){ return vec2(clamp(atan(d.x,-d.z)/(2.*SKA)+.5,0.002,.998), sqrt(sat(d.y))); }
`;
// Vancouver's North Shore: four distance bands of a real horizon profile, painted like ink wash
const RIDGELIB = `
uniform sampler2D uRidgeT; uniform vec4 uRidge;         // x: amount, y: vertical exaggeration, z: azimuth offset, w: darkness
vec4 ridges(vec3 d,vec3 mist,float px){
  float az=atan(d.x,-d.z)+uRidge.z; float u=az/2.164+.5; if(uRidge.x<=0.||u<0.||u>1.||d.z>0.) return vec4(0.);
  float el=degrees(asin(clamp(d.y,-1.,1.))); vec4 h=texture(uRidgeT,vec2(u,.5))*8.*uRidge.y; vec3 c=mist; float a=0.; float aa=degrees(px)*1.2;
  for(int k=3;k>=0;k--){
    float top=h[k]; float fk=float(k);
    float rough=(texture(uNoise,vec2(u*9.+fk*.31,.2+fk*.2)).b-.5)*.10*uRidge.y; top+=rough*smoothstep(0.,1.5,top);
    float in_=smoothstep(-aa,aa,top-el); if(in_<=0.) continue;
    float dep=sat((top-el)/(1.4+1.1*(3.-fk)));
    float wash=texture(uNoise,vec2(u*3.+fk*.17,el*.07/uRidge.y+fk*.3)).r; float cun=texture(uNoise,vec2(u*24.+el*.10,el*.11+fk*.21)).g;
    float ink=(.20+.17*(3.-fk))*(1.-.62*dep)*(.72+.56*wash)*(1.+.40*(smoothstep(.45,.72,cun)-.3)*(1.-dep));
    float fog=smoothstep(2.9*uRidge.y*.45,0.,el)*(.85-.12*(3.-fk)); ink*=1.-fog*.86;
    vec3 ic=mix(vec3(.105,.150,.170),vec3(.03,.052,.068),(3.-fk)/3.);
    c=mix(c,mix(mist,ic,sat(ink*uRidge.w)),in_); a=max(a,in_);
  }
  return vec4(c,a*uRidge.x);
}`;
const FS_SKY = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uNoise; uniform float uT,uDay,uAur,uMW,uCloud,uMoonG,uPx; uniform vec3 uMoon,uSun,uTint;` + SKYLIB + RIDGELIB + `
vec4 nz(vec2 p){ return textureLod(uNoise,p,0.); }
vec3 aurora(vec3 d){
  if(d.y<.035) return vec3(0.);
  vec3 a=vec3(0.); float inv=1./(d.y+.055); float j=nz(gl_FragCoord.xy/256.).a;
  for(int i=0;i<26;i++){
    float f=(float(i)+j)/26.; vec2 q=d.xz*inv*(1.+f*1.25);
    float w1=nz(vec2(q.x*.021+uT*.0011,.13+uT*.0007)).r*2.-1., w2=nz(vec2(q.x*.083-uT*.0016,.57)).g*2.-1.;
    float c1=q.y+3.3+w1*4.6+w2*.9, c2=q.y+7.6-w1*5.2+w2*1.3;
    float r1=nz(vec2(q.x*.46+w2*.35+uT*.0035,.31)).b, r2=nz(vec2(q.x*.33-w1*.4-uT*.003,.83)).b;
    float b=exp(-c1*c1*2.6)*(.25+2.2*r1*r1)+.62*exp(-c2*c2*.9)*(.25+2.0*r2*r2);
    float v=smoothstep(0.,.06,f)*(exp(-f*3.6)+.55*exp(-f*18.));
    a+=mix(vec3(.05,.92,.62),mix(vec3(.10,.55,.95),vec3(.62,.22,.95),smoothstep(.35,.95,f)),smoothstep(.03,.55,f))*b*v;
  }
  return a*(1./26.)*smoothstep(.02,.16,d.y)*5.2;
}
void main(){
  float y=uv.y*uv.y, r=sqrt(max(1.-y*y,0.)), az=(uv.x-.5)*2.*SKA; vec3 d=vec3(sin(az)*r,y,-cos(az)*r);
  float hz=pw(1.-y,5.);
  vec3 c=mix(vec3(.0032,.0070,.0205),vec3(.0140,.0400,.0640),hz)+vec3(.012,.026,.034)*pw(1.-y,26.);
  c*=uTint;
  { vec3 n=vec3(.8184,.5513,.1608); float la=dot(d,n); vec3 e1=normalize(cross(n,vec3(0,1,0))),e2=cross(n,e1); float lo=atan(dot(d,e2),dot(d,e1));
    vec2 q=vec2(lo,la)*1.02; q+=(nz(q*.55+.3).rg-.5)*.34; float n1=nz(q*.8+.11).r,n2=nz(q*2.1+.43).g,n3=nz(q*5.3).b,n4=nz(q*13.).r; float fb=n1*.46+n2*.28+n3*.17+n4*.09;
    float rift=smoothstep(.0,.13,abs(la+(n1-.5)*.26+(n2-.5)*.10)); float I=(exp(-la*la*26.)*.75+exp(-la*la*110.)*.75)*smoothstep(.22,.74,fb)*1.75*mix(.34,1.,rift);
    c+=(vec3(.030,.038,.056)+vec3(.040,.028,.018)*n1)*I*uMW*smoothstep(.02,.3,y); }
  float md=max(dot(d,uMoon),0.); vec3 mc=vec3(.62,.80,1.);
  c+=mc*uMoonG*(.022*pw(md,6.)+.060*pw(md,60.)+.10*pw(md,420.));
  if(uAur>0.) c+=aurora(d)*uAur*(1.-.75*smoothstep(.93,.995,md));
  float ca=0.;
  { vec2 cp=d.xz/(y+.12); vec2 w=vec2(uT*.0009,uT*.0003); float a1=nz(cp*vec2(.018,.062)+w).r,a2=nz(cp*vec2(.055,.17)+w*2.+a1*.15).g,a3=nz(cp*vec2(.14,.40)+w*3.).b;
    ca=smoothstep(.50,.80,a1*.55+a2*.33+a3*.16+uCloud)*smoothstep(.01,.13,y); vec3 cc=vec3(.014,.026,.042)+mc*uMoonG*(.10*pw(md,14.)+.018); c=mix(c,cc,ca*.82); }
  // from first light to an ink-wash morning
  float dw=smoothstep(0.,.55,uDay), dy=smoothstep(.45,1.,uDay); vec2 sh=normalize(uSun.xz); float tw=pw(dot(normalize(d.xz+1e-5),sh)*.5+.5,2.2); float sd=max(dot(d,uSun),0.);
  vec3 dawn=mix(vec3(.62,.33,.26)*(.35+.9*tw),vec3(.050,.075,.165),1.-exp(-y*5.2))+vec3(1.,.44,.20)*exp(-y*15.)*tw*.55;
  float wn=nz(vec2(az*.30,y*.55)+uT*.0004).r*.6+nz(vec2(az*.9,y*1.7)-uT*.0006).g*.4;
  vec3 day=mix(vec3(.86,.79,.70),vec3(.56,.655,.68),1.-exp(-y*4.0))*(.90+.22*wn)+vec3(.30,.13,.03)*pw(sd,14.)*.7;
  c=mix(c,dawn+c*.35,dw); c=mix(c,day,dy);
  vec4 rg=ridges(d,c,uPx); c=mix(c,rg.rgb,rg.a);
  o=vec4(safe(c),max(ca*.9,rg.a)*(1.-0.*dy));
}`;

const NW = 26;
const FS_BG = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uSky,uNoise,uRefl; uniform mat3 uRot; uniform vec3 uCam,uMoon,uFootC,uSun; uniform vec2 uTan,uShift; uniform float uT,uDay,uMoonG,uPx,uAmp,uGlint,uReflG,uVf; uniform vec4 uFoot; uniform vec4 uW[${NW}]; uniform float uPh[${NW}];` + SKYLIB + RIDGELIB + `
vec3 skyAt(vec3 d,float l){ return textureLod(uSky,skyUV(d),l).rgb; }
float D(vec2 s,float a2){ return exp(-dot(s,s)/a2)/(PI*a2); }
vec3 sea(vec3 rd){
  float t=uCam.y/-rd.y; vec2 p=uCam.xz+rd.xz*t; float fa=t*uPx, fl=fa/max(-rd.y,.01); vec2 fw=normalize(rd.xz);
  vec2 g=vec2(0.),q=p; float lost=.0016;
  float gust=.60+.75*smoothstep(.32,.68,textureLod(uNoise,p*vec2(.0021,.0043)+uT*.0006,0.).r);
  // every small wave train swells, fades and drifts in patches of its own, so the sum never settles into a lattice
  vec4 ea=textureLod(uNoise,p*.023+uT*.0013,0.),eb=textureLod(uNoise,p.yx*.057-uT*.0024+.31,0.),ec=textureLod(uNoise,p*.19+uT*.006,0.),ed=textureLod(uNoise,p.yx*.43-uT*.011+.7,0.);
  for(int i=0;i<${NW};i++){ vec4 w=uW[i]; vec4 E=i<12?((i&1)==0?ea:eb):((i&1)==0?ec:ed); float en=i<5?.5:E[(i>>1)&3], ew=i<5?.5:E[((i>>1)+1)&3]; float cd=dot(w.xy,fw); float foot=mix(fa,fl,cd*cd)*w.z*.159; float f=1.-smoothstep(.13,.45,foot); float A=w.w*(i<3?1.:gust)*(i<5?1.:.30+1.45*smoothstep(.34,.66,en)); lost+=.105*A*A*(1.-f*f); if(f<=0.) continue;
    float ph=w.z*dot(w.xy,q)-uPh[i]+(ew-.5)*(i<5?0.:9.); float s=sin(ph),e=exp(s-1.),de=e*cos(ph); g+=w.xy*(A*f*de); q-=w.xy*(.85*A*f/w.z*de); }
  // rings where dust meets water
  { vec2 v=p-uFoot.xy; float r=length(v)+.01; float en=uFoot.w*exp(-max(r-uFoot.z,0.)*.34)*smoothstep(uFoot.z*.35,uFoot.z,r); float k=3.1; float f=1.-smoothstep(.1,.4,fl*k*.159); g+=v/r*en*f*(.10*sin(r*k-uT*2.3)+.06*sin(r*k*1.9-uT*3.4)); }
  g*=uAmp; lost*=uAmp*uAmp;
  // sub-pixel facets: noise tilts that give the moon path its broken sparkle
  float lv=max(log2(max(fl*1.6,.006))+7.,0.); float sc=exp2(-floor(lv)+7.)*.0039*4.; float bl=fract(lv);
  vec4 n1=textureLod(uNoise,p*sc*vec2(1.,1.)+uT*vec2(.021,.013),0.), n2=textureLod(uNoise,p*sc*.5+uT*vec2(-.012,.017)+.37,0.);
  vec2 fc=mix(vec2(n1.a,textureLod(uNoise,p.yx*sc+uT*.019,0.).a),vec2(n2.a,textureLod(uNoise,p.yx*sc*.5-uT*.014,0.).a),bl)*2.-1.;
  vec2 gs=g+fc*sqrt(lost)*1.05;
  vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=max(dot(n,-rd),0.); float F=.02+.98*pw(1.-sqrt(nv*nv+lost*.9),5.);
  vec3 r=reflect(rd,n); r.y=abs(r.y)+.004; r=normalize(r+vec3(0.,sqrt(lost)*.55,0.));
  float lod=clamp(log2(1.+sqrt(lost)*46.),0.,6.); vec3 rf=skyAt(r,lod)*.6+skyAt(normalize(r+vec3(0.,sqrt(lost)*1.1,0.)),lod+1.)*.4;
  // dust figures in the water: smeared upright by the unresolved waves
  float sf=dot(gs,fw),sl=dot(gs,vec2(-fw.y,fw.x)); vec2 ru=uv+vec2(sl*.10,-sf*.95)/uVf*.9; float sp=sqrt(lost)*.55/uVf; float ll=clamp(log2(1.+sp*420.),0.,5.);
  vec3 m=vec3(0.); for(int k=-2;k<=2;k++) m+=textureLod(uRefl,ru+vec2(0.,float(k)*sp*.55),ll).rgb*(k==0?.32:abs(k)==1?.22:.12);
  // moon path
  vec3 H=normalize(uMoon-rd); vec2 hs=-H.xz/H.y; float a2=2.*lost*.55+.0011; float sp1=D(hs-gs,a2)*.0125/max(-rd.y+.12,.05); float a3=2.*lost+.010; float sp2=D(hs-g,a3)*.0060/max(-rd.y+.2,.05);
  vec3 mc=mix(vec3(.70,.85,1.),vec3(1.,.80,.66),uDay)*uMoonG*uGlint; float Fm=.02+.98*pw(1.-max(dot(H,-rd),0.),5.);
  vec3 deep=mix(vec3(.0012,.0055,.0100),vec3(.20,.27,.28),smoothstep(.4,1.,uDay));
  vec3 c=mix(deep,rf,F)+(rf*.0)+mc*min(sp1*(.35+4.*Fm)+sp2,9.);
  { vec2 v=p-uFoot.xy; float r2=dot(v,v),R=uFoot.z*uFoot.z*3.; c+=uFootC*uFoot.w*(.030*R/(R+r2)*exp(-r2/(R*7.))); }
  c+=m*uReflG*(.25+1.1*F);
  vec3 hc=skyAt(normalize(vec3(rd.x,.006,rd.z)),1.5); float fog=1.-exp(-t*mix(.0016,.0060,smoothstep(.4,1.,uDay))); c=mix(c,hc,fog*fog*.96);
  return c;
}
void main(){ vec3 rd=normalize(uRot*vec3((uv*2.-1.)*uTan+uShift,-1.)); vec3 c; float a=1.;
  if(rd.y>0.){ vec4 s=textureLod(uSky,skyUV(rd),0.); c=s.rgb; a=1.-s.a; if(uRidge.x>0.){ vec3 up=rd; vec4 g=ridges(rd,textureLod(uSky,skyUV(normalize(vec3(rd.x,max(rd.y+.10,.32),rd.z))),3.).rgb*mix(.74,1.,smoothstep(0.,.45,uDay)),uPx); c=mix(c,g.rgb,g.a); a*=1.-g.a; } }
  else { c=sea(vec3(rd.x,min(rd.y,-2e-4),rd.z)); a=0.; }
  o=vec4(safe(c),a); }`;

const FS_COPY = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uTex; void main(){ o=texture(uTex,uv); }`;

const VS_MOON = HEAD + `uniform mat4 uVP; uniform vec3 uCam,uDir; uniform float uR,uFlat; out vec2 q; out vec2 uv; void main(){ vec2 p=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.; q=p*1.02; vec3 x=normalize(cross(vec3(0,1,0),-uDir)),y=cross(-uDir,x); x=mix(x,vec3(1,0,0),uFlat); y=mix(y,vec3(0,1,0),uFlat); vec3 w=uCam+(uDir/mix(1.,-uDir.z,uFlat)+(x*q.x+y*q.y)*uR)*900.; gl_Position=uVP*vec4(w,1.); gl_Position.z=gl_Position.w*.9999; uv=gl_Position.xy/gl_Position.w*.5+.5; }`;
const FS_MOON = HEAD + `in vec2 q; in vec2 uv; out vec4 o; uniform sampler2D uMoonT,uBg; uniform float uG,uSoft,uDay; uniform vec3 uTintM;
void main(){ float r=length(q); float e=1.-smoothstep(1.-uSoft,1.+uSoft*.2,r); if(e<=0.) discard; float z=sqrt(max(1.-r*r,0.)); float al=texture(uMoonT,q*vec2(.5,-.5)*.985+.5).r; al=mix(al,al*al*1.12,.55);
 float vis=texture(uBg,uv).a; vec3 c=vec3(1.,.985,.94)*uTintM*al*(.66+.34*z)*uG; o=vec4(c*e*vis,e*vis*(1.-.35*uDay)); }`;

const VS_STAR = HEAD + `layout(location=0) in vec3 aD; layout(location=1) in vec2 aM; uniform mat4 uVP; uniform mat3 uSkyR; uniform vec3 uCam; uniform float uT,uG,uPxs; uniform vec2 uRes; out vec3 c; out float w; out vec2 uv;
void main(){ vec3 d=normalize(uSkyR*aD); float m=aM.x*8.-1.5; gl_Position=uVP*vec4(uCam+d*900.,1.); gl_Position.z=gl_Position.w*.9998; uv=gl_Position.xy/gl_Position.w*.5+.5; vec4 h=h4(uint(gl_VertexID)); float f=pow(2.512,-(m-1.6)); 
 float tw=1.+.42*sin(uT*(1.6+5.*h.x)+h.y*40.)*sin(uT*(2.3+3.*h.z)+h.w*40.)*(1.-.6*sat(d.y)); float s=clamp(1.5+2.8*pow(f,.42),1.6,15.)*uPxs; gl_PointSize=s; w=s; float I=clamp(pow(f,.62)*.85,.015,5.)*tw*uG*smoothstep(-.005,.10,d.y);
 float b=aM.y*2.4-.4; c=mix(vec3(.60,.76,1.),mix(vec3(1.),vec3(1.,.62,.36),smoothstep(.5,1.7,b)),smoothstep(-.2,.45,b))*I; if(d.y<0.) gl_Position=vec4(2.,2.,2.,1.); }`;
const FS_STAR = HEAD + `in vec3 c; in float w; in vec2 uv; out vec4 o; uniform sampler2D uBg; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); float a=exp(-r*5.)*(1.-smoothstep(.7,1.,r)); o=vec4(c*a*pow(texture(uBg,uv).a,1.6),0.); }`;

const SWAY = `vec3 flow(vec3 p,float t){ return vec3(sin(p.y*.83+t*.9)+cos(p.z*1.07-t*.61),sin(p.z*.79+t*.53)+cos(p.x*.91+t*.77),sin(p.x*.73-t*.67)+cos(p.y*1.13+t*.47)); }
vec3 flow2(vec3 p,float t){ return flow(p,t)+.5*flow(p*2.17+4.1,t*1.6)+.25*flow(p*4.3+1.7,t*2.3); }`;

// One particle, two addresses: (A) where it belongs in the first figure, (B) where it belongs in the next.
const VS_PT = HEAD + SWAY + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aM; layout(location=2) in vec4 aN;
layout(location=3) in vec3 bP; layout(location=4) in vec2 bM; layout(location=5) in vec4 bN;
uniform vec3 uLoA,uSzA,uLoB,uSzB,uCam,uKey,uMoonD; uniform mat4 uMA,uMB,uVP; uniform float uMix,uForm,uT,uScale,uSize,uGain,uFocus,uAper,uMirror,uInk,uMinPx,uLoose,uLineA,uLineB,uSwirl,uMaxPx,uDens,uGrainPx; uniform vec3 uPA[4],uPB[4]; uniform vec3 uHome;
out vec4 c; out float soft;
vec3 shade(vec3 P,vec3 N,vec2 M,float E,vec3 pal[4],float line,out float fac){
  vec3 V=normalize(uCam-P); float nv=dot(N,V); fac=mix(smoothstep(-.12,.22,nv),smoothstep(-.6,.1,nv),line);
  float k=max(dot(N,uKey),0.), rim=pw(1.-abs(nv),3.2), bk=max(dot(N,uMoonD),0.); float l=M.x*(.13+.50*k*k+.36*k)+rim*(.22+.95*bk)*(.35+.65*M.x); l=mix(l,M.x*M.x*(.55+.45*k)+.05,line);
  l*=1.+1.9*E*mix(.6+.6*k,.85,line); vec3 cc=mix(pal[0],pal[1],smoothstep(.04,.34,l+(M.y-.5)*.22)); cc=mix(cc,pal[2],smoothstep(.34,1.25,l)); cc=mix(cc,pal[3],rim*.75*(1.-line)); return cc*l; }
void main(){
  vec4 h=h4(uint(gl_VertexID)); if(h.w>uDens){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; c=vec4(0.); soft=0.; return; }
  vec3 a=(uMA*vec4(uLoA+aP*uSzA,1.)).xyz, b=(uMB*vec4(uLoB+bP*uSzB,1.)).xyz; vec3 na=normalize(mat3(uMA)*aN.xyz+1e-5), nb=normalize(mat3(uMB)*bN.xyz+1e-5);
  // travelling from A to B: feet leave last, each grain on its own schedule, along a rising, turning stream
  float dl=.46*h.z*h.z+.20*sat(1.-a.y*.09); float m=sat((uMix-dl)/(.34)); float e=m*m*m*(m*(m*6.-15.)+10.); float arc=sin(PI*e);
  vec3 p=mix(a,b,e); vec3 ctr=mix(uHome,vec3(uHome.x,4.8,uHome.z),.8); vec3 off=p-ctr; float an=arc*uSwirl*(1.2+1.5*h.x)*(h.y>.12?1.:-1.); float cs=cos(an),sn=sin(an); vec3 sw=vec3(off.x*cs+off.z*sn,off.y,-off.x*sn+off.z*cs)*(1.+arc*(.10+.75*h.x*h.x)); p=mix(p,ctr+sw,arc); 
  p+=flow2(p*.42+h.xyz*.6,uT*.35)*arc*(.35+1.05*h.x); p.y+=arc*(.3+1.7*h.y*h.y);
  // gathering out of the sea
  float f=sat((uForm-(.40*h.y+.18*sat(p.y*.09)))/.42); float g=f*f*(3.-2.*f); float gi=1.-g;
  if(gi>0.){ float ang=h.x*TAU+gi*(2.2+2.*h.z)+p.y*.25; float R=(1.5+10.*sqrt(h.z))*(.35+.65*gi); vec3 s=vec3(uHome.x+cos(ang)*R,.04+pw(h.w/max(uDens,.01),5.)*5.*gi,uHome.z+sin(ang)*R*.75); vec3 q=mix(p,s,gi*gi*(3.-2.*gi)); q+=flow2(q*.5+h.xyz,uT*.4)*(.15+.75*h.x)*g*gi*3.; p=q; }
  float move=max(arc,1.-abs(2.*g-1.)); 
  vec3 N=normalize(mix(na,nb,e)); vec2 M=mix(aM,bM,e); float E=mix(aN.w,bN.w,e); float line=mix(uLineA,uLineB,e); float fac; 
  vec3 pal[4]; for(int i=0;i<4;i++) pal[i]=mix(uPA[i],uPB[i],e); 
  vec3 col=shade(p,N,M,E,pal,line,fac); fac=mix(fac,1.,move);
  // a few grains never settle
  float lo=0.; if(h.y<uLoose){ float ag=fract(uT*(.045+.05*h.x)+h.z); p+=(flow2(p*.35+h.xyz*3.,uT*.25)*.9+vec3(.5,.9,.1))*ag*ag*(1.2+2.6*h.x); lo=1.; fac=mix(fac,1.,.7)*smoothstep(0.,.08,ag)*pw(1.-ag,1.4); col=pal[2]*.55; }
  p+=N*(.010*sin(uT*.8+h.x*30.));
  col=mix(col,pal[2]*(.16+.45*h.x*h.x),move*.8); float spark=step(.9935,h.x)*pw(.5+.5*sin(uT*(1.+2.*h.y)+h.z*50.),8.); col+=pal[2]*spark*2.2*(1.-.6*move);
  float al=fac*mix(1.,.8,move)*smoothstep(0.,.12,uForm)*(gi>0.?mix(.18,1.,g):1.);
  if(p.y<.015) al=0.; p.y*=uMirror; 
  gl_Position=uVP*vec4(p,1.); float z=gl_Position.w; float s=uSize*(.62+.76*h.w*h.w+.35*E+spark*1.3)*(1.+.35*move)*uScale/max(z,.1); s=min(s,uGrainPx*(.55+.75*h.w+.4*E+spark*2.4+.8*move)); float coc=abs(z-uFocus)/max(z,.1)*uAper*uScale; 
  float S=sqrt(s*s+coc*coc); al*=min(s*s/(S*S)*1.6,1.); if(S<uMinPx){ al*=S*S/(uMinPx*uMinPx); S=uMinPx; } S=min(S,uMaxPx); gl_PointSize=S*1.5; soft=sat(coc/(s+.01)); 
  if(z<.3) al=0.; c=vec4(safe(col*uGain),al); if(al<=0.0015) gl_Position=vec4(2.,2.,2.,1.);
}`;
const FS_PT = HEAD + `in vec4 c; in float soft; out vec4 o; uniform float uInk; uniform vec3 uInkC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float a=mix(exp(-r*4.2)*1.25,smoothstep(1.,.75,r)*.55,soft)*c.a; float l=dot(c.rgb,vec3(.3,.5,.2)); 
 vec4 g=vec4(c.rgb*a,0.); float ia=sat(a*(.25+1.3*l)); vec4 k=vec4(uInkC*ia,ia); o=mix(g,k,uInk); }`;

const VS_BODY = HEAD + SWAY + `layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; uniform vec3 uLo,uSz; uniform mat4 uM,uVP; uniform float uMirror; out vec3 P,N,O; out float T;
void main(){ O=uLo+aP*uSz; P=(uM*vec4(O,1.)).xyz; N=mat3(uM)*aN.xyz; T=aN.w; gl_Position=uVP*vec4(P.x,P.y*uMirror,P.z,1.); }`;
const FS_BODY = HEAD + `in vec3 P,N,O; in float T; out vec4 o; uniform vec3 uCam,uKey,uMoonD,uPal[4]; uniform float uSolid,uGain,uLine,uDay; uniform sampler2D uNoise;
void main(){ if(P.y<.0) discard; float n=texture(uNoise,O.xy*1.7+O.z).r*.6+texture(uNoise,O.zy*4.1+O.x).g*.4; n=(n-.25)*2.; if(n>uSolid*1.15) discard; float eg=smoothstep(.10,0.,uSolid*1.15-n)*step(uSolid,.999);
 vec3 nn=normalize(N),V=normalize(uCam-P); float nv=abs(dot(nn,V)); float k=max(dot(nn,uKey),0.),rim=pw(1.-nv,4.),bk=max(dot(nn,uMoonD)*.6+.4,0.); float t=.12+.88*T*2.; vec3 H=normalize(uKey+V); float sp=pw(max(dot(nn,H),0.),26.);
 float ao=.06+.94*t*t; vec3 c=uPal[0]*.085*(.3+t)*ao+uPal[1]*.42*(k*k*.75+k*.25)*ao+uPal[2]*.20*k*k*k*ao+uPal[3]*rim*(.12+bk)*.50+uPal[2]*sp*.16*t; vec3 cl=uPal[0]*.030+uPal[1]*(.012+.085*T)*(.5+.5*k); c=mix(c,cl,uLine); c+=uPal[2]*eg*.35; o=vec4(safe(c*uGain),1.); }`;

const VS_DUST = HEAD + SWAY + `uniform mat4 uVP; uniform vec3 uCam,uFwd; uniform float uT,uScale,uMaxPx,uDustG,uFocus,uAper; uniform vec3 uCol; out vec4 c; void main(){ vec4 h=h4(uint(gl_VertexID)*3u+11u); vec3 L=vec3(34.,16.,34.); vec3 b=uCam+uFwd*13.; vec3 q=h.xyz*L+vec3(uT*.10,uT*.05*(h.w-.3),uT*.04); q=mod(q-b+.5*L,L)-.5*L+b; q+=flow(q*.3+h.xyz*6.,uT*.2)*.5; vec4 P=uVP*vec4(q,1.); gl_Position=P; float z=P.w; float s=.011*(.5+1.5*h.w*h.w)*uScale/max(z,.1); float co=abs(z-uFocus)/max(z,.1)*uAper*1.6*uScale; float S=min(sqrt(s*s+co*co),uMaxPx); float al=min(s*s/(S*S+.01)*2.2,1.); if(S<1.3){al*=S*S/1.69;S=1.3;} gl_PointSize=S*1.3; al*=smoothstep(.6,2.5,z)*smoothstep(24.,14.,z)*(.5+.5*sin(uT*.7+h.x*30.)); if(q.y<.05) al=0.; c=vec4(uCol*uDustG*al,sat(co/(s+.01))); }`;
const FS_DUST = HEAD + `in vec4 c; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; o=vec4(c.rgb*mix(exp(-r*4.),smoothstep(1.,.35,r)*.30,c.a),0.); }`;

// bright, named stars of a constellation: a hard core, a soft halo and thin diffraction spikes
const VS_GLINT = HEAD + `layout(location=0) in vec4 aG; uniform mat4 uVP,uM; uniform float uScale,uT,uG,uMirror; uniform vec3 uCol; out vec3 c; void main(){ vec3 p=(uM*vec4(aG.xyz,1.)).xyz; p.y*=uMirror; gl_Position=uVP*vec4(p,1.); float t=1.+.16*sin(uT*2.1+float(gl_VertexID)*2.4)*sin(uT*3.7+float(gl_VertexID)); float s=aG.w*uScale/gl_Position.w*2.2; gl_PointSize=clamp(s,2.5,520.); c=uCol*uG*t*(aG.w<.1?1.5:1.7); }`;
const FS_GLINT = HEAD + `in vec3 c; out vec4 o; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=length(p); float k=exp(-r*r*260.)*7.+exp(-r*r*34.)*.55+.012/(r*r+.03)*smoothstep(1.,.2,r); float s=exp(-abs(p.x)*90.)*exp(-abs(p.y)*5.5)+exp(-abs(p.y)*90.)*exp(-abs(p.x)*5.5); o=vec4(c*(k+s*.8*smoothstep(1.,.3,r)),0.); }`;

const FS_DOWN = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uFirst; void main(){ vec3 s=vec3(0.); float w=0.; vec2 off[5]=vec2[5](vec2(0.),vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(1.,1.)); for(int i=0;i<5;i++){ vec3 c=safe(texture(uTex,uv+off[i]*uPxl).rgb); float k=i==0?.5:.125; if(uFirst>.5) k/=1.+max(c.r,max(c.g,c.b))*.35; s+=c*k; w+=k; } o=vec4(s/w,1.); }`;
const FS_UP = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uK; void main(){ vec3 s=texture(uTex,uv).rgb*4.; s+=(texture(uTex,uv+vec2(uPxl.x,0.)).rgb+texture(uTex,uv-vec2(uPxl.x,0.)).rgb+texture(uTex,uv+vec2(0.,uPxl.y)).rgb+texture(uTex,uv-vec2(0.,uPxl.y)).rgb)*2.; s+=texture(uTex,uv+uPxl).rgb+texture(uTex,uv-uPxl).rgb+texture(uTex,uv+vec2(uPxl.x,-uPxl.y)).rgb+texture(uTex,uv+vec2(-uPxl.x,uPxl.y)).rgb; o=vec4(s/16.*uK,1.); }`;
const FS_FINAL = HEAD + `in vec2 uv; out vec4 o; uniform sampler2D uTex,uBloom,uNoise; uniform float uBl,uEx,uVig,uGrain,uCA,uFade,uT,uDay,uLetter,uAsp; uniform vec2 uRes; uniform vec4 uVeil; uniform vec3 uGrade;
vec3 tone(vec3 x){ x*=.92; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 d=uv-.5; float r2=dot(d*vec2(uAsp,1.),d*vec2(uAsp,1.)); vec2 ca=d*r2*uCA; vec3 c; c.r=texture(uTex,uv-ca).r; c.g=texture(uTex,uv).g; c.b=texture(uTex,uv+ca).b; vec3 b=texture(uBloom,uv).rgb; float D=smoothstep(.4,1.,uDay); c=mix(c+b*uBl,mix(c,b*.17,.10),D); c*=uEx*mix(uGrade,vec3(1.),D);
 // a soft veil behind the copy, painted in light rather than laid over as a box
 float vx=uVeil.x<0.?1.-uv.x:uv.x; float ve=smoothstep(1.-uVeil.y,1.,vx)*abs(uVeil.x)+uVeil.z*smoothstep(uVeil.w,0.,uv.y); c*=1.-sat(ve)*(1.-D);
 c*=mix(1.,smoothstep(1.15,.12,sqrt(r2)*.92),uVig*(1.-.75*D)); vec3 t=tone(c); vec3 lt=1.-exp(-c*1.55); t=mix(t,lt,D);
 float L=dot(t,vec3(.2126,.7152,.0722)); t=mix(vec3(L),t,1.06); t+=mix(vec3(-.004,.002,.010),vec3(0.),smoothstep(0.,.35,L))*(1.-D); t=pow(clamp(t,0.,1.),vec3(1./2.2)); 
 float n=float(uh(uint(gl_FragCoord.x)+uint(gl_FragCoord.y)*8192u+uint(mod(uT*24.,4096.))*1973u)>>8)/16777216.+float(uh(uint(gl_FragCoord.x)*3u+uint(gl_FragCoord.y)*12289u+uint(mod(uT*24.,4096.))*911u)>>8)/16777216.-1.; t+=n*(uGrain*(.35+.65*(1.-L))+.0035); t*=uFade; if(uLetter>0.&&abs(uv.y-.5)>.5-uLetter) t=vec3(0.); o=vec4(clamp(t,0.,1.),1.); }`;

// ───────── small maths ─────────
const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
};
function mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
export function place({ pos = [0, 0, 0], yaw = 0, pitch = 0, scale = 10 } = {}) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), k = scale;
  return new Float32Array([c * k, 0, -s * k, 0, s * sp * k, cp * k, c * sp * k, 0, s * cp * k, -sp * k, c * cp * k, 0, pos[0], pos[1], pos[2], 1]);
}
export const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.pow(v / 255, 2.2)); };
const dirAE = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

export class Stage {
  constructor(canvas, opt = {}) {
    this.cv = canvas; this.opt = Object.assign({ base: './', hi: true, maxW: 3840, maxH: 2160 }, opt);
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.capture });
    if (!gl) throw new Error('no-webgl2');
    const okF = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.fmt = okF ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : null; if (!okF) throw new Error('no-hdr');
    this.maxPt = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1]; this.figs = new Map(); this.w = 0; this.h = 0; this.bgScale = opt.bgScale || 1; this.empty = gl.createVertexArray(); this.density = 1;
    const P = (v, f) => this.prog(v, f);
    this.p = { noise: P(VS_TRI, FS_NOISE), sky: P(VS_TRI, FS_SKY), bg: P(VS_TRI, FS_BG), copy: P(VS_TRI, FS_COPY), moon: P(VS_MOON, FS_MOON), star: P(VS_STAR, FS_STAR), pt: P(VS_PT, FS_PT), body: P(VS_BODY, FS_BODY), dust: P(VS_DUST, FS_DUST), glint: P(VS_GLINT, FS_GLINT), down: P(VS_TRI, FS_DOWN), up: P(VS_TRI, FS_UP), fin: P(VS_TRI, FS_FINAL) };
    this.noise = this.tex(1024, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT); const f = this.fb(this.noise); this.pass(this.p.noise, f, 1024, 1024); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(f);
    const sw = this.opt.hi ? 2048 : 1024; this.skyRT = this.rt(sw, sw / 2, true);
    // wave spectrum: three long swells, then wind sea; phases from the deep-water dispersion relation
    let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; this.waves = new Float32Array(NW * 4); this.om = [];
    for (let i = 0; i < NW; i++) { const lam = i < 3 ? [46, 27, 17][i] : 11 * Math.pow(.78, i - 3); const k = Math.PI * 2 / lam; const a = -2.2 + (i < 3 ? (R() - .5) * .8 : (R() - .5) * 3.4); this.waves.set([Math.cos(a), Math.sin(a), k, i < 3 ? .050 : .085 * (.75 + .5 * R())], i * 4); this.om.push(Math.sqrt(9.81 * k * .55)); }
    this.ph = new Float32Array(NW);
  }
  // ───── plumbing
  sh(t, src) { const g = this.gl, s = g.createShader(t); g.shaderSource(s, src); g.compileShader(s); return s; }
  prog(vs, fs) {
    const g = this.gl, p = g.createProgram(), a = this.sh(g.VERTEX_SHADER, vs), b = this.sh(g.FRAGMENT_SHADER, fs); g.attachShader(p, a); g.attachShader(p, b); g.linkProgram(p);
    const o = { p, u: null, get loc() { if (!this.u) { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('shader: ' + (g.getShaderInfoLog(a) || '') + (g.getShaderInfoLog(b) || '') + g.getProgramInfoLog(p)); this.u = {}; const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const q = g.getActiveUniform(p, i); this.u[q.name.replace('[0]', '')] = [g.getUniformLocation(p, q.name), q.type, q.size]; } } return this.u; } }; return o;
  }
  set(pr, vals) {
    const g = this.gl; g.useProgram(pr.p); const L = pr.loc; let unit = 0;
    for (const k in L) {
      const [l, t] = L[k]; let v = vals[k]; if (v === undefined) throw new Error('uniform ' + k);
      if (Array.isArray(v) && Array.isArray(v[0])) v = v.flat();
      if (t === g.SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, v); g.uniform1i(l, unit++); }
      else if (t === g.FLOAT) (typeof v === 'number') ? g.uniform1f(l, v) : g.uniform1fv(l, v);
      else if (t === g.FLOAT_VEC2) g.uniform2fv(l, v); else if (t === g.FLOAT_VEC3) g.uniform3fv(l, v); else if (t === g.FLOAT_VEC4) g.uniform4fv(l, v);
      else if (t === g.FLOAT_MAT3) g.uniformMatrix3fv(l, false, v); else if (t === g.FLOAT_MAT4) g.uniformMatrix4fv(l, false, v);
    }
  }
  tex(w, h, i, f, t, data, min, wrap) { const g = this.gl, x = g.createTexture(); g.bindTexture(g.TEXTURE_2D, x); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, i, w, h, 0, f, t, data); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, min || g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wrap || g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wrap || g.CLAMP_TO_EDGE); return x; }
  fb(t, d) { const g = this.gl, f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); if (d) g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, d); return f; }
  rt(w, h, mip, depth) { const g = this.gl; w = Math.max(1, w | 0); h = Math.max(1, h | 0); const t = this.tex(w, h, ...this.fmt, null, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); let d = null; if (depth) { d = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, d); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h); } return { t, d, f: this.fb(t, d), w, h }; }
  free(r) { if (r) { const g = this.gl; g.deleteTexture(r.t); g.deleteFramebuffer(r.f); if (r.d) g.deleteRenderbuffer(r.d); } }
  pass(pr, fbo, w, h, vals = {}) { const g = this.gl; g.bindFramebuffer(g.FRAMEBUFFER, fbo); g.viewport(0, 0, w, h); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); this.set(pr, vals); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); }
  size(w, h) {
    w = Math.round(w); h = Math.round(h); const bw = Math.round(w * this.bgScale), bh = Math.round(h * this.bgScale); if (this.w === w && this.h === h && this.bg && this.bg.w === bw) return; this.w = w; this.h = h; this.cv.width = w; this.cv.height = h;
    [this.main, this.bg, this.refl, ...(this.bl || [])].forEach(r => this.free(r)); this.main = this.rt(w, h, false, true); this.bg = this.rt(bw, bh); this.refl = this.rt(w / 3, h / 3, true); this.bl = []; let a = w / 2, b = h / 2; for (let i = 0; i < 7 && Math.min(a, b) > 6; i++) { this.bl.push(this.rt(a, b)); a /= 2; b /= 2; }
  }
  // ───── data
  async init() {
    const g = this.gl, b = this.opt.base; const [st, rg, im] = await Promise.all([fetch(b + 'data/stars.bin').then(r => r.arrayBuffer()), fetch(b + 'data/ridge.bin').then(r => r.arrayBuffer()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = b + 'data/moon.webp'; })]);
    { const N = 30000, o = new ArrayBuffer(N * 8), v = new DataView(o), n = [.8184, .5513, .1608]; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < N;) { const y = rnd(), a = rnd() * 6.2832, k = Math.sqrt(1 - y * y), d = [Math.cos(a) * k, y, Math.sin(a) * k], l = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (rnd() > .13 + .87 * Math.exp(-l * l * 42)) continue; d.forEach((q, j) => v.setInt16(i * 8 + j * 2, q * 32767, true)); v.setUint8(i * 8 + 6, 205 + 50 * Math.sqrt(rnd())); v.setUint8(i * 8 + 7, 30 + rnd() * 110); i++; } this.nFaint = N; this.faintV = g.createVertexArray(); g.bindVertexArray(this.faintV); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, o, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.SHORT, true, 8, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.UNSIGNED_BYTE, true, 8, 6); }
    this.nStar = st.byteLength / 8; this.starV = g.createVertexArray(); g.bindVertexArray(this.starV); const q = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, st, g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.SHORT, true, 8, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.UNSIGNED_BYTE, true, 8, 6);
    const r16 = new Uint16Array(rg), W = r16.length / 4, half = new Float32Array(r16.length); for (let i = 0; i < r16.length; i++) half[i] = r16[i] / 65535; this.ridge = this.tex(W, 1, g.RGBA16F, g.RGBA, g.FLOAT, half);
    this.moon = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.moon); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const ax = this.opt.aniso !== false && g.getExtension('EXT_texture_filter_anisotropic'); if (ax) g.texParameterf(g.TEXTURE_2D, ax.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  load(id) {
    if (this.figs.has(id)) { const f = this.figs.get(id); if (f.short) f.more(); return f.ready; } const g = this.gl, b = this.opt.base + 'figures/' + id, f = { id, on: false, n: 0, c: new AbortController() }; this.figs.set(id, f);
    const bin = u => fetch(u, { signal: f.c.signal }).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); });
    f.ready = Promise.all([fetch(b + '.json', { signal: f.c.signal }).then(r => r.json()), bin(b + '.a.bin'), bin(b + '.m.bin')]).then(([m, a, me]) => {
      f.m = m; f.buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, f.buf); const all = this.opt.hi ? m.n : m.n0; g.bufferData(g.ARRAY_BUFFER, all * 12, g.STATIC_DRAW); g.bufferSubData(g.ARRAY_BUFFER, 0, a); f.n = a.byteLength / 12;
      f.bv = g.createVertexArray(); g.bindVertexArray(f.bv); const vb = g.createBuffer(), ib = g.createBuffer(), nv = m.verts * 12; g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(me, 0, nv), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.UNSIGNED_SHORT, true, 12, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.BYTE, true, 12, 8); 
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(me, nv), g.STATIC_DRAW); g.bindVertexArray(null); f.own = [f.buf, vb, ib]; f.on = true; f.touch = performance.now();
      f.more = () => { f.short = false; f.busy = true; f.c = new AbortController(); f.full = bin(b + '.b.bin').then(x => { f.busy = false; if (!f.on) return; g.bindBuffer(g.ARRAY_BUFFER, f.buf); g.bufferSubData(g.ARRAY_BUFFER, f.n * 12, x); f.n += x.byteLength / 12; }).catch(() => { f.busy = false; f.short = true; }); }; if (this.opt.hi && m.n > m.n0) f.more(); else f.full = Promise.resolve();
      return f;
    }).catch(e => { this.figs.delete(id); throw e; }); return f.ready;
  }
  /** break off whatever is still being fetched; load() asks for it again. True if there was anything */
  drop() { let n = 0; for (const f of [...this.figs.values()]) if (!f.on || f.busy) { n++; f.c.abort(); } return n > 0; }
  unload(id) { const f = this.figs.get(id), g = this.gl; if (!f || !f.on) return; f.on = false; f.own.forEach(b => g.deleteBuffer(b)); g.deleteVertexArray(f.bv); for (const [k, v] of this.pairs || []) if (k.split('|').includes(id)) { g.deleteVertexArray(v); this.pairs.delete(k); } this.figs.delete(id); }
  pair(a, b) { this.pairs ||= new Map(); const k = a.id + '|' + b.id; if (this.pairs.has(k)) return this.pairs.get(k); const g = this.gl, v = g.createVertexArray(); g.bindVertexArray(v); [a, b].forEach((f, j) => { g.bindBuffer(g.ARRAY_BUFFER, f.buf); const o = j * 3; g.enableVertexAttribArray(o); g.vertexAttribPointer(o, 3, g.UNSIGNED_SHORT, true, 12, 0); g.enableVertexAttribArray(o + 1); g.vertexAttribPointer(o + 1, 2, g.UNSIGNED_BYTE, true, 12, 6); g.enableVertexAttribArray(o + 2); g.vertexAttribPointer(o + 2, 4, g.BYTE, true, 12, 8); }); this.pairs.set(k, v); return v; }
  glints(key, arr) { this.gl_ ||= new Map(); if (this.gl_.has(key)) return this.gl_.get(key); const g = this.gl, v = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(arr), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 0, 0); const o = { v, n: arr.length / 4 }; this.gl_.set(key, o); return o; }

  // ───── one frame
  render(T, S) {
    const g = this.gl, p = this.p, w = this.w, h = this.h, asp = w / h; const fov = S.fov * Math.PI / 180, ty = Math.tan(fov / 2), tx = ty * asp; const near = .1, far = 2000; const fw = V.norm(V.sub(S.look, S.cam)), rt = V.norm(V.cross(fw, [0, 1, 0])), up = V.cross(rt, fw); const sx = (S.shift ? S.shift[0] : 0), sy = (S.shift ? S.shift[1] : 0);
    const view = new Float32Array([rt[0], up[0], -fw[0], 0, rt[1], up[1], -fw[1], 0, rt[2], up[2], -fw[2], 0, -V.dot(rt, S.cam), -V.dot(up, S.cam), V.dot(fw, S.cam), 1]);
    const pr = new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, sx, sy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]); const VP = mul(pr, view), rot = new Float32Array([...rt, ...up, -fw[0], -fw[1], -fw[2]]); const shift = [sx * tx, sy * ty];
    const M = S.moon, md = dirAE(M.az, M.el), sun = V.norm(S.sun || [.55, .10, -1]), px = 2 * ty / h, scale = h / (2 * ty); const key = V.norm(S.key || [-.55, .55, .75]);
    for (let i = 0; i < NW; i++) this.ph[i] = (this.om[i] * T) % (Math.PI * 2); const rg = [S.ridge || 0, S.ridgeEx || 2.1, S.ridgeAz || 0, S.ridgeInk || 1.3];
    this.pass(p.sky, this.skyRT.f, this.skyRT.w, this.skyRT.h, { uNoise: this.noise, uT: T, uDay: S.day, uAur: S.aur, uMW: S.mw ?? 1, uCloud: S.cloud || 0, uMoonG: M.gain, uMoon: md, uSun: sun, uTint: S.tint || [1, 1, 1], uPx: .0012, uRidgeT: this.ridge, uRidge: rg }); g.bindTexture(g.TEXTURE_2D, this.skyRT.t); g.generateMipmap(g.TEXTURE_2D);
    const D = (S.draws || []).map(d => { const a = this.figs.get(d.a), b = d.b && this.figs.get(d.b); return a && a.on && (!d.b || (b && b.on)) ? { d, a, b: b || a } : null; }).filter(Boolean);
    const figs = (mir, sc, dens) => { g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); for (const { d, a, b } of D) { const A = place(d.A), B = d.b ? place(d.B) : A, n = Math.floor(Math.min(a.n, b.n) * dens * this.density); if (!n) continue;
      const gpx = h * sc * .00235 * (d.grain ?? 1); const cover = (f, P) => { const z = Math.max(2, V.dot(fw, V.sub([P.pos[0], P.pos[1] + P.scale * .5 * f.m.size[1], P.pos[2]], S.cam))), k = scale * sc / z, s1 = Math.max(1.25, Math.min(size * k * .85, gpx * .95)); return n * (f.m.kind === 'line' ? .8 : .5) * s1 * s1 * .55 / Math.max(1, k * k * P.scale * P.scale * f.m.size[0] * f.m.size[1] * (f.m.fill || .55)); };
      const size = (d.size || .021) * Math.pow(180000 / Math.max(n, 40000), .33), ca = cover(a, d.A), cb = d.b ? cover(b, d.B) : ca, m = d.b ? d.mix : 0, G = (d.dustGain ?? .60) / Math.max(.08, ca * (1 - m) + cb * m);
      this.set(p.pt, { uLoA: a.m.lo, uSzA: a.m.size, uLoB: b.m.lo, uSzB: b.m.size, uCam: S.cam, uKey: key, uMoonD: md, uMA: A, uMB: B, uVP: VP, uMix: d.b ? d.mix : 0, uForm: d.form ?? 1, uT: T, uScale: scale * sc, uSize: size, uGain: (d.gain ?? 1) * G * (mir ? .8 : 1), uFocus: S.focus || 20, uAper: mir ? 0 : (S.aper || 0), uMirror: mir ? -1 : 1, uInk: S.ink || 0, uInkC: [.030, .046, .058], uMinPx: mir ? 1.6 : 1.25, uLoose: d.loose ?? .035, uLineA: a.m.kind === 'line' ? 1 : 0, uLineB: b.m.kind === 'line' ? 1 : 0, uSwirl: d.swirl ?? 1, uMaxPx: Math.min(this.maxPt, h * .06), uDens: 1.01, uGrainPx: gpx, uPA: d.palA, uPB: d.palB || d.palA, uHome: d.home || [d.A.pos[0], 0, d.A.pos[2]] });
      g.bindVertexArray(this.pair(a, b)); g.drawArrays(g.POINTS, 0, n); } };
    // the figures as the water sees them
    const R = this.refl; g.bindFramebuffer(g.FRAMEBUFFER, R.f); g.viewport(0, 0, R.w, R.h); g.disable(g.DEPTH_TEST); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); if (D.length && !S.ink) figs(true, 1 / 3, .30); g.bindTexture(g.TEXTURE_2D, R.t); g.generateMipmap(g.TEXTURE_2D);
    const foot = S.foot || [0, 0, 1, 0];
    this.pass(p.bg, this.bg.f, this.bg.w, this.bg.h, { uSky: this.skyRT.t, uNoise: this.noise, uRefl: R.t, uRot: rot, uCam: S.cam, uMoon: md, uSun: sun, uFootC: S.footC || [.3, .7, 1], uTan: [tx, ty], uShift: shift, uT: T, uDay: S.day, uMoonG: M.gain, uPx: px / this.bgScale, uAmp: S.amp ?? 1, uGlint: S.glint ?? 1, uReflG: S.refl ?? 1, uVf: fov, uFoot: foot, uW: this.waves, uPh: this.ph, uRidgeT: this.ridge, uRidge: rg });
    const O = this.main; g.bindFramebuffer(g.FRAMEBUFFER, O.f); g.viewport(0, 0, w, h); g.depthMask(true); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); this.pass(p.copy, O.f, w, h, { uTex: this.bg.t });
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); if ((S.star ?? 1) > .01) { const a = S.skyRot ?? 0, t = S.skyTilt ?? .857, c = Math.cos(a), s = Math.sin(a), ct = Math.cos(t), st = Math.sin(t); /* rotate about the pole, then tip the pole to the latitude of Vancouver */ this.set(p.star, { uVP: VP, uSkyR: new Float32Array([c, -s * ct, -s * st * 1, 0, st, -ct, s, c * ct * 1, c * st * 1]), uCam: S.cam, uT: T, uG: (S.star ?? 1) * (1 - Math.min(1, S.day * 2.2)), uPxs: h / 1080, uBg: this.bg.t }); g.bindVertexArray(this.starV); g.drawArrays(g.POINTS, 0, this.nStar); g.uniformMatrix3fv(g.getUniformLocation(p.star.p || p.star, 'uSkyR'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]); g.bindVertexArray(this.faintV); g.drawArrays(g.POINTS, 0, this.nFaint); }
    if (M.gain > .001) { g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); this.set(p.moon, { uVP: VP, uCam: S.cam, uDir: md, uR: M.r, uFlat: M.flat || 0, uMoonT: this.moon, uBg: this.bg.t, uG: M.disc ?? .95, uSoft: Math.max(2.2 * px / M.r, .004), uDay: S.day, uTintM: M.tint || [1, 1, 1] }); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    // dark inner bodies hide what stands behind them and carry a thin rim of light
    g.disable(g.BLEND); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); for (const { d, a, b } of D) for (const [f, P, pal, k] of [[a, d.A, d.palA, d.b ? Math.max(0, 1 - d.mix * 5) : 1], ...(d.b ? [[b, d.B, d.palB, Math.max(0, (d.mix - .80) * 5)]] : [])]) { const so = Math.min(k, Math.max(0, ((d.form ?? 1) - .72) / .28)) * (d.solid ?? 1); if (so <= .01 || !f.m.tris) continue; this.set(p.body, { uLo: f.m.lo, uSz: f.m.size, uM: place(P), uVP: VP, uMirror: 1, uCam: S.cam, uKey: key, uMoonD: md, uPal: pal, uSolid: so, uGain: d.bodyGain ?? 1, uLine: f.m.kind === 'line' ? 1 : 0, uDay: S.day, uNoise: this.noise }); g.bindVertexArray(f.bv); g.drawElements(g.TRIANGLES, f.m.tris * 3, g.UNSIGNED_SHORT, 0); }
    g.depthMask(false); figs(false, 1, 1);
    g.blendFunc(g.ONE, g.ONE); for (const q of S.glints || []) { const o = this.glints(q.key, q.data); this.set(p.glint, { uVP: VP, uM: q.at ? place(q.at) : place({ scale: 1 }), uScale: scale, uT: T, uG: q.gain, uMirror: 1, uCol: q.col || [.8, .9, 1] }); g.disable(g.DEPTH_TEST); g.bindVertexArray(o.v); g.drawArrays(g.POINTS, 0, o.n); g.enable(g.DEPTH_TEST); }
    if ((S.dust ?? 1) > .01) { this.set(p.dust, { uVP: VP, uCam: S.cam, uFwd: fw, uT: T, uScale: scale, uMaxPx: Math.min(this.maxPt, h * .035), uDustG: (S.dust ?? 1) * .9, uFocus: S.focus || 20, uAper: S.aper || .004, uCol: S.dustC || [.55, .78, 1] }); g.bindVertexArray(this.empty); g.drawArrays(g.POINTS, 0, this.opt.hi ? 2600 : 900); }
    g.depthMask(true); g.disable(g.DEPTH_TEST); g.disable(g.BLEND);
    let src = O; this.bl.forEach((b, i) => { this.pass(p.down, b.f, b.w, b.h, { uTex: src.t, uPxl: [.75 / b.w, .75 / b.h], uFirst: i ? 0 : 1 }); src = b; });
    for (let i = this.bl.length - 1; i > 0; i--) { const b = this.bl[i - 1], s = this.bl[i]; g.bindFramebuffer(g.FRAMEBUFFER, b.f); g.viewport(0, 0, b.w, b.h); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); this.set(p.up, { uTex: s.t, uPxl: [1 / s.w, 1 / s.h], uK: .86 }); g.bindVertexArray(this.empty); g.drawArrays(g.TRIANGLES, 0, 3); } g.disable(g.BLEND);
    this.pass(p.fin, null, w, h, { uTex: O.t, uBloom: this.bl[0].t, uNoise: this.noise, uBl: (S.bloom ?? 1) * .075, uEx: S.expo ?? 1, uVig: S.vig ?? .8, uGrain: S.grain ?? .022, uCA: S.ca ?? .0035, uFade: S.fade ?? 1, uT: T, uDay: S.day, uLetter: S.letter || 0, uAsp: asp, uRes: [w, h], uVeil: S.veil || [0, .5, 0, .5], uGrade: S.grade || [1, 1, 1] });
  }
}
