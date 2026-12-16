/* Open-air worlds: travel experiences, balcony view and destination reveals.
   uA = (world id, balcony on, motion speed, time of day 0 day|1 golden|2 night)
   worlds: 1 beach 2 mountains 3 nature 4 culture 5 nightlife 6 shopping 7 photography
           11 Japan 12 Bali 13 Singapore 14 Malaysia 15 Vietnam 16 Thailand */
MioScenes.land = {
  defines:{STEPS:150,SHADOW_STEPS:24,FAR:'520.0',NEAR:'0.1',HITEPS:'0.0009',STEPK:'0.8',SCALE:'3.0',SHADOW_FAR:'60.0'},
  glsl:`
#define W int(uA.x+0.5)
#define TOD uA.w
#define SPD uA.z
vec3 sunDir(){ if(TOD>1.5) return normalize(vec3(-0.5,0.5,-0.4)); if(TOD>0.5) return normalize(vec3(-0.55,0.2,-0.75)); return normalize(vec3(-0.6,0.62,0.25)); }
vec3 sunColor(){ if(TOD>1.5) return vec3(0.22,0.3,0.55); if(TOD>0.5) return vec3(7.0,3.8,1.7); return vec3(5.6,5.0,4.1); }
vec3 horizonCol(){ if(TOD>1.5) return vec3(0.12,0.075,0.17); if(TOD>0.5) return vec3(1.35,0.72,0.42); return vec3(0.72,0.9,1.12); }
vec3 skyCol(vec3 rd){
  float y=max(rd.y,0.0);
  vec3 zen=TOD>1.5?vec3(0.004,0.008,0.03):TOD>0.5?vec3(0.14,0.25,0.55):vec3(0.1,0.3,0.78);
  vec3 c=mix(horizonCol(),zen,pow(sat(y*1.9),0.55));
  vec2 q=rd.xz/(y+0.12)*1.5+vec2(uTime*0.012*(0.4+SPD*2.0),0);
  float cl=fbm(q)+0.25*fbm(q*3.7);
  vec3 cc=TOD>1.5?vec3(0.07,0.055,0.11):TOD>0.5?vec3(1.9,1.0,0.62):vec3(1.35,1.38,1.45);
  c=mix(c,cc,smoothstep(0.66,0.98,cl)*sat(y*9.0)*0.9);
  float s=sat(dot(rd,sunDir()));
  if(TOD>1.5){ c+=vec3(1.6,1.7,1.9)*smoothstep(0.99975,0.9999,s)+vec3(0.1,0.13,0.2)*pow(s,200.0);
    vec2 st=floor(rd.xy/(abs(rd.z)+0.5)*420.0); c+=vec3(0.8)*step(0.9978,hash(st))*sat(y*5.0); }
  else c+=sunColor()*(pow(s,1400.0)*3.0+pow(s,18.0)*0.07);
  return c;
}
vec3 background(vec3 ro,vec3 rd){ return rd.y<0.0?horizonCol()*0.75:skyCol(rd); }
float peak(vec2 p,vec2 c,float h,float w){ return h*exp(-length(p-c)/w); }
float karst(vec2 p){
  vec2 g=floor(p/34.0), f=p/34.0-g-0.5; float hh=0.0;
  float r=hash(g+3.1); if(r<0.38) return -3.0;
  vec2 off=vec2(hash(g),hash(g+7.7))*0.3-0.15;
  float d=length(f-off)*34.0+4.5*fbm(p*0.17);
  float top=9.0+20.0*hash(g+1.3);
  hh=top*smoothstep(11.0,5.0,d)-3.0+2.5*fbm(p*0.4)*smoothstep(12.0,6.0,d);
  return hh;
}
float terrain(vec2 p){
  int w=W;
  if(w==1){ float shore=p.x*0.55-p.y*0.16-2.0+3.0*sin(p.y*0.05); return clamp(shore*0.13,-3.0,3.5)+0.18*fbm(p*0.35)+peak(p,vec2(-90,-220),28.0,45.0)*(0.6+0.7*fbm(p*0.05))-0.2; }
  if(w==2||w==7){ float v=smoothstep(8.0,75.0,length(vec2(p.x*(w==7?0.8:1.25),(p.y+20.0)*0.45)));
    float n=0.0,a=1.0; vec2 q=p*0.018; for(int i=0;i<5;i++){ n+=a*(1.0-abs(noise(q)*2.0-1.0)); q=mat2(1.7,1.1,-1.1,1.7)*q; a*=0.47; }
    return -2.2+v*(n*n*(w==7?8.5:11.0))+0.35*fbm(p*0.3); }
  if(w==3){ float v=smoothstep(6.0,45.0,abs(p.x+7.0*sin(p.y*0.03))); float g=-1.2+v*(4.0+22.0*fbm(p*0.022))+smoothstep(-60.0,-150.0,p.y)*30.0*fbm(p*0.03+4.0);
    return g+v*(1.5*noise(p*0.75)+0.7*noise(p*1.9)); }
  if(w==4||w==11){ float h=-1.6+smoothstep(-8.0,-45.0,p.y)*0.0+2.6*smoothstep(7.0,20.0,p.x+3.0*fbm(p*0.12))+0.3*fbm(p*0.3);
    h=max(h,-1.6+smoothstep(-75.0,-95.0,p.y)*(4.0+6.0*fbm(p*0.04)));
    if(w==11){ float r=length(p-vec2(-18,-260)); float cone=86.0*pow(sat(1.0-r/175.0),1.75)-1.0; cone=min(cone,60.0+3.5*noise(p*0.13)); cone-=1.6*abs(noise(vec2(atan(p.x+18.0,p.y+260.0)*22.0,r*0.03))-0.5)*smoothstep(80.0,30.0,r); h=max(h,cone); }
    else h=max(h,peak(p,vec2(50,-230),55.0,60.0)*(0.7+0.5*fbm(p*0.025))-8.0);
    return h; }
  if(w==12){ float base=smoothstep(16.0,-70.0,p.y)*-1.0; float s=2.0+(p.y+20.0)*-0.075+3.4*fbm(p*0.035)+sqrt(p.x*p.x+150.0)*0.045-0.4; s=clamp(s,-1.0,14.0);
    float q=s*2.1; float st=(floor(q)+smoothstep(0.82,1.0,fract(q)))/2.1; float lip=smoothstep(0.7,0.8,fract(q))*smoothstep(0.92,0.84,fract(q))*0.13;
    float r=length(p-vec2(40,-280)); float volc=min(88.0*pow(sat(1.0-r/190.0),1.6),62.0+4.0*noise(p*0.1))-3.0;
    return max(st+lip-0.6,volc)+base*0.0; }
  if(w==13||w==14||w==5||w==6){ if(w==6) return 0.05; if(w==14) return 0.35+0.0*p.x; return -2.0+3.0*smoothstep(-78.0,-84.0,p.y); }
  if(w==15) { float k=karst(p); if(length(p*vec2(1,0.6))<24.0) k=-3.0; return k; }
  if(w==16){ float shore=-p.x*0.5-p.y*0.1-5.0+2.0*sin(p.y*0.08); float beach=clamp(shore*0.14,-3.0,2.4)+0.1*fbm(p*0.4);
    float k=karst(p+vec2(11,3)); if(length((p-vec2(0,-8))*vec2(1,0.55))<30.0) k=-3.0; return max(beach,k); }
  return -3.0;
}
float palm(vec3 p,vec3 base,float h,float lean,inout float id){
  vec3 q=p-base; float bb=length(q-vec3(lean*0.5,h*0.8,0))-h*0.95; if(bb>0.6){ id=60.0; return bb; }
  float t=sat(q.y/h); vec3 s=q; s.x-=lean*t*t;
  float trunk=max(length(s.xz)-(0.2-0.09*t)-0.012*abs(sin(q.y*16.0)),abs(q.y-h*0.5)-h*0.5)*0.75;
  vec3 c=q-vec3(lean,h,0); float sw=sin(uTime*(0.8+SPD*2.0)+base.x)*0.06;
  float a=atan(c.z,c.x)+sw; float rad=length(c.xz); const float N=9.0; float k=floor(a/6.28318*N+0.5); float aa=a-k*6.28318/N;
  vec3 l=vec3(cos(aa)*rad,c.y,sin(aa)*rad);
  float len=2.7+0.5*sin(k*2.7);
  l.y-=l.x*(0.55+0.22*sin(k*4.1))-l.x*l.x*0.34;
  float u=sat(l.x/len); float wdt=0.55*sin(u*3.0+0.15)*(0.62+0.38*abs(sin(l.x*17.0+abs(l.z)*9.0)));
  float fr=max(max(abs(l.z)-wdt,abs(l.y+abs(l.z)*0.35)-0.018),abs(l.x-len*0.5)-len*0.5)*0.45;
  float nuts=length(c-vec3(0.12,-0.2,0.1))-0.2;
  float d=min(trunk,min(fr,nuts)); id=d==fr?61.0:60.0; return d;
}
float pagoda(vec3 p,inout float id){
  float bb=sdBox(p-vec3(0,6,0),vec3(5,7,5)); if(bb>0.8){ id=62.0; return bb; }
  float d=sdBox(p-vec3(0,0.35,0),vec3(3.6,0.35,3.6)); id=65.0;
  for(int i=0;i<5;i++){ float fi=float(i), y=0.7+fi*1.9, s=1.0-fi*0.13;
    float body=sdBox(p-vec3(0,y+0.6,0),vec3(1.65*s,0.65,1.65*s));
    vec3 r=p-vec3(0,y+1.45,0); float m=max(abs(r.x),abs(r.z));
    float roof=max(abs(r.y+(m-1.0*s)*0.3-pow(max(m/(3.1*s),0.0),5.0)*0.62)-0.09, m-3.05*s)*0.65;
    if(body<d){ d=body; id=62.0; } if(roof<d){ d=roof; id=63.0; } }
  float spire=sdCap(p,vec3(0,10.3,0),vec3(0,12.8,0),0.09); spire=min(spire,sdTorus(vec3(p.x,mod(p.y,0.35)-0.17,p.z),0.2,0.05)+step(12.4,p.y)+step(p.y,10.7)*1.0);
  if(spire<d){d=spire; id=64.0;} return d;
}
float tree(vec3 p,vec3 c,float r,inout float id){
  float bb=length(p-c-vec3(0,r*0.2,0))-r*1.5; if(bb>0.7){ return bb; }
  float t=sdCap(p,vec3(c.x,c.y-r*2.2,c.z),c,r*0.1);
  float f=sdEll(p-c,vec3(r*1.15,r*0.8,r))+r*0.55*(noise3(p*3.1/r)-0.45)+r*0.22*(noise3(p*9.0/r)-0.5);
  f*=0.55; if(t<f){ id=60.0; return t;} id=66.0; return f;
}
vec2 city(vec3 p){
  vec2 res=vec2(1e5,70.0);
  vec2 cell=floor(p.xz/9.0); vec2 f=p.xz-(cell+0.5)*9.0;
  float h=hash(cell); float tall=5.0+26.0*h*h;
  bool ok = p.z<-84.0 && p.z>-170.0;
  if(W==14) ok = (abs(p.x)>17.0&&p.z<-18.0&&p.z>-150.0)||(p.z<-118.0&&p.z>-170.0);
  if(W==5) ok = abs(p.x)>9.0&&p.z<12.0&&p.z>-150.0;
  if(ok){ float d=sdBox(vec3(f.x,p.y-tall*0.5,f.y),vec3(2.2+1.4*hash(cell+5.0),tall*0.5,2.2+1.4*hash(cell+9.0))); res=vec2(min(d,1.6),70.0); }
  else { float near = W==5 ? max(max(9.0-abs(p.x),p.z-12.0),-150.0-p.z) : max(p.z+84.0,-170.0-p.z); res=vec2(max(near,1.0),70.0); }
  return res;
}
vec2 map(vec3 p){
  int w=W;
  float h=terrain(p.xz);
  float k = (w==15||w==16)?0.2:(w==12?0.35:(w==2||w==7?0.4:0.55));
  vec2 res=vec2((p.y-h)*k,50.0);
  if(w!=6) U(res,p.y,51.0);
  float id=60.0, d;
  if(w==1){
    d=palm(p,vec3(7.5,0.6,-6),7.0,-2.2,id); U(res,d,id);
    d=palm(p,vec3(10.5,0.9,-13),6.2,-1.4,id); U(res,d,id);
    d=palm(p,vec3(12.0,1.1,1),8.0,-3.0,id); U(res,d,id);
    d=palm(p,vec3(15.0,1.4,-26),7.5,-1.8,id); U(res,d,id);
    d=palm(p,vec3(11.5,0.9,-42),6.8,-2.4,id); U(res,d,id);
  } else if(w==3){
    vec3 q=p; vec2 c=floor(q.xz/6.0); vec2 f=q.xz-(c+0.5)*6.0;
    if(abs(p.x+7.0*sin(p.z*0.03))>6.0&&p.z>-75.0){ float th=terrain((c+0.5)*6.0); id=66.0; d=tree(vec3(f.x,p.y,f.y),vec3((hash(c)-0.5)*2.0,th+2.4,(hash(c+2.0)-0.5)*2.0),1.25+0.6*hash(c+4.0),id); U(res,min(d,1.2),id); }
  } else if(w==4||w==11){
    id=62.0; d=pagoda((p-vec3(13.0,0.9,-30.0)),id); U(res,d,id);
    if(w==4){ id=62.0; d=pagoda((p-vec3(24.0,0.9,-52.0))*1.25,id)/1.25; U(res,d,id); }
    vec3 t=p-vec3(-7.5,-0.9,-24.0);
    if(sdBox(t-vec3(0,2.6,0),vec3(3.4,3.2,0.7))<0.5){ vec3 s=t; s.x=abs(s.x); U(res,sdCyl(s-vec3(2.0,2.2,0),0.2,2.6),67.0);
      U(res,sdRBox(t-vec3(0,4.85+0.035*t.x*t.x,0),vec3(3.0,0.17,0.24),0.05)*0.85,67.0); U(res,sdBox(t-vec3(0,3.95,0),vec3(2.4,0.12,0.13)),67.0); U(res,sdBox(t-vec3(0,5.1+0.035*t.x*t.x,0),vec3(3.15,0.08,0.3))*0.85,63.0); }
    else U(res,sdBox(t-vec3(0,2.6,0),vec3(3.4,3.2,0.7)),60.0);
    float tid; float bl=(w==11)?1.0:0.0;
    tid=66.0; d=tree(p,vec3(10.5,3.9,-10.0),2.0,tid); U(res,d,tid>65.0&&bl>0.5?68.0:tid);
    tid=66.0; d=tree(p,vec3(-14.0,3.2,-9.0),2.4,tid); U(res,d,tid>65.0&&bl>0.5?68.0:tid);
    tid=66.0; d=tree(p,vec3(9.5,3.0,-24.0),1.7,tid); U(res,d,tid>65.0&&bl>0.5?68.0:tid);
    tid=66.0; d=tree(p,vec3(20.0,4.3,-19.0),2.6,tid); U(res,d,tid>65.0&&bl>0.5?68.0:tid);
    tid=66.0; d=tree(p,vec3(-19.0,2.8,-38.0),2.8,tid); U(res,d,tid>65.0&&bl>0.5?68.0:tid);
  } else if(w==12){
    d=palm(p,vec3(-11,terrain(vec2(-11,-12))-0.2,-12),7.0,1.8,id); U(res,d,id);
    d=palm(p,vec3(13,terrain(vec2(13,-22))-0.2,-22),8.0,-1.6,id); U(res,d,id);
    d=palm(p,vec3(9,terrain(vec2(9,-3))-0.2,-3),5.5,-1.2,id); U(res,d,id);
    d=palm(p,vec3(-17,terrain(vec2(-17,-34))-0.2,-34),7.5,1.0,id); U(res,d,id);
    d=palm(p,vec3(2,terrain(vec2(2,-55))-0.2,-55),7.5,1.4,id); U(res,d,id);
  } else if(w==13){
    vec2 c=city(p); U(res,c.x,c.y);
    vec3 q=p-vec3(0,0,-80);
    for(int i=-1;i<=1;i++){ vec3 t=q-vec3(float(i)*10.0,13,0); float lean=1.3*pow(sat(1.0-(t.y+13.0)/17.0),2.0);
      U(res,sdBox(vec3(t.x,t.y,abs(t.z)-0.75-lean),vec3(2.5-0.02*t.y,13.0,0.62))*0.8,71.0); }
    vec3 dk=q-vec3(1.2,26.9,0); U(res,sdEll(dk,vec3(17.0,0.85,2.6))*0.7,72.0);
    /* wheel */
    vec3 wh=p-vec3(31,11,-76); U(res,max(length(vec2(length(wh.xy)-9.5,wh.z))-0.2,-100.0),73.0); U(res,sdCap(wh,vec3(0),vec3(-3,-10,0),0.25),72.0); U(res,sdCap(wh,vec3(0),vec3(3,-10,0),0.25),72.0);
  } else if(w==14){
    vec2 c=city(p); U(res,c.x,c.y);
    vec3 q=p-vec3(0,0,-74); q.x=abs(q.x)-6.5;
    float y=q.y; float r = y<20.0?3.5: y<27.0?3.0: y<32.0?2.35: y<36.0?1.6:0.8;
    float a=atan(q.z,q.x); r*=1.0+0.07*abs(sin(a*8.0));
    U(res,max(length(q.xz)-r,abs(y-19.5)-19.5)*0.75,74.0);
    U(res,sdCap(q,vec3(0,39,0),vec3(0,47,0),0.14),72.0);
    U(res,sdTorus(vec3(q.x,mod(y,3.0)-1.5,q.z),r+0.08,0.12)+step(36.0,y)*2.0,72.0);
    U(res,sdBox(p-vec3(0,21.0,-74),vec3(4.0,0.55,0.9)),72.0);
    vec2 gc=floor(p.xz/5.5); vec2 gf=p.xz-(gc+0.5)*5.5;
    if(abs(p.x)<17.0&&abs(p.x)>3.5&&p.z<4.0&&p.z>-62.0){ float tid=66.0; d=tree(vec3(gf.x,p.y,gf.y),vec3((hash(gc)-0.5)*1.5,2.0,(hash(gc+3.0)-0.5)*1.5),0.85+0.5*hash(gc+8.0),tid); U(res,min(d,1.1),tid); }
  } else if(w==15){
    vec3 b=p-vec3(5.5,0.25+0.05*sin(uTime),-15.0-mod(uTime*SPD*1.5,12.0)); b.xz=rot(0.55)*b.xz;
    if(sdBox(b-vec3(0,2,0),vec3(1.5,2.8,4.0))<0.5){ U(res,max(sdEll(b,vec3(1.1,0.75,3.3)),b.y-0.3),75.0); U(res,sdRBox(b-vec3(0,0.75,0.3),vec3(0.75,0.45,1.5),0.1),76.0); U(res,sdRBox(b-vec3(0,1.28,0.3),vec3(0.88,0.07,1.75),0.04),75.0);
      vec3 m=b; m.z=abs(m.z-0.1)-1.3; U(res,sdCap(m,vec3(0,0.5,0),vec3(0,4.4,0),0.05),75.0); U(res,max(sdBox(m-vec3(0,3.0,0.45),vec3(0.025,1.35,0.75)),(m.y-3.0)*0.5+(m.z-0.45)-0.75),77.0); }
    else U(res,sdBox(b-vec3(0,2,0),vec3(1.5,2.8,4.0)),75.0);
  } else if(w==16){
    d=palm(p,vec3(-13,1.0,-9),7.0,2.4,id); U(res,d,id);
    d=palm(p,vec3(-16,1.5,-20),6.0,1.8,id); U(res,d,id);
    d=palm(p,vec3(-12.5,1.2,4),8.0,2.8,id); U(res,d,id);
    vec3 b=p-vec3(1.5,0.2+0.04*sin(uTime*1.3),-10.0); b.xz=rot(-0.6)*b.xz;
    if(sdBox(b-vec3(0,0.8,0),vec3(1.2,1.8,4.2))<0.5){ float lift=pow(abs(b.z)/3.4,4.0)*0.75; vec3 e=b-vec3(0,lift,0);
      U(res,max(max(sdEll(e,vec3(0.75,0.55,3.7)),e.y-0.18),-sdEll(e-vec3(0,0.18,0),vec3(0.6,0.42,3.4)))*0.6,75.0);
      U(res,sdCap(b,vec3(0,0.6,3.3),vec3(0,1.75,4.0),0.07),77.0); U(res,sdRBox(b-vec3(0,1.35,-0.4),vec3(0.65,0.05,1.1),0.03),77.0); vec3 po=b-vec3(0,0.75,-0.4); po.xz=abs(po.xz)-vec2(0.55,0.95); U(res,sdCap(po,vec3(0,-0.6,0),vec3(0,0.6,0),0.03),75.0); }
    else U(res,sdBox(b-vec3(0,0.8,0),vec3(1.2,1.8,4.2)),75.0);
  } else if(w==5){
    vec2 c=city(p); U(res,c.x,c.y);
  } else if(w==6){
    vec3 q=p; q.x=abs(q.x); float cz=mod(q.z,6.0)-3.0; float cid=floor(q.z/6.0)+step(0.0,p.x)*37.0;
    U(res,sdBox(vec3(q.x-8.4,q.y-4.0,cz),vec3(1.4,4.0+2.0*hash(vec2(cid,1.0)),2.85)),80.0);
    U(res,sdBox(vec3(q.x-6.3,q.y-3.05+(q.x-6.3)*0.35,cz),vec3(0.95,0.06,2.3))*0.85,81.0);
    U(res,sdBox(vec3(q.x-6.5,q.y-0.55,cz),vec3(0.55,0.55,2.1)),82.0);
    vec3 g=vec3(q.x-6.5,q.y-1.25,mod(cz,0.55)-0.27); U(res,max(length(g)-0.2,abs(cz)-2.0),83.0);
    float rz=mod(p.z,3.4)-1.7; float lx=mod(p.x+0.9,1.8)-0.9; float sag=0.05*p.x*p.x+0.1*sin(uTime*1.4+p.x+floor(p.z/3.4));
    float lan=sdEll(vec3(lx,p.y-3.7-sag*0.7,rz),vec3(0.27,0.34,0.27)); U(res,max(lan,abs(p.x)-6.0)*0.8,84.0);
    vec3 end=p-vec3(0,0,-70); id=62.0; d=pagoda(end,id); U(res,d,id);
  }
  if(uA.y>0.5){
    vec3 b=p-vec3(0,0,19.0);
    float bb=sdBox(b-vec3(0,8.0,2.0),vec3(8,2.0,5));
    if(bb<0.4){
      U(res,sdBox(b-vec3(0,6.8,2.6),vec3(7.0,0.25,3.9)),90.0);
      U(res,sdRBox(b-vec3(0,8.12,-1.2),vec3(7.0,0.045,0.07),0.03),91.0);
      U(res,sdCyl(vec3(mod(b.x,1.4)-0.7,b.y-7.58,b.z+1.2),0.022,0.53)+step(7.0,abs(b.x)),91.0);
      vec3 t=b-vec3(2.1,7.05,0.2); U(res,sdCyl(t-vec3(0,0.62,0),0.45,0.022),92.0); U(res,sdCyl(t-vec3(0,0.3,0),0.03,0.32),91.0);
      U(res,sdCyl(t-vec3(-0.1,0.75,0.05),0.06,0.11),93.0); U(res,sdSphere(t-vec3(0.18,0.73,-0.1),0.09),94.0);
      vec3 l=b-vec3(-2.7,7.45,0.9); l.xz=rot(0.45)*l.xz; U(res,sdRBox(l,vec3(0.5,0.13,1.0),0.1),95.0); vec3 lb=l-vec3(0,0.32,0.95); lb.yz=rot(-0.75)*lb.yz; U(res,sdRBox(lb,vec3(0.5,0.11,0.5),0.1),95.0);
    } else U(res,bb,90.0);
  }
  return res;
}
vec3 waterNormal(vec2 q,float dist){
  float t=uTime*(0.35+SPD); vec2 e=vec2(0.06,0);
  float amp=(W==11||W==4||W==7||W==3)?0.012:(W==12?0.01:0.055);
  #define WH(v) (noise((v)*0.9+vec2(t,t*0.6))+0.5*noise((v)*2.3-vec2(t*1.3,t*0.2))+0.25*noise((v)*5.1+t))
  float h=WH(q); vec3 n=vec3(-(WH(q+e.xy)-h)/e.x*amp, 1.0, -(WH(q+e.yx)-h)/e.x*amp);
  n.xz/=1.0+dist*0.015; return normalize(n);
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  int i=int(id+0.5), w=W; float dist=length(p-uCam);
  if(i==51){ float depth=-terrain(p.xz); vec3 sh=(w==1||w==16||w==15)?vec3(0.03,0.32,0.3):vec3(0.02,0.09,0.08); vec3 deep=(w==1||w==16)?vec3(0.002,0.05,0.1):vec3(0.003,0.025,0.035);
    alb=mix(sh,deep,sat(depth*0.55)); float foam=smoothstep(0.35,0.0,depth+0.18*noise(p.xz*2.2+uTime*0.7)+0.1*sin(uTime*1.3))*((w==1||w==16)?1.0:0.0);
    rough=mix(0.06,0.8,foam); alb=mix(alb,vec3(0.8),foam); if(TOD>1.5) alb*=0.2; }
  else if(i==50){
    float sl=n.y; float nz=fbm(p.xz*0.8+p.y); rough=0.95;
    if(w==1||(w==16&&p.y<2.7)){ alb=vec3(0.72,0.54,0.33)*(0.85+0.25*noise(p.xz*11.0)); alb*=mix(0.5,1.0,smoothstep(0.05,0.45,p.y)); if(w==1&&(p.y>5.0)) alb=vec3(0.035,0.1,0.03)*(0.6+nz); if(w==1&&p.x>13.0+3.0*nz) alb=vec3(0.04,0.11,0.025)*(0.5+noise(p.xz*3.0)); }
    else if(w==2||w==7){ alb=mix(vec3(0.16,0.12,0.09),vec3(0.28,0.24,0.2),fbm(vec2(p.y*1.3,p.x*0.15))); if(p.y<7.0&&sl>0.55) alb=vec3(0.035,0.085,0.02)*(0.5+noise(p.xz*2.5)); if(w==7&&p.y<10.0&&sl>0.5) alb=vec3(0.2,0.1,0.02)*(0.4+noise(p.xz*2.0));
      float snow=smoothstep(14.0,19.0,p.y+8.0*nz)*smoothstep(0.35,0.65,sl); alb=mix(alb,vec3(0.82,0.85,0.9),snow); }
    else if(w==3){ alb=mix(vec3(0.012,0.055,0.012),vec3(0.09,0.19,0.03),noise(p.xz*1.7))*(0.5+nz); }
    else if(w==4||w==11){ alb=mix(vec3(0.045,0.11,0.025),vec3(0.18,0.2,0.07),nz); if(p.y<-1.25) alb=vec3(0.25,0.2,0.14);
      if(w==11&&length(p.xz-vec2(-18,-260))<175.0&&p.y>6.0){ alb=mix(vec3(0.035,0.05,0.1),vec3(0.07,0.06,0.09),nz); float s=smoothstep(36.0,42.0,p.y+15.0*noise(vec2(atan(p.x+18.0,p.z+260.0)*17.0,2.0))); alb=mix(alb,vec3(0.86,0.87,0.93),s); } }
    else if(w==12){ float s=2.0+(p.z+20.0)*-0.075+3.4*fbm(p.xz*0.035)+sqrt(p.x*p.x+150.0)*0.045-0.4; float q=fract(clamp(s,-1.0,14.0)*2.1);
      alb=mix(vec3(0.17,0.34,0.025),vec3(0.07,0.2,0.015),noise(p.xz*5.0)); if(q<0.7&&noise(floor(p.xz*0.09))>0.56&&sl>0.9){ alb=vec3(0.025,0.07,0.06); rough=0.05; metal=0.5; alb=vec3(0.2,0.3,0.28); }
      if(sl<0.85) alb=vec3(0.07,0.1,0.02)*(0.6+nz); if(p.y>14.0) alb=mix(vec3(0.03,0.07,0.035),vec3(0.14,0.09,0.07),smoothstep(30.0,55.0,p.y)); }
    else if(w==15||w==16){ alb=mix(vec3(0.015,0.075,0.018),vec3(0.07,0.15,0.03),noise3(p*1.4)); float rk=smoothstep(0.34,0.1,sl+0.5*(nz-0.5)); alb=mix(alb,vec3(0.34,0.28,0.2)*(0.55+0.9*noise(vec2(p.x*1.5+p.z,p.y*0.25))),rk); if(p.y<0.6) alb*=0.4; }
    else if(w==14){ alb=vec3(0.025,0.07,0.03); if(abs(p.x)<3.0){ alb=vec3(0.06,0.065,0.08); rough=0.12; if(abs(abs(p.x)-2.7)<0.1) emi=vec3(1.8,1.1,0.4); } }
    else if(w==6){ vec2 g=vec2(p.x/0.55,p.z/0.55+0.5*floor(p.x/0.55)); alb=vec3(0.07,0.062,0.06)*(0.7+0.6*hash(floor(g))); rough=0.17+0.4*smoothstep(0.35,0.6,fbm(p.xz*0.8)); vec2 e=abs(fract(g)-0.5); if(max(e.x,e.y)>0.46) alb*=0.4; }
    else { alb=vec3(0.035); rough=0.5; if(w==5&&abs(p.x)<5.0){ rough=0.1; if(abs(p.x)<0.09&&fract(p.z/4.0)<0.5) emi=vec3(1.2,0.9,0.35); } }
    if(TOD>1.5&&(w==5||w==13)) alb*=0.6;
  }
  else if(i==60){ alb=vec3(0.16,0.095,0.05)*(0.6+0.8*noise(vec2(p.y*9.0,p.x*4.0))); rough=0.9; }
  else if(i==61){ alb=mix(vec3(0.03,0.13,0.015),vec3(0.2,0.31,0.035),noise(p.xz*3.0)); rough=0.55; emi=alb*sunColor()*0.035; }
  else if(i==62){ alb=vec3(0.28,0.05,0.03); rough=0.5; vec3 q=p*2.3; if(abs(fract(q.y*0.42)-0.45)<0.17&&abs(fract(q.x+q.z)-0.5)<0.18){ alb=vec3(0.04); emi=TOD>0.5?vec3(2.4,1.2,0.4):vec3(0); } }
  else if(i==63){ alb=vec3(0.03,0.04,0.055)*(0.7+0.5*abs(sin((p.x+p.z)*9.0))); rough=0.35; }
  else if(i==64){ alb=vec3(0.85,0.6,0.25); metal=1.0; rough=0.3; }
  else if(i==65){ alb=vec3(0.3,0.28,0.24)*(0.7+0.6*fbm(p.xz*2.0+p.y)); rough=0.85; }
  else if(i==66){ alb=mix(vec3(0.012,0.065,0.012),vec3(0.13,0.23,0.035),noise3(p*3.3)); if(w==7) alb=alb.gbb*3.0; rough=0.8; emi=alb*sunColor()*0.025; }
  else if(i==67){ alb=vec3(0.55,0.06,0.025); rough=0.35; }
  else if(i==68){ alb=mix(vec3(0.72,0.24,0.36),vec3(0.97,0.74,0.78),noise3(p*5.0)); rough=0.85; emi=alb*sunColor()*0.045; }
  else if(i==70){ vec2 c=floor(p.xz/9.0); float u=abs(n.x)>0.5?p.z:p.x; vec2 q=vec2(u*1.5,p.y*1.25); vec2 g=floor(q);
    alb=mix(vec3(0.02,0.03,0.05),vec3(0.16,0.17,0.2),hash(c+2.0)); rough=0.22; metal=0.4;
    vec2 f=abs(fract(q)-0.5); if(f.x<0.34&&f.y<0.3&&abs(n.y)<0.5){ rough=0.07; alb=vec3(0.02,0.035,0.06); float lit=hash(g+c*7.0);
      if(TOD>1.5&&lit>0.58) emi=mix(vec3(2.4,1.35,0.5),vec3(0.8,1.3,2.0),step(0.86,lit))*(0.3+hash(g+9.0));
      if(w==5&&hash(c+11.0)>0.5&&fract(p.y*0.11+hash(c))<0.16){ vec3 nc=0.5+0.5*cos(6.283*(hash(c+vec2(floor(p.y*0.11),3.0))+vec3(0,0.33,0.67))); emi=nc*nc*5.0; } } }
  else if(i==71){ alb=vec3(0.28,0.34,0.4); metal=0.8; rough=0.15; if(fract(p.y*0.95)<0.34){ if(TOD>0.5&&hash(floor(vec2(p.x*2.0,p.y*0.95)))>0.35) emi=vec3(1.9,1.25,0.6); alb=vec3(0.1); } }
  else if(i==72){ alb=vec3(0.65,0.66,0.7); metal=0.8; rough=0.3; if(TOD>0.5) emi=vec3(0.45,0.38,0.26); }
  else if(i==73){ alb=vec3(0.2); emi=(0.5+0.5*cos(atan(p.y-11.0,p.x-31.0)*3.0+uTime+vec3(0,2,4)))*2.2; }
  else if(i==74){ alb=vec3(0.45,0.5,0.56); metal=0.9; rough=0.22; float f=fract(p.y*1.15); if(f<0.4){ alb*=0.35; if(TOD>0.5&&hash(vec2(floor(p.y*1.15),floor(atan(p.z+74.0,abs(p.x)-6.5)*13.0)))>0.3) emi=vec3(1.5,1.6,1.8); } else if(TOD>1.5) emi=vec3(0.1,0.13,0.18); }
  else if(i==75){ alb=vec3(0.2,0.085,0.03)*(0.6+0.8*noise(vec2(p.y*30.0,p.x*3.0))); rough=0.4; }
  else if(i==76){ alb=vec3(0.45,0.25,0.11); rough=0.5; if(fract(p.z*2.4)<0.5&&fract(p.y*1.8)<0.5) emi=vec3(1.5,0.8,0.3); }
  else if(i==77){ alb=w==16?(p.y>1.2?vec3(0.8,0.1,0.05):vec3(0.85,0.55,0.05)):vec3(0.55,0.16,0.05); if(w==16&&fract(p.y*5.0)<0.4) alb=vec3(0.05,0.3,0.45); rough=0.7; emi=alb*sunColor()*0.02; }
  else if(i==80){ float c=floor(p.z/6.0)+step(0.0,p.x)*37.0; alb=mix(vec3(0.22,0.13,0.09),vec3(0.09,0.13,0.15),hash(vec2(c,4.0))); rough=0.8; vec2 q=vec2(fract(p.z/1.5),fract(p.y/1.9));
    if(abs(q.x-0.5)<0.3&&abs(q.y-0.5)<0.28&&p.y>3.4){ alb=vec3(0.03); if(hash(floor(vec2(p.z/1.5,p.y/1.9))+c)>0.4) emi=vec3(1.7,0.95,0.38)*(0.4+0.6*step(0.04,abs(q.x-0.5))); }
    if(p.y<2.6) emi=vec3(0.9,0.46,0.15)*smoothstep(2.6,0.5,p.y)*(0.5+noise(p.zy*3.0)); }
  else if(i==81){ float c=floor(p.z/6.0)+step(0.0,p.x)*37.0; alb=0.45+0.4*cos(6.283*(hash(vec2(c,8.0))+vec3(0,0.33,0.67))); alb*=alb*0.6; if(fract(p.z*1.7)<0.5) alb=vec3(0.75,0.68,0.55); rough=0.75; emi=alb*0.12; }
  else if(i==82){ alb=vec3(0.18,0.09,0.04); rough=0.5; }
  else if(i==83){ float c=floor(p.z/0.55)+floor(p.z/6.0)*5.0; alb=0.5+0.45*cos(6.283*(hash(vec2(c,2.0))+vec3(0,0.33,0.67))); alb*=alb; rough=0.35; emi=alb*0.55; }
  else if(i==84){ float c=hash(vec2(floor((p.x+0.9)/1.8),floor(p.z/3.4))); vec3 col=c<0.6?vec3(1.0,0.16,0.04):c<0.85?vec3(1.0,0.55,0.1):vec3(0.9,0.2,0.4); alb=col*0.3; emi=col*(2.2+1.0*abs(sin(atan(fract(p.x/1.8)-0.5,0.2)*9.0))); rough=0.6; }
  else if(i==90){ alb=vec3(0.3,0.17,0.08)*(0.7+0.5*hash(vec2(floor(p.x/0.22),1.0))+0.2*noise(vec2(p.x*40.0,p.z*2.0))); rough=0.28; if(fract(p.x/0.22)<0.03) alb*=0.3; }
  else if(i==91){ alb=vec3(0.83,0.62,0.3); metal=1.0; rough=0.22; }
  else if(i==92){ alb=vec3(0.7,0.68,0.64)*(0.8+0.3*fbm(p.xz*8.0)); rough=0.12; }
  else if(i==93){ alb=vec3(0.85,0.5,0.1); rough=0.1; }
  else if(i==94){ alb=vec3(0.8,0.28,0.05); rough=0.45; }
  else if(i==95){ alb=vec3(0.82,0.78,0.7)*(0.9+0.2*noise(p.xz*60.0)); rough=0.85; }
}
vec3 ambient(vec3 p,vec3 n){
  vec3 up=TOD>1.5?vec3(0.07,0.075,0.15):TOD>0.5?vec3(0.5,0.52,0.75):vec3(0.52,0.68,1.0);
  vec3 c=up*(0.55+0.45*n.y)+horizonCol()*0.22*(1.0-abs(n.y))+vec3(0.16,0.12,0.08)*sat(-n.y);
  return c*0.95;
}
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  vec3 c=vec3(0);
  if(W==6){ float z=floor(p.z/3.4)*3.4+1.7; for(int k=-1;k<=1;k++){ vec3 lp=vec3(clamp(p.x,-2.7,2.7),3.7,z+float(k)*3.4); vec3 d=lp-p; float r2=dot(d,d); c+=shadeLight(n,v,d/sqrt(r2),vec3(7.0,2.4,0.8)/(1.0+r2),alb,rough,metal); } c+=alb*vec3(0.1,0.05,0.03); }
  if((W==5||W==13||W==14)&&TOD>1.5){ c+=alb*vec3(0.3,0.15,0.24)*exp(-max(p.y,0.0)*0.12); }
  return c;
}
vec3 envLight(vec3 p,vec3 rd,float rough){
  vec3 c=skyCol(normalize(vec3(rd.x,max(rd.y,0.02)+rough*0.4,rd.z)));
  if(rd.y<0.0) c=mix(c,vec3(0.06,0.07,0.05),sat(-rd.y*4.0));
  if((W==6||W==5)&&TOD>1.5) c+=vec3(0.35,0.15,0.08);
  return mix(c,horizonCol(),rough*0.5);
}
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){
  float dens=(W==3)?0.006:(W==15?0.0045:(W==12?0.0028:0.0024));
  if(TOD>1.5) dens*=0.7;
  float f=1.0-exp(-pow(t*dens,1.25));
  f*=mix(1.0,0.45,sat((ro+rd*t).y/60.0));
  vec3 hz=horizonCol()*0.82+sunColor()*pow(sat(dot(rd,sunDir())),6.0)*0.1;
  return mix(c,hz,f);
}
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  if(W==1||W==16){}
  /* drifting petals, fireflies or lantern glow */
  if(W==11){ for(int i=0;i<3;i++){ float z=3.0+float(i)*3.5; vec3 f=normalize(uTar-uCam); float t=z/max(dot(rd,f),0.2); if(t>depth) continue; vec3 p=ro+rd*t;
      p.y+=uTime*0.45; p.x+=sin(uTime*0.6+p.y)*0.4-uTime*0.2; vec3 c=floor(p/1.1), q=fract(p/1.1)-0.5; if(hash(c.xy+c.z)>0.72){ float d=length(vec2(q.x,q.y*1.7)); float a=smoothstep(0.06,0.02,d);
      col=mix(col,vec3(1.6,0.8,0.95),a*0.85); } } }
  return col;
}
`};
/* water gets wave normals instead of the flat SDF normal */
MioScenes.land.glsl += `
#define HAS_NORMAL_HOOK
vec3 normalHook(float id,vec3 p,vec3 n){ if(int(id+0.5)==51) return waterNormal(p.xz,length(p-uCam)); return n; }
`;
