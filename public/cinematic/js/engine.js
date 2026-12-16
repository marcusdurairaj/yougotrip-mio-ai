/* Mio AI — tiny WebGL2 cinematic renderer. No external libraries. */
window.MioScenes = {};

const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.0-1.0,0,1); }`;

/* Shared GLSL: noise, shapes, aircraft, camera, lighting. Each scene supplies
   map(), surface(), background() and the lighting hooks. */
const COMMON = `#version 300 es
precision highp float;
precision highp int;
#define ZERO min(int(uRes.x)-1000000,0)*0
uniform vec2 uRes, uJitter;
uniform float uTime, uFov, uRoll;
uniform vec3 uCam, uTar;
uniform vec4 uA, uB, uC, uD;
uniform sampler2D uNoise;
out vec4 outColor;

float sat(float x){ return clamp(x,0.0,1.0); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return textureLod(uNoise,(i+f+0.5)/256.0,0.0).r; }
float noise3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  vec2 uv=(i.xy+vec2(37.0,17.0)*i.z)+f.xy; vec2 rg=textureLod(uNoise,(uv+0.5)/256.0,0.0).gr;
  return mix(rg.x,rg.y,f.z); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=0.5; } return s; }

float sdBox(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.0))+min(max(q.x,max(q.y,q.z)),0.0); }
float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p,b-r)-r; }
float sdSphere(vec3 p, float r){ return length(p)-r; }
float sdEll(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.0)/max(k1,1e-5); }
float sdCyl(vec3 p, float r, float h){ vec2 d=vec2(length(p.xz)-r, abs(p.y)-h); return min(max(d.x,d.y),0.0)+length(max(d,0.0)); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=sat(dot(pa,ba)/dot(ba,ba)); return length(pa-ba*h)-r; }
float sdTorus(vec3 p, float R, float r){ return length(vec2(length(p.xz)-R,p.y))-r; }
float smin(float a, float b, float k){ float h=sat(0.5+0.5*(b-a)/k); return mix(b,a,h)-k*h*(1.0-h); }
void U(inout vec2 res, float d, float id){ if(d<res.x) res=vec2(d,id); }

