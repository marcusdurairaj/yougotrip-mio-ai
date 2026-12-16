/* Takeoff, cruise and landing with volumetric clouds.
   uA = (distance flown, altitude of aircraft, pitch radians, gear 1 down|0 up)
   uB = (time of day 0 golden dawn|1 day|2 sunset, destination coast 0|1, bank, -)  uD.w = cabin lights */
MioScenes.flight = {
  defines:{STEPS:110,SHADOW_STEPS:20,FAR:'900.0',NEAR:'0.5',HITEPS:'0.0008',STEPK:'0.95',SCALE:'3.0',SHADOW_FAR:'50.0'},
  glsl:`
#define CL0 70.0
#define CL1 112.0
vec3 sunDir(){ float t=uB.x; return normalize(t>1.5?vec3(0.55,0.16,-0.5):t>0.5?vec3(0.35,0.62,0.7):vec3(0.5,0.28,0.6)); }
vec3 sunColor(){ float t=uB.x; return t>1.5?vec3(6.5,2.9,1.3):t>0.5?vec3(5.4,4.9,4.1):vec3(6.4,4.2,2.5); }
vec3 horCol(){ float t=uB.x; return t>1.5?vec3(1.25,0.52,0.32):t>0.5?vec3(0.62,0.82,1.08):vec3(1.05,0.78,0.66); }
vec3 skyCol(vec3 rd){
  float y=max(rd.y,0.0); float high=sat((uA.y-40.0)/110.0);
  vec3 zen=mix(uB.x>1.5?vec3(0.07,0.09,0.3):vec3(0.09,0.25,0.68),uB.x>1.5?vec3(0.012,0.022,0.12):vec3(0.012,0.07,0.31),high);
  vec3 c=mix(horCol(),zen,pow(sat(y*1.75),0.55));
  float ci=fbm(rd.xz/(y+0.09)*vec2(0.9,2.6)+5.0); c=mix(c,horCol()*1.35,smoothstep(0.6,0.95,ci)*sat(y*7.0)*0.5);
  float s=sat(dot(rd,sunDir())); c+=sunColor()*(pow(s,1500.0)*3.0+pow(s,220.0)*0.18+pow(s,9.0)*0.055);
  return c;
}
vec3 worldPos(vec3 p){ return p+vec3(uA.x,0,0); }
vec3 ground(vec3 ro,vec3 rd){
  float t=-ro.y/rd.y; vec3 p=ro+rd*t; vec3 w=worldPos(p); float az=abs(p.z);
  vec2 cell=floor(w.xz/38.0); float h=hash(cell);
  vec3 alb=mix(vec3(0.045,0.095,0.025),vec3(0.17,0.14,0.055),h)*(0.75+0.5*fbm(w.xz*0.09));
  if(h>0.86) alb=vec3(0.025,0.055,0.02)*(0.5+1.2*noise(w.xz*0.6));
  vec2 e=abs(fract(w.xz/38.0)-0.5); if(max(e.x,e.y)>0.487) alb=vec3(0.09,0.085,0.075);
  if(az<46.0){ alb=mix(vec3(0.055,0.11,0.028),vec3(0.14,0.15,0.055),noise(w.xz*0.22))*(0.8+0.4*noise(w.xz*2.3)); }
  float spec=0.0;
  if(az<13.0){ alb=vec3(0.05,0.052,0.058)*(0.78+0.44*noise(w.xz*3.0)); alb*=1.0-0.35*smoothstep(3.0,0.0,abs(az-4.5))*noise(vec2(w.x*0.03,w.z*2.0));
    if(az<0.28&&fract(w.x/11.0)<0.55) alb=vec3(0.75); if(abs(az-11.8)<0.24) alb=vec3(0.75); if(az<8.0&&az>1.2&&mod(w.x,210.0)<16.0&&fract(w.z/1.7)<0.5) alb=vec3(0.75); spec=0.5; }
  if(uB.y>0.5&&az>46.0){ float coast=p.z+60.0+22.0*fbm(vec2(w.x*0.012,1.0)); if(coast<0.0){ float rip=noise(w.xz*0.35+uTime)-0.5; vec3 rr=reflect(rd,normalize(vec3(rip*0.14,1.0,rip*0.1)));
        vec3 sea=mix(vec3(0.004,0.06,0.09),vec3(0.03,0.3,0.28),smoothstep(-24.0,0.0,coast)); float F=0.03+0.97*pow(1.0-sat(-rd.y),5.0); vec3 c=mix(sea*1.4,skyCol(rr),F); c+=vec3(0.8)*smoothstep(-2.5,0.0,coast); return mix(c,horCol()*0.9,sat(1.0-exp(-t*0.0019))); }
      if(coast<7.0) alb=vec3(0.6,0.46,0.27); }
  float shade=1.0;
  vec3 L=sunDir(); vec3 sp=p+L*((uA.y-p.y)/max(L.y,0.1)); shade=1.0-0.6*exp(-pow(length((sp.xz)*vec2(0.075,0.22)),2.0))*sat(1.0-uA.y/60.0);
  vec2 cs=(w.xz+L.xz/L.y*80.0)*0.012; shade*=1.0-0.3*smoothstep(0.5,0.75,fbm(cs));
  vec3 c=alb*(sunColor()*sat(L.y)*shade*0.7+vec3(0.35,0.45,0.7)*0.7);
  c+=spec*sunColor()*pow(sat(dot(reflect(rd,vec3(0,1,0)),L)),45.0)*0.05;
  if(az>11.9&&az<12.9&&mod(w.x,13.0)<0.55) c+=vec3(5.0,3.4,1.3);
  if(az<0.4&&mod(w.x,13.0)<0.35) c+=vec3(2.0,2.4,2.8);
  return mix(c,horCol(),sat(1.0-exp(-t*0.0019)));
}
vec3 background(vec3 ro,vec3 rd){ if(rd.y>=-0.0015||ro.y<=0.0) return skyCol(rd); return mix(skyCol(rd),ground(ro,rd),smoothstep(0.0015,0.03,-rd.y)); }
vec3 toPlane(vec3 p){ vec3 q=p-vec3(0,uA.y+4.45,0); q.yz=rot(-uB.z)*q.yz; q.xy=rot(-uA.z)*q.xy; return q; }
vec2 map(vec3 p){
  vec2 res=sdPlane(toPlane(p),uA.w);
  vec3 w=worldPos(p);
  if(p.z<-40.0&&p.y<20.0&&uB.y<0.5){
    float cx=mod(w.x,34.0)-17.0, id=floor(w.x/34.0); float hh=2.5+5.0*hash(vec2(id,3.0));
    U(res,sdBox(vec3(cx,p.y-hh*0.5,p.z+82.0),vec3(10.0+4.0*hash(vec2(id,1.0)),hh*0.5,6.0)),70.0);
    float tx=mod(w.x+9.0,160.0)-80.0; vec3 t=vec3(tx,p.y,p.z+62.0); U(res,sdCyl(t-vec3(0,7,0),1.0,7.0),71.0); U(res,sdCyl(t-vec3(0,15,0),2.2+(t.y-15.0)*0.4,1.3),70.0);
  } else U(res,max(max(p.z+40.0,p.y-20.0),2.0)+(uB.y>0.5?50.0:0.0),70.0);
  return res;
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  if(id>=90.0){ planeSurface(id,toPlane(p),alb,rough,metal,emi);
    vec3 q=toPlane(p); if(length(vec3(q.x+9.2,q.y-2.6,abs(q.z)-19.1))<0.5) emi=(q.z>0.0?vec3(0.1,5.0,1.0):vec3(6.0,0.2,0.1));
    if(length(q-vec3(-1.0,2.15,0))<0.35) emi=vec3(9.0,0.3,0.2)*step(0.82,fract(uTime*0.9));
    return; }
  vec3 w=worldPos(p);
  if(id<70.5){ alb=vec3(0.55,0.55,0.57); rough=0.35; if(fract(p.y*0.85)<0.55&&abs(n.y)<0.5&&fract((w.x+w.z)*0.7)>0.12){ alb=vec3(0.03,0.07,0.1); metal=0.7; rough=0.1; if(hash(floor(vec2(w.x*0.7,p.y*0.85)))>0.6) emi=vec3(1.4,0.95,0.45); } }
  else { alb=vec3(0.7); rough=0.5; }
}
vec3 ambient(vec3 p,vec3 n){
  vec3 up=uB.x>1.5?vec3(0.22,0.22,0.46):vec3(0.34,0.52,0.9);
  vec3 dn=uA.y>CL1?horCol()*0.65:vec3(0.17,0.15,0.09)*(uB.x>1.5?0.8:1.4);
  return mix(dn,up,n.y*0.5+0.5)+horCol()*0.2*(1.0-abs(n.y));
}
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){ return vec3(0); }
vec3 envLight(vec3 p,vec3 rd,float rough){
  if(rd.y>0.0) return skyCol(normalize(vec3(rd.x,rd.y+rough*0.5,rd.z)));
  vec3 g=uA.y>CL1?horCol()*0.8:mix(horCol()*0.45,vec3(0.07,0.09,0.045),sat(-rd.y*5.0)); return g; }
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ return mix(c,horCol()*0.9,sat(1.0-exp(-max(t-60.0,0.0)*0.0022))); }
float density(vec3 p,bool fine){
  vec3 w=worldPos(p); float h=(p.y-CL0)/(CL1-CL0); if(h<0.0||h>1.0) return 0.0;
  vec3 q=w*0.027+vec3(uTime*0.02,0,0);
  float f=noise3(q)*0.55+noise3(q*2.7)*0.27; if(fine) f+=noise3(q*6.5)*0.12+noise3(q*15.0)*0.06; else f+=0.09;
  float shape=smoothstep(0.0,0.18,h)*smoothstep(1.0,0.25,h);
  float cover=noise(w.xz*0.0085+3.0);
  return sat((f-0.86+0.34*shape+0.38*cover)*4.2)*sat(shape*3.0);
}
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  float t0,t1;
  if(abs(rd.y)<0.001) { if(ro.y<CL0||ro.y>CL1) return col; t0=0.0; t1=500.0; }
  else { float a=(CL0-ro.y)/rd.y, b=(CL1-ro.y)/rd.y; t0=max(min(a,b),0.0); t1=max(a,b); }
  t1=min(min(t1,depth),t0+620.0); if(t1<=t0) return col;
  float t=t0+2.0*hash(gl_FragCoord.xy+fract(uTime*3.1)); float T=1.0; vec3 acc=vec3(0); vec3 L=sunDir();
  vec3 amb=uB.x>1.5?vec3(0.27,0.2,0.38):vec3(0.44,0.55,0.78);
  float ph=0.7+0.9*pow(sat(dot(rd,L)),6.0);
  for(int i=0;i<56;i++){
    if(t>t1||T<0.03) break;
    vec3 p=ro+rd*t; float st=max(2.2,(t-t0)*0.045);
    float d=density(p,t<170.0);
    if(d>0.005){ float ls=density(p+L*6.0,false)*0.8+density(p+L*15.0,false)*0.6; float h=(p.y-CL0)/(CL1-CL0);
      vec3 c=sunColor()*0.27*exp(-ls*2.3)*ph + amb*(0.35+0.75*h) + horCol()*0.12;
      c=mix(c,horCol()*0.9,sat(1.0-exp(-t*0.0026)));
      float a=1.0-exp(-d*st*0.2); acc+=T*a*c; T*=1.0-a; }
    t+=st*(d>0.005?1.0:1.5);
  }
  return col*T+acc;
}
`};
