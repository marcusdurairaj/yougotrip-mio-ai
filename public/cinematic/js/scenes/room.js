/* Bedroom and hotel suites.
   uA = (lidOpen 0..1, tier 0 home|1 comfort|2 premium|3 luxury, occasion 1..5, travellers shown)
   uB = items 1-4 drop progress   uC = (item5, item6, showSuitcase, zip glow)  */
MioScenes.room = {
  defines:{STEPS:120,SHADOW_STEPS:40,FAR:'24.0',SHADOW_FAR:'9.0'},
  glsl:`
#define TIER uA.y
const vec3 CASE=vec3(0.45,0.74,-1.25);
vec3 sunDir(){ return normalize(TIER>2.5?vec3(0.35,0.3,-0.85):TIER>1.5?vec3(0.6,0.36,-0.7):vec3(0.45,0.58,-0.68)); }
vec3 sunColor(){ return TIER>2.5?vec3(7.5,3.6,1.7):TIER>1.5?vec3(7.8,5.0,2.9):vec3(7.0,5.9,4.5); }
vec3 skyCol(vec3 rd){
  float y=rd.y; vec3 hor=TIER>2.5?vec3(1.55,0.62,0.34):TIER>1.5?vec3(1.5,1.0,0.65):vec3(1.15,1.25,1.35);
  vec3 zen=TIER>2.5?vec3(0.08,0.11,0.32):TIER>1.5?vec3(0.25,0.4,0.72):vec3(0.28,0.52,0.95);
  vec3 c=mix(hor,zen,pow(sat(y*2.2),0.65));
  float cl=fbm(vec2(rd.x/(y+0.16),rd.z/(y+0.16))*2.2+vec2(uTime*0.006,0));
  c=mix(c,hor*1.35,smoothstep(0.48,0.85,cl)*sat(y*7.0));
  float s=sat(dot(rd,sunDir())); c+=sunColor()*(pow(s,900.0)*2.0+pow(s,12.0)*0.06);
  return c;
}
vec3 background(vec3 ro, vec3 rd){
  vec3 c=skyCol(rd);
  float a=atan(rd.x,-rd.z);
  float ridge=0.035+0.075*fbm(vec2(a*3.2,1.7))+0.012*noise(vec2(a*41.0,3.0));
  float ridge2=-0.002+0.045*fbm(vec2(a*5.5+4.0,7.0))+0.007*noise(vec2(a*90.0,9.0));
  vec3 haze=TIER>2.5?vec3(0.55,0.24,0.24):vec3(0.5,0.65,0.82);
  if(rd.y<ridge) c=mix(vec3(0.09,0.17,0.2),haze,0.62);
  if(rd.y<ridge2) c=mix(vec3(0.035,0.085,0.055),haze,0.3)*(0.8+0.5*noise(vec2(a*120.0,rd.y*400.0)));
  if(rd.y<-0.012){
    float d=1.0/(-rd.y+0.002); vec2 w=vec2(a*d*2.0,d*3.0);
    float rip=noise(w*2.0+vec2(uTime*0.5,uTime*0.3))-0.5;
    vec3 rr=vec3(rd.x+rip*0.03,-rd.y+rip*0.02,rd.z);
    c=mix(skyCol(normalize(rr))*vec3(0.32,0.5,0.55),vec3(0.02,0.1,0.13),sat(-rd.y*5.0));
    float g=sat(dot(normalize(vec3(rd.x+rip*0.12,-rd.y,rd.z)),sunDir())); c+=sunColor()*pow(g,60.0)*0.25*step(0.35,noise(w*9.0+uTime));
  }
  return c;
}
float fold(float x,float f){ return sin(x*f)+0.35*sin(x*f*2.3+1.7); }
/* suitcase in local space: base centred at origin, half size .5 x .11 x .33 */
vec2 suitcase(vec3 p, vec2 res){
  float bb=sdBox(p-vec3(0,0.25,0),vec3(0.8,0.75,0.8)); if(bb>0.15){ U(res,bb,1.0); return res; }
  float outer=sdRBox(p,vec3(0.5,0.11,0.33),0.055);
  float shell=max(outer,-sdRBox(p-vec3(0,0.09,0),vec3(0.465,0.16,0.295),0.03));
  U(res,shell,20.0);
  U(res,sdBox(p-vec3(0,-0.062,0),vec3(0.465,0.006,0.295)),21.0);
  U(res,max(sdRBox(p-vec3(0,0.108,0),vec3(0.505,0.008,0.335),0.005),-sdBox(p-vec3(0,0.11,0),vec3(0.474,0.05,0.304))),22.0);
  float open=uA.x*1.92;
  vec3 q=p-vec3(0,0.115,-0.33); q.yz=rot(open)*q.yz; q-=vec3(0,0.065,0.33);
  float lid=max(sdRBox(q,vec3(0.5,0.065,0.33),0.05),-sdRBox(q+vec3(0,0.05,0),vec3(0.465,0.085,0.295),0.025));
  U(res,lid,20.0);
  U(res,sdBox(q-vec3(0,0.03,0),vec3(0.46,0.005,0.29)),21.0);
  vec3 s=q; s.x=abs(s.x)-0.27; U(res,sdRBox(s-vec3(0,0.068,0),vec3(0.028,0.006,0.332),0.004),23.0);
  U(res,sdRBox(s-vec3(0,0.0,0.333),vec3(0.045,0.032,0.012),0.008),22.0);
  vec3 h=p-vec3(0,0.0,0.345); U(res,max(sdTorus(h,0.1,0.016),-h.z),23.0);
  vec3 c=vec3(abs(p.x)-0.47,p.y,abs(p.z)-0.3); U(res,sdSphere(c-vec3(0,-0.085,0),0.035),22.0);
  return res;
}
vec2 item(vec3 p, int type, float id){
  vec2 r=vec2(1e5,id);
  if(type==0){ float d=sdRBox(p,vec3(0.17,0.035,0.115),0.028)+0.0035*fold(p.x+p.z*0.6,55.0);
    d=min(d,sdRBox(p-vec3(0.01,0.05,0.005),vec3(0.155,0.022,0.105),0.02)+0.003*fold(p.z-p.x,48.0)); U(r,d*0.8,id); }
  else if(type==1){ float brim=sdCyl(p-vec3(0,0.004*sin(atan(p.z,p.x)*3.0),0),0.155,0.004)-0.006;
    float crown=max(sdEll(p,vec3(0.082,0.085,0.082)),-p.y); U(r,smin(brim,crown,0.02),31.0);
    U(r,max(sdCyl(p-vec3(0,0.022,0),0.0835,0.012),-sdCyl(p,0.07,0.2)),23.0); }
  else if(type==2){ vec3 q=p; q.x=abs(q.x)-0.062; U(r,sdTorus(q,0.045,0.006),22.0); U(r,sdCyl(q,0.043,0.002),32.0);
    U(r,sdCap(p,vec3(-0.018,0.002,-0.01),vec3(0.018,0.002,-0.01),0.004),22.0); U(r,sdCap(q,vec3(0.046,0,0),vec3(0.04,0.0,-0.13),0.004),22.0); }
  else if(type==3){ vec3 q=p; q.x=abs(q.x)-0.052; float d=smin(sdEll(q,vec3(0.042,0.032,0.11)),sdEll(q-vec3(0,0.025,-0.045),vec3(0.038,0.036,0.05)),0.025);
    d=max(d,-sdEll(q-vec3(0,0.055,-0.045),vec3(0.025,0.03,0.035))); U(r,d,23.0); U(r,sdEll(q+vec3(0,0.025,0),vec3(0.044,0.012,0.113)),34.0); }
  else if(type==4){ U(r,sdRBox(p,vec3(0.095,0.052,0.04),0.012),35.0); U(r,sdRBox(p-vec3(0,0.052,0),vec3(0.096,0.012,0.041),0.006),36.0);
    U(r,sdCyl((p-vec3(0.01,-0.004,0.058)).xzy,0.038,0.022)-0.003,36.0); U(r,sdCyl((p-vec3(0.01,-0.004,0.082)).xzy,0.027,0.003),37.0); }
  else if(type==5){ U(r,sdRBox(p,vec3(0.085,0.018,0.115),0.006),id); U(r,sdBox(p-vec3(0.004,0,0.003),vec3(0.082,0.012,0.114)),34.0); }
  else if(type==6){ U(r,sdRBox(p-vec3(0,0.01,0),vec3(0.042,0.026,0.062),0.014),38.0); U(r,sdCyl((p-vec3(0,0.01,-0.082)).xzy,0.016,0.018)-0.004,22.0);
    U(r,sdRBox(p-vec3(0.11,-0.005,0.0),vec3(0.045,0.022,0.07),0.018),31.0); }
  else if(type==7){ U(r,sdSphere(p-vec3(0,0.045,0),0.082),39.0); }
  else { vec3 q=p; U(r,max(sdTorus(q,0.095,0.012),q.z-0.02),35.0); q.x=abs(q.x)-0.095; U(r,sdRBox(q-vec3(0,0,0.045),vec3(0.028,0.03,0.045),0.022),36.0); }
  return r;
}
void kit(int occ,int i,out int type,out float mat){
  ivec2 k;
  if(occ==1){ ivec2 a[6]=ivec2[6](ivec2(0,40),ivec2(0,41),ivec2(1,31),ivec2(6,38),ivec2(2,22),ivec2(3,23)); k=a[i]; }
  else if(occ==2){ ivec2 a[6]=ivec2[6](ivec2(0,42),ivec2(0,43),ivec2(7,39),ivec2(1,31),ivec2(4,35),ivec2(3,23)); k=a[i]; }
  else if(occ==3){ ivec2 a[6]=ivec2[6](ivec2(0,44),ivec2(0,45),ivec2(8,35),ivec2(2,22),ivec2(4,35),ivec2(3,23)); k=a[i]; }
  else if(occ==4){ ivec2 a[6]=ivec2[6](ivec2(0,46),ivec2(5,47),ivec2(4,35),ivec2(8,35),ivec2(2,22),ivec2(3,23)); k=a[i]; }
  else { ivec2 a[6]=ivec2[6](ivec2(0,43),ivec2(0,40),ivec2(1,31),ivec2(2,22),ivec2(6,38),ivec2(3,23)); k=a[i]; }
  type=k.x; mat=float(k.y);
}
vec2 contents(vec3 p, vec2 res){
  int occ=int(uA.z+0.5); if(occ==0) return res;
  float bb=sdBox(p-vec3(0,0.75,0),vec3(0.75,1.0,0.6)); if(bb>0.12){ U(res,bb,1.0); return res; }
  vec3 slot[6]=vec3[6](vec3(-0.27,-0.018,-0.14),vec3(0.2,-0.018,0.13),vec3(0.24,0.0,-0.13),vec3(-0.25,0.012,0.14),vec3(-0.27,0.06,-0.13),vec3(0.03,-0.02,0.0));
  float pr[6]=float[6](uB.x,uB.y,uB.z,uB.w,uC.x,uC.y);
  for(int i=0;i<6;i++){
    float t=pr[i]; if(t<=0.001) continue;
    float e=1.0-pow(1.0-t,3.0);
    vec3 start=vec3(i%2==0?-0.95:0.95, 1.15, 0.45);
    vec3 c=mix(start,slot[i],e); c.y+=sin(t*3.14159)*0.28;
    vec3 q=p-c; if(length(q)>0.42){ U(res,length(q)-0.28,1.0); continue; }
    q.xz=rot((1.0-e)*4.0+float(i)*0.35-0.5)*q.xz; q.xy=rot((1.0-e)*1.8)*q.xy;
    int ty; float m; kit(occ,i,ty,m);
    vec2 it=item(q,ty,m); U(res,it.x,it.y);
  }
  return res;
}
vec2 map(vec3 p){
  vec2 res=vec2(sdBox(p-vec3(0,-0.5,0.2),vec3(4.5,0.5,4.82)),2.0);
  /* shell: walls, ceiling, window wall */
  float back=sdBox(p-vec3(0,1.8,-4.62),vec3(4.6,1.9,0.12));
  back=max(back,-sdBox(p-vec3(0,1.68,-4.62),vec3(3.2,1.45,0.4)));
  U(res,back,3.0);
  U(res,sdBox(vec3(abs(p.x)-4.5,p.y-1.8,p.z),vec3(0.1,1.9,4.72)),3.0);
  U(res,sdBox(p-vec3(0,1.8,4.9),vec3(4.6,1.9,0.1)),3.0);
  U(res,max(sdBox(p-vec3(0,3.5,0.1),vec3(4.5,0.1,4.8)), -sdBox(p-vec3(0,3.4,-1.2),vec3(2.3,0.12,2.2))),4.0);
  U(res,sdBox(p-vec3(0,3.55,-1.2),vec3(2.5,0.04,2.4)),4.0);
  vec3 m=p-vec3(0,1.68,-4.58); float mx=abs(mod(m.x+0.8,1.6)-0.8);
  if(abs(m.x)<3.25){ U(res,sdBox(vec3(mx,m.y,m.z),vec3(0.022,1.45,0.035)),5.0); U(res,sdBox(vec3(m.x,abs(m.y)-1.44,m.z),vec3(3.22,0.032,0.045)),5.0); U(res,sdBox(vec3(m.x,m.y-0.82,m.z),vec3(3.2,0.016,0.028)),5.0); }
  /* sheer curtains */
  vec3 cu=vec3(abs(p.x)-3.62,p.y-1.7,p.z+4.28);
  U(res,sdRBox(cu-vec3(0,0,0.085*sin(p.x*24.0+sin(p.y*1.3+uTime*0.5)*0.7)),vec3(0.5,1.68,0.025),0.02)*0.45,6.0);
  /* terrace outside */
  U(res,sdBox(p-vec3(0,-0.2,-5.6),vec3(4.6,0.19,1.0)),13.0);
  /* rug */
  U(res,sdRBox(p-vec3(0.1,0.012,-0.9),vec3(2.15,0.012,1.85),0.01),7.0);
  /* bed */
  vec3 b=p-vec3(-0.15,0,-1.55);
  float bb=sdBox(b-vec3(0,0.7,0),vec3(1.75,0.9,1.4));
  if(bb<0.1){
    U(res,sdRBox(b-vec3(0,0.23,0),vec3(1.38,0.14,1.17),0.03),8.0);
    float wr=0.012*(fbm(b.xz*3.4)-0.5)+0.004*sin(b.x*9.0+fbm(b.zx*2.0)*7.0);
    float duvet=sdRBox(b-vec3(0.03,0.47,0),vec3(1.37,0.155,1.18),0.12)+wr;
    U(res,duvet*0.8,9.0);
    U(res,sdRBox(b-vec3(0.95,0.605,0),vec3(0.2,0.035,1.205),0.03)+0.003*sin(b.z*38.0),10.0);
    vec3 pl=vec3(b.x+0.98,b.y-0.72,abs(b.z)-0.52);
    pl.xy=rot(-0.42)*pl.xy;
    U(res,sdRBox(pl,vec3(0.13,0.22,0.44),0.12)+0.007*sin(pl.z*13.0)*sin(pl.y*11.0),11.0);
    vec3 pl2=b-vec3(-0.72,0.7,0.05); pl2.xy=rot(-0.45)*pl2.xy;
    U(res,sdRBox(pl2,vec3(0.075,0.14,0.27),0.07),10.0);
    float hb=sdRBox(b-vec3(-1.46,0.86,0),vec3(0.09,0.68,1.36),0.05)+0.012*pow(abs(sin(b.z*11.0)),0.35)*-1.0;
    U(res,hb*0.9,12.0);
  } else U(res,bb,1.0);
  /* nightstands + lamps */
  vec3 ns=vec3(p.x+1.38,p.y,abs(p.z+1.55)-1.7);
  if(sdBox(ns-vec3(0,0.7,0),vec3(0.35,0.8,0.35))<0.1){
    U(res,sdRBox(ns-vec3(0,0.27,0),vec3(0.26,0.27,0.24),0.02),8.0);
    U(res,sdCyl(ns-vec3(0,0.7,0),0.022,0.16),22.0); U(res,sdSphere(ns-vec3(0,0.6,0),0.075),22.0);
    U(res,max(sdCyl(ns-vec3(0,0.98,0),0.19-(ns.y-0.98)*0.22,0.14),-sdCyl(ns-vec3(0,0.94,0),0.165-(ns.y-0.98)*0.22,0.15)),14.0);
  } else U(res,sdBox(ns-vec3(0,0.7,0),vec3(0.35,0.8,0.35)),1.0);
  /* travel table with camera, magazine, sunglasses */
  vec3 t=p-vec3(2.15,0,-0.35);
  if(sdBox(t-vec3(0,0.45,0),vec3(0.62,0.55,0.62))<0.1){
    U(res,sdCyl(t-vec3(0,0.56,0),0.52,0.018)-0.006,TIER>0.5&&TIER<1.5?8.0:15.0);
    U(res,sdCyl(t-vec3(0,0.28,0),0.035,0.27),22.0); U(res,sdCyl(t-vec3(0,0.02,0),0.28,0.018),22.0);
    vec3 cm=(t-vec3(-0.1,0.667,0.02))/1.3; cm.xz=rot(0.28)*cm.xz;
    vec2 c1=item(cm,4,35.0); U(res,c1.x*1.3,c1.y);
    vec3 mg=t-vec3(0.17,0.59,0.16); mg.xz=rot(-0.5)*mg.xz; U(res,sdRBox(mg,vec3(0.13,0.008,0.17),0.003),48.0);
    vec3 sg=t-vec3(0.17,0.63,0.16); sg.xz=rot(0.4)*sg.xz; vec2 s1=item(sg,2,22.0); U(res,s1.x,s1.y);
    vec3 cp=t-vec3(0.14,0.62,-0.24); U(res,max(sdCyl(cp,0.045,0.042),-sdCyl(cp-vec3(0,0.015,0),0.038,0.042)),11.0);
  } else U(res,sdBox(t-vec3(0,0.45,0),vec3(0.62,0.55,0.62)),1.0);
  /* armchair */
  vec3 a=p-vec3(-2.9,0,0.35); a.xz=rot(-0.8)*a.xz;
  if(sdBox(a-vec3(0,0.55,0),vec3(0.75,0.65,0.7))<0.1){
    float seat=sdRBox(a-vec3(0,0.34,0),vec3(0.46,0.13,0.43),0.1);
    float bk=sdRBox(a-vec3(0,0.72,-0.36),vec3(0.48,0.34,0.11),0.11);
    vec3 ar=a; ar.x=abs(ar.x); bk=min(bk,sdRBox(ar-vec3(0.5,0.5,0),vec3(0.1,0.16,0.44),0.095));
    U(res,smin(seat,bk,0.05),16.0);
    vec3 lg=vec3(abs(a.x)-0.42,a.y-0.11,abs(a.z)-0.35); U(res,sdCyl(lg,0.022,0.11),22.0);
  } else U(res,sdBox(a-vec3(0,0.55,0),vec3(0.75,0.65,0.7)),1.0);
  /* plant */
  vec3 pt=p-vec3(3.7,0,-3.7);
  if(sdBox(pt-vec3(0,1.0,0),vec3(0.6,1.1,0.6))<0.1){
    U(res,sdCyl(pt-vec3(0,0.26,0),0.22+pt.y*0.08,0.26)-0.01,13.0);
    U(res,sdCap(pt,vec3(0,0.4,0),vec3(0.04,1.25,0),0.025),8.0);
    vec3 lf=pt-vec3(0,1.38,0);
    float d=sdEll(lf,vec3(0.45,0.55,0.45))+0.16*(noise3(lf*13.0)-0.35)+0.07*(noise3(lf*29.0)-0.5);
    U(res,d*0.5,17.0);
  } else U(res,sdBox(pt-vec3(0,1.0,0),vec3(0.6,1.1,0.6)),1.0);
  /* framed art */
  vec3 art=vec3(p.x+4.37,p.y-1.9,p.z+1.55);
  U(res,sdBox(art,vec3(0.025,0.52,0.9)),22.0); U(res,sdBox(art-vec3(0.012,0,0),vec3(0.025,0.48,0.86)),18.0);
  /* luxury chandelier rings */
  if(TIER>2.5){ vec3 ch=p-vec3(-0.1,2.78,-1.4); U(res,sdTorus(ch,0.55,0.014),19.0); U(res,sdTorus(ch-vec3(0,0.2,0),0.34,0.012),19.0); U(res,sdCyl(ch-vec3(0,0.5,0),0.006,0.32),22.0); }
  /* suitcase + contents + passports */
  if(uC.z>0.5){
    vec3 s=p-CASE;
    res=suitcase(s,res);
    res=contents(s,res);
    float n=uA.w;
    if(n>0.001){
      for(int i=0;i<6;i++){ float k=sat(n-float(i)); if(k<=0.0) break;
        float fi=float(i); vec3 q=p-vec3(0.0+fi*0.17+0.04, 0.648+(1.0-k*k)*0.65+fi*0.0015, -0.66+0.025*sin(fi*2.0));
        if(length(q)>0.3){ U(res,length(q)-0.2,1.0); continue; }
        q.xz=rot(-0.35+fi*0.14+(1.0-k)*3.0)*q.xz;
        U(res,sdRBox(q,vec3(0.065,0.012,0.092),0.007),49.0); }
    }
  }
  return res;
}
void surface(float id, vec3 p, vec3 n, inout vec3 alb, inout float rough, inout float metal, inout vec3 emi, inout float glass){
  int i=int(id+0.5);
  float grain=fbm(vec2(p.x*3.0+p.y*2.0,p.z*38.0+p.y*30.0));
  vec3 wood=TIER>2.5?vec3(0.09,0.045,0.025):TIER>1.5?vec3(0.12,0.06,0.03):TIER>0.5?vec3(0.5,0.34,0.19):vec3(0.3,0.17,0.085);
  if(i==2){
    if(TIER>2.5){ float v=fbm(p.xz*1.3+fbm(p.xz*2.6)*2.4); alb=mix(vec3(0.72,0.68,0.62),vec3(0.3,0.27,0.25),pow(1.0-abs(v-0.5)*2.0,14.0)); rough=0.07;
      vec2 g=abs(fract(p.xz/1.2)-0.5); if(max(g.x,g.y)>0.496) alb*=0.6; }
    else { vec2 q=vec2(p.x/0.19,p.z/1.5+hash(vec2(floor(p.x/0.19),1.0))); float h=hash(floor(q));
      alb=wood*(0.72+0.5*h)*(0.75+0.55*fbm(vec2(p.x*42.0+h*9.0,p.z*2.4))); rough=0.2+0.1*grain;
      if(abs(fract(q.x)-0.5)>0.487||abs(fract(q.y)-0.5)>0.497) alb*=0.35; }
  }
  else if(i==3){ alb=TIER>2.5?vec3(0.5,0.4,0.29):TIER>1.5?vec3(0.035,0.06,0.12):vec3(0.72,0.66,0.57); rough=0.85; alb*=0.95+0.1*noise(p.xy*40.0+p.z*31.0);
    if(abs(p.x)>4.3&&TIER>1.5){ float s=abs(fract(p.z/0.55)-0.5); if(s>0.485){ alb=vec3(0.75,0.55,0.26); metal=1.0; rough=0.3; } } }
  else if(i==4){ alb=vec3(0.8,0.77,0.72); rough=0.9; if(p.y>3.42&&p.y<3.49) emi=vec3(1.4,0.85,0.4)*(TIER>0.5?1.0:0.35); }
  else if(i==5){ alb=TIER>0.5&&TIER<1.5?vec3(0.7,0.68,0.64):vec3(0.035,0.032,0.03); rough=0.35; metal=0.5; }
  else if(i==6){ alb=TIER>1.5?vec3(0.75,0.62,0.45):vec3(0.86,0.83,0.77); rough=0.9; emi=alb*sunColor()*0.025*(0.7+0.3*sin(p.x*24.0)); }
  else if(i==7){ vec2 q=p.xz-vec2(0.1,-0.9); alb=TIER>1.5?vec3(0.02,0.035,0.085):vec3(0.55,0.49,0.4);
    float e=max(abs(q.x)-1.95,abs(q.y)-1.65); if(abs(e)<0.035||abs(e+0.12)<0.012) alb=vec3(0.55,0.38,0.16);
    alb*=0.78+0.44*noise(p.xz*75.0); rough=0.95; }
  else if(i==8){ alb=wood*(0.7+0.6*grain); rough=0.28; }
  else if(i==9){ alb=vec3(0.82,0.8,0.76)*(0.96+0.08*noise(p.xz*160.0)); rough=0.88; }
  else if(i==10){ alb=TIER>2.5?vec3(0.5,0.34,0.13):TIER>0.5&&TIER<1.5?vec3(0.12,0.3,0.34):vec3(0.022,0.045,0.11); alb*=0.82+0.36*noise(vec2(p.x*220.0,p.z*220.0+p.y*90.0)); rough=0.75; }
  else if(i==11){ alb=vec3(0.84,0.82,0.79); rough=0.8; }
  else if(i==12){ alb=TIER>2.5?vec3(0.42,0.28,0.14):TIER>1.5?vec3(0.016,0.03,0.075):TIER>0.5?vec3(0.55,0.47,0.37):vec3(0.36,0.27,0.19); alb*=0.85+0.3*noise(p.zy*190.0); rough=0.7; }
  else if(i==13){ alb=vec3(0.58,0.52,0.43)*(0.85+0.3*fbm(p.xz*9.0+p.y*7.0)); rough=0.6; }
  else if(i==14){ alb=vec3(0.8,0.7,0.52); rough=0.85; emi=vec3(1.9,1.15,0.52)*(TIER>0.5?1.0:0.28); }
  else if(i==15){ float v=fbm(p.xz*5.0+fbm(p.xz*11.0)*2.0); alb=mix(vec3(0.045,0.04,0.038),vec3(0.4,0.34,0.26),pow(1.0-abs(v-0.5)*2.0,18.0)); rough=0.09; }
  else if(i==16){ alb=TIER>2.5?vec3(0.62,0.55,0.44):TIER>1.5?vec3(0.35,0.13,0.05):vec3(0.45,0.4,0.31); alb*=0.8+0.4*noise(p.xy*120.0+p.z*97.0); rough=0.72; }
  else if(i==17){ alb=mix(vec3(0.015,0.07,0.018),vec3(0.12,0.24,0.045),noise3(p*17.0)); rough=0.55; }
  else if(i==18){ vec2 q=vec2(p.z+1.55,p.y-1.9); alb=mix(vec3(0.016,0.035,0.085),vec3(0.75,0.55,0.28),smoothstep(0.0,0.02,sin(q.x*3.0+fbm(q*3.0)*5.0)*0.18-q.y));
    if(length(q-vec2(0.35,0.18))<0.11) alb=vec3(0.85,0.75,0.55); rough=0.5; }
  else if(i==19){ alb=vec3(0.8,0.6,0.3); metal=1.0; rough=0.25; emi=vec3(2.6,1.7,0.8); }
  else if(i==20){ alb=TIER<0.5?vec3(0.02,0.038,0.095):vec3(0.2,0.09,0.035); alb*=0.8+0.4*noise(vec2(p.x*260.0,p.z*260.0+p.y*260.0)); rough=0.38; }
  else if(i==21){ vec2 q=(p.xz+p.y)*13.0; float d=abs(fract(q.x+q.y)-0.5); float e=abs(fract(q.x-q.y)-0.5); alb=vec3(0.55,0.42,0.25)*(min(d,e)<0.04?0.7:1.0); rough=0.65; }
  else if(i==22){ alb=vec3(0.83,0.62,0.31); metal=1.0; rough=0.24; }
  else if(i==23){ alb=vec3(0.24,0.12,0.045)*(0.75+0.5*noise(p.xz*190.0)); rough=0.45; }
  else if(i==31){ alb=vec3(0.68,0.49,0.23)*(0.65+0.7*noise(vec2(length(p.xz-CASE.xz)*260.0,atan(p.z-CASE.z,p.x-CASE.x)*14.0))); rough=0.8; }
  else if(i==32){ alb=vec3(0.02,0.025,0.025); rough=0.04; metal=0.7; }
  else if(i==34){ alb=vec3(0.8,0.76,0.68); rough=0.75; }
  else if(i==35){ alb=vec3(0.018)*(0.7+0.9*noise(p.xy*420.0+p.z*300.0)); rough=0.46; }
  else if(i==36){ alb=vec3(0.66,0.66,0.68); metal=1.0; rough=0.25; }
  else if(i==37){ alb=vec3(0.05,0.09,0.18); metal=1.0; rough=0.025; }
  else if(i==38){ alb=vec3(0.75,0.38,0.18); metal=0.55; rough=0.1; }
  else if(i==39){ float a=atan(p.z-CASE.z,p.x-CASE.x); alb=mix(vec3(0.75,0.07,0.04),vec3(0.8,0.77,0.7),step(0.0,sin(a*9.0+p.y*22.0))); rough=0.25; }
  else if(i>=40&&i<=47){ vec3 c[8]=vec3[8](vec3(0.72,0.42,0.4),vec3(0.8,0.77,0.7),vec3(0.06,0.24,0.36),vec3(0.75,0.5,0.12),vec3(0.28,0.045,0.07),vec3(0.07,0.19,0.1),vec3(0.2,0.22,0.25),vec3(0.35,0.13,0.05));
    alb=c[i-40]*(0.82+0.36*noise(p.xz*300.0+p.y*170.0)); rough=0.85; }
  else if(i==48){ vec2 q=p.xz-vec2(2.32,-0.19); alb=mix(vec3(0.04,0.2,0.32),vec3(0.8,0.5,0.22),sat(q.y*5.0+0.5+0.2*fbm(q*20.0))); if(abs(q.y+0.1)<0.018&&abs(q.x)<0.1) alb=vec3(0.85); rough=0.2; }
  else if(i==49){ alb=vec3(0.015,0.03,0.085); rough=0.4; vec2 q=p.xz; float g=fract((q.x-0.04)/0.17); if(abs(g-0.0)<0.12||g>0.88){ float d=length(vec2((g>0.5?g-1.0:g)*0.17, q.y+0.66)); if(abs(d-0.016)<0.004){ alb=vec3(0.8,0.6,0.28); metal=1.0; } } }
  else { alb=vec3(0.3); }
}
vec3 ambient(vec3 p, vec3 n){
  float win=1.0/(1.0+0.09*max(p.z+4.5,0.0)*max(p.z+4.5,0.0));
  vec3 sky=TIER>2.5?vec3(0.75,0.46,0.4):TIER>1.5?vec3(0.8,0.68,0.58):vec3(0.74,0.82,0.96);
  float toWin=sat(0.45-0.55*n.z);
  vec3 c=sky*(0.2+0.95*win*toWin+0.14*sat(n.y));
  c+=vec3(0.34,0.22,0.12)*sat(0.55-0.45*n.y);
  return c*(p.z<-4.75?1.8:1.0);
}
vec3 lamp(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal,vec3 lp,vec3 col){
  vec3 d=lp-p; float r2=dot(d,d); return shadeLight(n,v,d/sqrt(r2),col/(0.25+r2),alb,rough,metal);
}
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  float k=TIER>0.5?1.0:0.28;
  vec3 c=lamp(p,n,v,alb,rough,metal,vec3(-1.28,1.02,0.15),vec3(2.3,1.3,0.55)*k)
        +lamp(p,n,v,alb,rough,metal,vec3(-1.28,1.02,-3.2),vec3(2.3,1.3,0.55)*k);
  c+=lamp(p,n,v,alb,rough,metal,vec3(1.6,2.9,1.3),TIER>2.5?vec3(4.6,3.2,2.0):vec3(2.7,2.4,2.1));
  if(TIER>2.5) c+=lamp(p,n,v,alb,rough,metal,vec3(-0.1,2.7,-1.4),vec3(2.4,1.6,0.8));
  return c;
}
vec3 envLight(vec3 p,vec3 rd,float rough){
  vec3 room=mix(vec3(0.16,0.11,0.075),vec3(0.52,0.46,0.38),sat(rd.y*0.8+0.4));
  vec3 win=skyCol(normalize(vec3(rd.x,abs(rd.y)*0.5+0.05,rd.z)));
  float w=smoothstep(0.35+rough*0.3,0.85-rough*0.2,-rd.z)*smoothstep(0.75,0.15,abs(rd.y));
  float soft=pow(sat(dot(rd,normalize(vec3(0.5,0.75,0.45)))),12.0);
  return mix(room,win*1.1,w)+vec3(1.6,1.4,1.15)*soft;
}
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ return c; }
/* sun shafts through the window */
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  float tmax=min(depth,8.0), acc=0.0; vec3 L=sunDir(); float off=hash(gl_FragCoord.xy+fract(uTime));
  for(int i=0;i<18;i++){ float t=(float(i)+off)/18.0*tmax; vec3 p=ro+rd*t;
    float s=(-4.6-p.z)/L.z; if(s<0.0) continue; vec3 w=p+L*s;
    if(abs(w.x)<3.2&&w.y>0.35&&w.y<3.1&&abs(mod(w.x+0.8,1.6)-0.8)>0.05) acc+=0.6+0.8*noise3(p*2.2+vec3(0,uTime*0.08,0)); }
  return col+sunColor()*acc/18.0*tmax*0.0042*(0.6+1.4*pow(sat(dot(rd,L)),4.0));
}
`};