/* Passenger jet, nose toward +x, about 40 units long. gear: 1 down, 0 up. */
vec2 sdPlane(vec3 p, float gear){
  float bound = sdBox(p-vec3(0,0,0), vec3(23,10,21));
  if(bound>2.0) return vec2(bound,90.0);
  vec3 q=p; q.z=abs(q.z);
  float x=p.x;
  float r = 2.1*(1.0 - 0.75*pow(sat((-x-8.0)/13.0),1.6));
  r *= sqrt(sat(1.0-pow(sat((x-13.0)/7.4),2.2))*0.985+0.015);
  float yoff = 1.35*pow(sat((-x-8.0)/13.0),1.5) - 0.35*pow(sat((x-14.0)/6.0),2.0);
  float fus = max(length(vec2(p.y-yoff,p.z))-r, abs(x-(-0.4))-20.6)*0.9;
  /* swept wings */
  float s = q.z; float chord = mix(4.4,1.0,sat(s/19.0));
  float wx = 1.5 - s*0.55;
  float wy = -0.9 + s*0.095;
  float wing = max(length(vec2(max(abs(q.x-wx)-chord*0.75,0.0)*1.0, (q.y-wy)*(2.4+abs(q.x-wx)*0.5)))-0.34, s-19.0)*0.5;
  float tip = sdRBox(q-vec3(-9.2,1.7,19.1), vec3(0.8,0.85,0.08),0.07);
  float d = smin(fus, min(wing,tip), 0.7);
  float hs = max(length(vec2(max(abs(q.x-(-16.6-s*0.62))-mix(1.8,0.6,sat(s/7.0)),0.0), (q.y-1.2-s*0.08)*3.0))-0.2, s-7.2)*0.5;
  d = smin(d, hs, 0.35);
  float fy = p.y-1.5; float finx = -15.3 - fy*0.82;
  float fin = max(length(vec2(max(abs(p.x-finx)-mix(2.6,0.9,sat(fy/6.6)),0.0), p.z*1.7))-0.24, abs(fy-3.2)-3.3)*0.6;
  d = smin(d, fin, 0.3);
  vec2 res=vec2(d,90.0);
  vec3 e = q-vec3(0.2,-2.1,6.3);
  float nac = max(length(e.yz)-(1.18-0.07*e.x*e.x*0.6), abs(e.x)-1.9);
  nac = max(nac, -max(length(e.yz)-0.86, -(e.x-0.7)));
  U(res, nac, 91.0);
  U(res, max(length(e.yz)-0.86, abs(e.x-0.65)-0.05), 92.0);
  U(res, sdEll(e-vec3(1.05,0,0), vec3(0.5,0.28,0.28)), 91.0);
  U(res, sdRBox(e-vec3(-0.6,0.95,0), vec3(1.1,0.35,0.1),0.08), 90.0);
  if(gear>0.02){
    float drop = gear*2.5;
    vec3 m = q-vec3(-2.0,-1.3-drop,3.0);
    U(res, sdCap(m, vec3(0,0,0), vec3(0,drop,0), 0.15), 93.0);
    vec3 w = m; w.x = abs(w.x)-0.62; U(res, sdCyl(w.xzy, 0.56, 0.34)-0.06, 92.0);
    vec3 n = p-vec3(13.0,-1.5-drop,0);
    U(res, sdCap(n, vec3(0), vec3(0,drop,0), 0.12), 93.0);
    n.z=abs(n.z)-0.35; U(res, sdCyl(n.xzy,0.44,0.18)-0.05, 92.0);
  }
  return res;
}
void planeSurface(float id, vec3 p, inout vec3 alb, inout float rough, inout float metal, inout vec3 emi){
  if(id<90.5){
    alb=vec3(0.78,0.79,0.8); rough=0.22;
    float yy=p.y - 1.35*pow(sat((-p.x-8.0)/13.0),1.5);
    if(abs(p.z)<2.3 && p.x>-12.0 && p.x<13.0){
      float win = step(abs(yy-0.45),0.26)*step(abs(fract(p.x*1.15)-0.5),0.24);
      if(win>0.5){ alb=vec3(0.015,0.02,0.03); rough=0.08; emi=vec3(0.9,0.65,0.35)*uD.w*0.6; }
    }
    if(p.x>15.6 && p.x<17.4 && yy>0.5 && yy<1.2 && abs(p.z)<1.9){ alb=vec3(0.012,0.018,0.028); rough=0.05; }
    if(p.x<-14.5 && p.y>2.4){ alb=vec3(0.012,0.025,0.075); float b=abs(p.x+p.y*0.35+17.4); if(b<0.42) alb=vec3(0.75,0.55,0.25); rough=0.25; }
    if(abs(p.z)<2.3 && abs(yy+0.35)<0.12 && p.x>-17.0 && p.x<15.0){ alb=vec3(0.7,0.5,0.22); metal=1.0; rough=0.3; }
    if(yy<-0.75 && abs(p.z)<2.2) alb=vec3(0.012,0.025,0.075);
  } else if(id<91.5){ alb=vec3(0.015,0.03,0.085); rough=0.25; if(p.x>1.7){alb=vec3(0.8);metal=1.0;rough=0.2;} }
  else if(id<92.5){ alb=vec3(0.015); rough=0.55; }
  else { alb=vec3(0.6); metal=1.0; rough=0.35; }
}
vec3 shadeLight(vec3 n, vec3 v, vec3 l, vec3 rad, vec3 alb, float rough, float metal){
  float nl=sat(dot(n,l)); vec3 h=normalize(l+v); float nh=sat(dot(n,h)), vh=sat(dot(v,h));
  float a=max(rough*rough,0.02), a2=a*a; float dd=nh*nh*(a2-1.0)+1.0; float D=a2/(3.14159*dd*dd);
  vec3 F0=mix(vec3(0.04),alb,metal); vec3 F=F0+(1.0-F0)*pow(1.0-vh,5.0);
  return rad*nl*(alb*(1.0-metal) + F*min(D*0.25,30.0));
}
`;

const MAIN = `
vec3 calcNormal(vec3 p, float e){
  vec3 n=vec3(0);
  for(int i=ZERO;i<4;i++){ vec3 k=0.5773*(2.0*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.0); n+=k*map(p+k*e).x; }
  float l=length(n); return l>1e-9?n/l:vec3(0,1,0);
}
float softShadow(vec3 ro, vec3 rd, float tmax, float k){
  float res=1.0, t=0.02*SCALE;
  for(int i=0;i<SHADOW_STEPS;i++){
    float h=map(ro+rd*t).x; res=min(res,k*h/t); t+=clamp(h,0.012*SCALE,tmax*0.12);
    if(res<0.004||t>tmax) break;
  }
  res=sat(res); return res*res*(3.0-2.0*res);
}
float calcAO(vec3 p, vec3 n){
  float o=0.0, s=1.0;
  for(int i=ZERO+1;i<=4;i++){ float h=0.045*SCALE*float(i); o+=(h-map(p+n*h).x)*s; s*=0.7; }
  return sat(1.0-o*3.2/SCALE);
}
void main(){
  vec2 frag=gl_FragCoord.xy+uJitter;
  vec2 uv=(2.0*frag-uRes)/uRes.y;
  vec3 f=normalize(uTar-uCam);
  vec3 r=normalize(cross(f,vec3(sin(uRoll),cos(uRoll),0)));
  vec3 u=cross(r,f);
  float fl=1.0/tan(uFov*0.5);
  if(uRes.x<uRes.y) fl*=mix(1.0,uRes.x/uRes.y,0.65);
  vec3 rd=normalize(uv.x*r+uv.y*u+fl*f), ro=uCam;
  vec3 col=vec3(0), thr=vec3(1); float depth=FAR;
  vec3 ro0=ro, rd0=rd;
  for(int bounce=ZERO;bounce<BOUNCES;bounce++){
    float t=NEAR, id=-1.0;
    int steps = bounce==0 ? STEPS : STEPS/2;
    for(int i=0;i<STEPS;i++){
      if(i>=steps) break;
      vec2 h=map(ro+rd*t);
      if(abs(h.x)<HITEPS*t){ id=h.y; break; }
      t+=h.x*STEPK;
      if(t>FAR) break;
    }
    if(id<0.0 && t<FAR){ vec2 h=map(ro+rd*t); if(h.x<min(HITEPS*t*12.0,0.3*SCALE)) id=h.y; }
    if(id<0.0){ col+=thr*background(ro,rd); break; }
    vec3 p=ro+rd*t;
    if(bounce==0) depth=t;
    vec3 n=calcNormal(p, max(0.0006*SCALE, HITEPS*t*0.6));
    vec3 alb=vec3(0.5), emi=vec3(0); float rough=0.6, metal=0.0, glass=0.0;
    surface(id,p,n,alb,rough,metal,emi,glass);
#ifdef HAS_NORMAL_HOOK
    n=normalHook(id,p,n);
#endif
    if(dot(n,rd)>0.0) n=-n;
    vec3 v=-rd;
    if(glass>0.5){
      float F=0.04+0.96*pow(1.0-sat(dot(n,v)),4.0);
      col+=thr*(background(p,reflect(rd,n))*F+emi);
      thr*=alb*(1.0-F);
      ro=p+rd*0.05*SCALE; for(int k=0;k<24;k++){ float d=map(ro).x; if(d>0.004*SCALE) break; ro+=rd*max(abs(d),0.006*SCALE); }
      continue;
    }
    float ao=calcAO(p,n);
    vec3 c=emi;
    vec3 L=sunDir();
    float sh = dot(n,L)>0.0 ? softShadow(p+n*0.006*SCALE, L, SHADOW_FAR, 14.0) : 0.0;
    c+=shadeLight(n,v,L,sunColor(),alb,rough,metal)*sh;
    c+=localLights(p,n,v,alb,rough,metal)*mix(0.55,1.0,ao);
    vec3 F0=mix(vec3(0.04),alb,metal);
    vec3 F=F0+(max(vec3(1.0-rough),F0)-F0)*pow(1.0-sat(dot(n,v)),5.0);
    c+=alb*(1.0-metal)*ambient(p,n)*ao;
    bool mirror = rough<0.34 && bounce==0 && BOUNCES>1;
    if(!mirror) c+=F*envLight(p,reflect(rd,n),rough)*ao;
    c=atmosphere(c,ro,rd,t);
    col+=thr*c;
    if(!mirror) break;
    thr*=F*(1.0-rough*2.2)*mix(0.7,1.0,ao);
    ro=p+n*0.012*SCALE; rd=normalize(reflect(rd,n));
  }
  col=volume(col,ro0,rd0,depth);
  if(any(isnan(col))||any(isinf(col))) col=vec3(0.1,0.08,0.07);
  col=min(col,vec3(60.0));
  outColor=vec4(max(col,0.0), min(depth,FAR));
}`;

const POST = `#version 300 es
precision highp float;
uniform sampler2D uTex, uPrev;
uniform vec2 uRes;
uniform float uTime, uExposure, uFocus, uAperture, uTrans, uMode, uBlur, uFade;
out vec4 outColor;
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }
vec3 scene(vec2 uv){
  vec4 c=textureLod(uTex,uv,0.0);
  float coc=clamp(abs(1.0-uFocus/max(c.a,0.05))*uAperture,0.0,1.0);
  if(coc>0.03){
    vec3 s=c.rgb; float w=1.0; float a=hash(uv*uRes+fract(uTime))*6.283;
    for(int i=1;i<=20;i++){
      float r=sqrt(float(i)/20.0)*coc*0.014; float th=a+float(i)*2.39996;
      vec2 o=vec2(cos(th)*uRes.y/uRes.x,sin(th))*r;
      vec4 q=textureLod(uTex,uv+o,coc*1.2);
      float k = q.a<c.a-0.4 ? 0.35 : 1.0;
      s+=q.rgb*k; w+=k;
    }
    c.rgb=s/w;
  }
  vec3 bloom=vec3(0);
  for(int m=3;m<=7;m++){ vec2 px=exp2(float(m))/uRes*0.6;
    vec3 b=textureLod(uTex,uv+px,float(m)).rgb+textureLod(uTex,uv-px,float(m)).rgb+textureLod(uTex,uv+vec2(px.x,-px.y),float(m)).rgb+textureLod(uTex,uv+vec2(-px.x,px.y),float(m)).rgb;
    bloom+=max(b*0.25-0.75/max(uExposure,0.2),0.0); }
  return c.rgb + bloom*0.085;
}
vec3 grade(vec2 uv){
  vec2 d=uv-0.5; float ca=dot(d,d)*0.004;
  vec3 c=scene(uv);
  c.r=mix(c.r,textureLod(uTex,uv+d*ca,0.0).r,0.4);
  if(uBlur>0.001){ vec3 s=c; for(int i=1;i<10;i++){ s+=textureLod(uTex,0.5+d*(1.0-uBlur*0.012*float(i)),0.5).rgb; } c=s/10.0; }
  c=aces(c*uExposure);
  c=pow(c,vec3(1.0/2.2));
  float l=dot(c,vec3(0.299,0.587,0.114));
  c=mix(c, c*mix(vec3(0.93,0.98,1.07),vec3(1.05,1.0,0.93),smoothstep(0.15,0.8,l)),0.8);
  c=mix(c,c*c*(3.0-2.0*c),0.18);
  return c;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec3 c=grade(uv);
  if(uTrans<0.999){
    float t=uTrans; vec2 d=uv-0.5; float asp=uRes.x/uRes.y; float rr=length(d*vec2(asp,1.0));
    vec3 old=vec3(0);
    float z = uMode<1.5 ? 1.0-t*0.45 : 1.0-t*0.18;
    for(int i=0;i<8;i++) old+=texture(uPrev,0.5+d*(z-float(i)*t*0.016)).rgb;
    old/=8.0;
    if(uMode<0.5){ c=mix(old,c,smoothstep(0.0,1.0,t)); }
    else if(uMode<1.5){ /* lens iris */
      float R=t*t*1.35*max(asp,1.0); float inside=smoothstep(R,R-0.06,rr);
      vec3 ring=vec3(0.9,0.72,0.42)*exp(-abs(rr-R)*55.0)*(1.0-t);
      c=mix(old*(1.0-0.7*smoothstep(R+0.35,R,rr)),c,inside)+ring; }
    else if(uMode<2.5){ /* light bloom match cut */
      float w=1.0-abs(t*2.0-1.0); c=mix(old,c,smoothstep(0.3,0.7,t)); c=mix(c,vec3(1.0,0.93,0.82),pow(w,2.2)); }
    else { /* dip to navy */
      c = t<0.5 ? mix(old,vec3(0.012,0.022,0.05),smoothstep(0.0,0.5,t)) : mix(vec3(0.012,0.022,0.05),c,smoothstep(0.5,1.0,t)); }
  }
  vec2 d=uv-0.5; c*=1.0-dot(d,d)*0.55;
  c+=(hash(gl_FragCoord.xy+fract(uTime*7.13)*100.0)-0.5)*0.022;
  outColor=vec4(c*uFade,1.0);
}`;

class MioEngine {
  constructor(canvas){
    this.canvas=canvas;
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if(!gl) throw new Error('WebGL2 is not available in this browser.');
    if(!gl.getExtension('EXT_color_buffer_float')) throw new Error('This graphics card cannot render HDR (EXT_color_buffer_float).');
    this.gl=gl; this.par=gl.getExtension('KHR_parallel_shader_compile');
    this.programs={}; this.quality="Auto"; this.scale=window.MioPerformance.modes.Auto.initialScale; this.autoScale=true; this.fps=null;
    this.frame=0; this.fpsAcc=0; this.fpsN=0;
    this.cam={pos:[0,1.6,4],tar:[0,1,0],fov:0.9,roll:0};
    this.post={exposure:1,focus:4,aperture:0.5,blur:0,fade:1,trans:1,mode:0};
    this.params={a:[0,0,0,0],b:[0,0,0,0],c:[0,0,0,0],d:[0,0,0,0]};
    this.scene=null; this.history=0; this.prevKey='';
    this.vao=gl.createVertexArray();
    this._noise(); this.postProg=this._link(POST); this.copyW=0;
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault(); location.reload();});
  }
  _noise(){
    const gl=this.gl, N=256, d=new Uint8Array(N*N*4); let s=12345;
    const rnd=()=>{s=(s*1664525+1013904223)>>>0; return s>>>24;};
    for(let i=0;i<N*N;i++){ d[i*4]=rnd(); }
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const x2=(x-37+N)%N, y2=(y-17+N)%N; d[(y*N+x)*4+1]=d[(y2*N+x2)*4]; }
    this.noise=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.noise);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,d);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  }
  _link(fsSrc){
    const gl=this.gl, p=gl.createProgram();
    const mk=(t,src)=>{const s=gl.createShader(t); gl.shaderSource(s,src); gl.compileShader(s); gl.attachShader(p,s); return s;};
    const vs=mk(gl.VERTEX_SHADER,VERT), fs=mk(gl.FRAGMENT_SHADER,fsSrc);
    gl.linkProgram(p);
    return {p,vs,fs,loc:{},ready:false};
  }
  compile(name){
    if(this.programs[name]) return this.programs[name];
    const s=window.MioScenes[name];
    const defs=Object.assign({STEPS:110,SHADOW_STEPS:36,BOUNCES:2,FAR:'40.0',NEAR:'0.02',HITEPS:'0.0006',STEPK:'0.9',SCALE:'1.0',SHADOW_FAR:'12.0'},s.defines);
    const head=Object.entries(defs).map(([k,v])=>`#define ${k} ${v}`).join('\n');
    const src=COMMON.replace('precision highp float;',head+'\nprecision highp float;')+s.glsl+MAIN;
    return (this.programs[name]=this._link(src));
  }
  isReady(name){
    const pr=this.compile(name), gl=this.gl;
    if(pr.ready) return true;
    if(this.par && !gl.getProgramParameter(pr.p,this.par.COMPLETION_STATUS_KHR)) return false;
    if(!gl.getProgramParameter(pr.p,gl.LINK_STATUS)){
      const msg=(gl.getShaderInfoLog(pr.fs)||'')+(gl.getProgramInfoLog(pr.p)||'');
      console.error(name,msg); throw new Error('Shader "'+name+'" failed: '+msg.slice(0,600));
    }
    pr.ready=true; gl.detachShader(pr.p,pr.vs); gl.detachShader(pr.p,pr.fs); gl.deleteShader(pr.vs); gl.deleteShader(pr.fs); return true;
  }
  whenReady(name){ return new Promise((res,rej)=>{ const tick=()=>{ try{ if(this.isReady(name)) res(); else setTimeout(tick,60);}catch(e){rej(e);} }; setTimeout(tick,0); }); }
  _loc(pr,n){ if(!(n in pr.loc)) pr.loc[n]=this.gl.getUniformLocation(pr.p,n); return pr.loc[n]; }
  _target(w,h){
    const gl=this.gl, tex=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tex);
    const levels=Math.floor(Math.log2(Math.max(w,h)))+1;
    gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RGBA16F,w,h);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    return {tex,fb,w,h};
  }
  _drop(t){ if(t){ this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb);} }
  setQuality(mode){
    const m=window.MioPerformance.modes[mode]; if(!m||this.quality===mode)return;
    this.quality=mode; this.scale=m.initialScale; this.fpsAcc=0; this.fpsN=0; this.fps=null;
  }
  stats(){return {quality:this.quality,scene:this.scene,fps:this.fps===null?null:Math.round(this.fps*10)/10,scale:this.scale,output:[this.canvas.width,this.canvas.height],sceneResolution:this.rt?[this.rt[0].w,this.rt[0].h]:null};}
  resize(){
    const {W,H,w,h}=window.MioPerformance.dimensions(this.canvas.clientWidth,this.canvas.clientHeight,window.devicePixelRatio,this.scale,this.quality);
    if(this.canvas.width!==W||this.canvas.height!==H){ this.canvas.width=W; this.canvas.height=H; }
    if(!this.rt||this.rt[0].w!==w||this.rt[0].h!==h){ if(this.rt) this.rt.forEach(t=>this._drop(t)); this.rt=[this._target(w,h),this._target(w,h)]; this.history=0; }
    if(this.copyW!==W||this.copyH!==H){
      const gl=this.gl; this.copyW=W; this.copyH=H; if(this.snap) gl.deleteTexture(this.snap);
      this.snap=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,this.snap); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,W,H,0,gl.RGB,gl.UNSIGNED_BYTE,null);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      this.post.trans=1;
    }
  }
  /* keep the picture on screen as the "from" side of a transition */
  snapshot(){ const gl=this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.bindTexture(gl.TEXTURE_2D,this.snap); gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,this.copyW,this.copyH); }
  setScene(name){ if(this.scene!==name){ this.scene=name; this.history=0; } }
  render(time,dt){
    if(!this.scene||!this.isReady(this.scene)) return;
    this.resize();
    const gl=this.gl, pr=this.programs[this.scene];
    const cur=this.rt[this.frame&1], old=this.rt[(this.frame+1)&1];
    const c=this.cam, P=this.params;
    const key=this.scene+[...c.pos,...c.tar,c.fov,...P.a,...P.b,...P.c,...P.d].map(v=>v.toFixed(2)).join();
    const still=key===this.prevKey; this.prevKey=key;
    this.history = still&&this.history ? Math.min(this.history+1,12) : 1;
    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER,cur.fb); gl.viewport(0,0,cur.w,cur.h); gl.useProgram(pr.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.noise);
    const u=n=>this._loc(pr,n);
    const halton=(i,b)=>{let f=1,r=0; while(i>0){f/=b; r+=f*(i%b); i=Math.floor(i/b);} return r;};
    gl.uniform1i(u('uNoise'),0); gl.uniform2f(u('uRes'),cur.w,cur.h);
    gl.uniform2f(u('uJitter'),(halton(this.frame%8+1,2)-0.5)*0.7,(halton(this.frame%8+1,3)-0.5)*0.7);
    gl.uniform1f(u('uTime'),time); gl.uniform1f(u('uFov'),c.fov); gl.uniform1f(u('uRoll'),c.roll);
    gl.uniform3fv(u('uCam'),c.pos); gl.uniform3fv(u('uTar'),c.tar);
    gl.uniform4fv(u('uA'),P.a); gl.uniform4fv(u('uB'),P.b); gl.uniform4fv(u('uC'),P.c); gl.uniform4fv(u('uD'),P.d);
    if(this.history>1){ gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0,0,0,Math.max(1/this.history,0.34));
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,old.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,cur.fb); gl.blitFramebuffer(0,0,cur.w,cur.h,0,0,cur.w,cur.h,gl.COLOR_BUFFER_BIT,gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER,cur.fb); }
    gl.drawArrays(gl.TRIANGLES,0,3); gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D,cur.tex); gl.generateMipmap(gl.TEXTURE_2D);
    const q=this.postProg, o=this.post, v=n=>this._loc(q,n);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,this.canvas.width,this.canvas.height); gl.useProgram(q.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.snap); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,cur.tex);
    gl.uniform1i(v('uTex'),0); gl.uniform1i(v('uPrev'),1); gl.uniform2f(v('uRes'),this.canvas.width,this.canvas.height);
    gl.uniform1f(v('uTime'),time); gl.uniform1f(v('uExposure'),o.exposure); gl.uniform1f(v('uFocus'),o.focus); gl.uniform1f(v('uAperture'),o.aperture);
    gl.uniform1f(v('uTrans'),o.trans); gl.uniform1f(v('uMode'),o.mode); gl.uniform1f(v('uBlur'),o.blur); gl.uniform1f(v('uFade'),o.fade);
    gl.drawArrays(gl.TRIANGLES,0,3);
    this.frame++;
    /* adaptive resolution */
    if(this.autoScale&&dt>0){ this.fpsAcc+=dt; this.fpsN++; if(this.fpsAcc>=1.0&&this.fpsN>=2){ const fps=this.fpsN/this.fpsAcc; this.fps=fps;
      this.scale=window.MioPerformance.adapt(this.scale,fps,this.quality); this.fpsAcc=0; this.fpsN=0; } }
  }
}
window.MioEngine=MioEngine;
