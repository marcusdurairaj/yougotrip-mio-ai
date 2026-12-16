/* Departure: luggage loading and the drive to the airport.
   uA = (road distance, boot lid open 0..1, luggage progress 0..1, at hotel porch 1|0)
   uB = (airport approach 0..1, speed 0..1) */
MioScenes.road = {
  defines:{STEPS:130,SHADOW_STEPS:28,FAR:'160.0',NEAR:'0.1',HITEPS:'0.0007',SCALE:'1.2',SHADOW_FAR:'20.0'},
  glsl:`
vec3 sunDir(){ return normalize(vec3(0.55,0.3,0.78)); }
vec3 sunColor(){ return vec3(6.4,3.6,1.8); }
vec3 skyCol(vec3 rd){ float y=max(rd.y,0.0); vec3 c=mix(vec3(1.25,0.62,0.36),vec3(0.07,0.15,0.4),pow(sat(y*2.2),0.55));
  float cl=fbm(rd.xz/(y+0.13)*1.5+vec2(uTime*0.01,0)); c=mix(c,vec3(1.5,0.75,0.5),smoothstep(0.52,0.88,cl)*sat(y*7.0)*0.85);
  float s=sat(dot(rd,sunDir())); c+=sunColor()*(pow(s,1200.0)*3.0+pow(s,16.0)*0.09); return c; }
vec3 background(vec3 ro,vec3 rd){
  float a=atan(rd.x,rd.z); float ridge=0.025+0.07*fbm(vec2(a*4.0+uA.x*0.0006,2.0));
  if(rd.y<ridge) return mix(vec3(0.03,0.04,0.055),vec3(0.75,0.4,0.3),0.45);
  return skyCol(rd); }
/* sedan, nose toward +x, wheels on y=0 */
vec2 car(vec3 p,vec2 res){
  float bb=sdBox(p-vec3(-0.1,0.95,0),vec3(2.75,1.25,1.25)); if(bb>0.2){ U(res,bb,1.0); return res; }
  float low=sdRBox(p-vec3(0,0.68,0),vec3(2.38,0.31,0.92),0.27);
  low=smin(low,sdEll(p-vec3(0.2,0.8,0),vec3(2.15,0.26,0.9)),0.18);
  vec3 w=p; w.x=abs(w.x)-1.48; w.y-=0.37; w.z=abs(w.z);
  low=max(low,-max(length(w.xy)-0.47,0.5-w.z));
  /* boot opening */
  float boot=sdBox(p-vec3(-1.88,1.0,0),vec3(0.42,0.33,0.72)); low=max(low,-boot);
  U(res,low,2.0);
  U(res,sdBox(p-vec3(-1.88,0.66,0),vec3(0.42,0.02,0.72)),8.0);
  vec3 g=p-vec3(-0.22,1.13,0);
  float hy=p.y-0.98; float cab=max(max((p.x-1.12+hy*1.55)*0.54, -(p.x+1.52-hy*1.05)*0.69), max(hy-0.52+0.035*g.x*g.x, -hy));
  cab=max(cab,(abs(p.z)-0.86+hy*0.36)*0.94)+0.07; cab-=0.07;
  U(res,cab,3.0);
  U(res,max(cab-0.012,0.455-hy),2.0);
  U(res,max(cab-0.012,abs(p.x+0.28)-0.045),2.0);
  vec3 lid=p-vec3(-1.43,1.0,0); lid.xy=rot(uA.y*1.2)*lid.xy; U(res,sdRBox(lid-vec3(-0.45,0.01,0),vec3(0.46,0.035,0.73),0.03),2.0);
  U(res,sdRBox(vec3(p.x-2.33,p.y-0.73,abs(p.z)-0.58),vec3(0.055,0.045,0.22),0.03),6.0);
  U(res,sdRBox(vec3(p.x+2.34,p.y-0.8,abs(p.z)-0.56),vec3(0.05,0.04,0.25),0.025),7.0);
  U(res,sdRBox(p-vec3(2.34,0.55,0),vec3(0.05,0.09,0.4),0.04),8.0);
  U(res,sdRBox(vec3(p.x,p.y-0.45,abs(p.z)-0.9),vec3(0.95,0.035,0.035),0.02),5.0);
  U(res,sdEll(vec3(p.x-0.92,p.y-1.1,abs(p.z)-0.98),vec3(0.13,0.08,0.11)),2.0);
  /* wheels */
  vec3 t=vec3(w.x,w.y,w.z-0.83);
  float tyre=sdCyl(t.xzy,0.31,0.075)-0.065; tyre=max(tyre,-sdCyl((t-vec3(0,0,0.12)).xzy,0.265,0.08));
  U(res,tyre,4.0);
  float rim=sdTorus(t.xzy-vec3(0,0.09,0),0.265,0.016);
  float ang=atan(t.y,t.x)+uA.x/0.37*(p.x>0.0?1.0:1.0); float sec=6.28318/7.0; ang=mod(ang,sec)-sec*0.5; float r=length(t.xy);
  vec3 sp=vec3(cos(ang)*r,sin(ang)*r,t.z-0.07+r*0.06);
  rim=min(rim,sdBox(sp-vec3(0.14,0,0),vec3(0.125,0.017+0.016*r,0.016))-0.006);
  rim=min(rim,sdCyl((t-vec3(0,0,0.075)).xzy,0.055,0.028));
  U(res,rim*0.85,5.0);
  U(res,sdCyl((t-vec3(0,0,0.0)).xzy,0.22,0.02),8.0);
  return res;
}
vec2 luggage(vec3 p,vec2 res){
  if(uA.w<0.5) return res;
  float k=uA.z; vec3 a=vec3(-3.9,0.0,1.55), b=vec3(-1.88,0.68,0.0);
  float e=k*k*(3.0-2.0*k); vec3 c=mix(a,b,e); c.y+=sin(e*3.14159)*1.15;
  vec3 q=p-c-vec3(0,0.29,0); if(length(q)>0.75){ U(res,length(q)-0.6,1.0); return res; }
  q.xz=rot((1.0-e)*0.6+e*1.5708)*q.xz; q.xz*=1.0;
  float lie=e; q.y+=lie*0.13; q.yz=rot(lie*1.5708)*q.yz;
  U(res,sdRBox(q,vec3(0.24,0.29,0.13),0.06),9.0);
  vec3 s=q; s.x=abs(s.x)-0.11; U(res,sdRBox(s,vec3(0.022,0.295,0.137),0.008),10.0);
  U(res,max(sdTorus((q-vec3(0,0.29,0)).xzy,0.085,0.016),-(q.y-0.29)),10.0);
  U(res,sdSphere(vec3(abs(q.x)-0.17,q.y+0.31,abs(q.z)-0.07),0.035),4.0);
  return res;
}
vec2 map(vec3 p){
  vec2 res=vec2(p.y,20.0);
  float body=sin(uTime*13.0)*0.004*uB.y;
  res=car(p-vec3(0,body,0),res);
  res=luggage(p,res);
  float x=p.x+uA.x;
  if(uA.w>0.5){ /* hotel porch behind the car */
    U(res,sdBox(p-vec3(0,3.5,-5.6),vec3(14.0,3.5,0.3)),30.0);
    vec3 c=vec3(mod(p.x+2.0,4.0)-2.0,p.y,p.z+3.7); U(res,max(sdCyl(c-vec3(0,2.1,0),0.2,2.1),abs(p.x)-11.0),31.0);
    U(res,sdRBox(p-vec3(0,4.45,-4.0),vec3(12.0,0.25,1.7),0.04),32.0);
    U(res,sdBox(p-vec3(0,0.09,-4.4),vec3(13.0,0.09,1.1)),31.0);
    vec3 pl=vec3(mod(p.x,4.0)-2.0,p.y-0.65,p.z+4.1); U(res,max((sdSphere(pl,0.44)+0.14*(noise3(p*11.0)-0.45))*0.6,abs(p.x)-11.0),22.0);
    U(res,p.z+16.0-0.0+20.0*step(p.z,-6.0),22.0);
  } else {
    float cz=mod(x,9.0)-4.5;
    vec3 lp=vec3(cz,p.y,p.z+5.4);
    U(res,sdCyl(lp-vec3(0,2.4,0),0.065,2.4),23.0); U(res,sdCap(lp,vec3(0,4.75,0),vec3(0,4.85,0.8),0.045),23.0); U(res,sdRBox(lp-vec3(0,4.8,0.95),vec3(0.1,0.05,0.24),0.04),24.0);
    float tx=mod(x+3.0,5.5)-2.75, id=floor((x+3.0)/5.5);
    float tz=p.z+8.6+hash(vec2(id,1.0))*1.4;
    vec3 t=vec3(tx,p.y-2.5-hash(vec2(id,2.0))*0.7,tz);
    U(res,sdCyl(t+vec3(0,1.2,0),0.11,1.3),25.0);
    U(res,(sdEll(t,vec3(1.45,1.15,1.3))+0.65*(noise3(vec3(x,p.y,p.z)*2.1)-0.45)+0.25*(noise3(vec3(x,p.y,p.z)*6.5)-0.5))*0.5,22.0);
    float fx=mod(x,2.4)-1.2; U(res,sdBox(vec3(p.x*0.0+fx,p.y-0.55,p.z+4.6),vec3(0.05,0.5,0.05)),23.0);
    U(res,sdBox(vec3(0,p.y-0.85,p.z+4.55),vec3(1.0,0.12,0.03)),26.0);
    U(res,sdBox(vec3(0,p.y-0.2,p.z-5.6),vec3(1.0,0.2,0.2)),21.0);
    float far=(1.0-uB.x)*75.0;
    vec3 a=p-vec3(36.0+far,0,-17.0);
    float bb=sdBox(a-vec3(0,8,0),vec3(18,9,14));
    if(bb<2.0){
      float hall=sdRBox(a-vec3(4,3.3,-3),vec3(12.0,3.2,6.0),0.3); U(res,hall,27.0);
      float roof=sdBox(a-vec3(4,6.9+0.9*sin(a.x*0.27),-2.5),vec3(13.5,0.22,7.2))*0.8; U(res,roof,28.0);
      U(res,sdCyl(a-vec3(-11,6.0,-2),0.7-a.y*0.025,6.0),28.0); U(res,sdCyl(a-vec3(-11,12.8,-2),1.55+(a.y-12.8)*0.45,0.8),27.0); U(res,sdCyl(a-vec3(-11,13.8,-2),1.7,0.16),28.0);
    } else U(res,bb,28.0);
  }
  return res;
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  int i=int(id+0.5); float x=p.x+uA.x;
  if(i==2){ alb=vec3(0.012,0.025,0.075); rough=0.13; metal=0.55; }
  else if(i==3){ alb=vec3(0.015,0.025,0.035); rough=0.03; metal=0.65; }
  else if(i==4){ alb=vec3(0.011); rough=0.6; }
  else if(i==5){ alb=vec3(0.86,0.7,0.45); metal=1.0; rough=0.2; }
  else if(i==6){ alb=vec3(0.9); rough=0.1; emi=vec3(5.0,4.4,3.2); }
  else if(i==7){ alb=vec3(0.3,0.01,0.005); rough=0.15; emi=vec3(3.4,0.12,0.05); }
  else if(i==8){ alb=vec3(0.02); rough=0.55; }
  else if(i==9){ alb=vec3(0.62,0.46,0.24); metal=0.75; rough=0.3; }
  else if(i==10){ alb=vec3(0.09,0.045,0.022); rough=0.5; }
  else if(i==20){
    if(uA.w>0.5){ vec2 g=p.xz/0.65; alb=vec3(0.2,0.16,0.125)*(0.75+0.45*hash(floor(g))+0.35*fbm(p.xz*6.0)); rough=0.2; vec2 e=abs(fract(g)-0.5); if(max(e.x,e.y)>0.48) alb*=0.5; if(p.z>3.6){ alb=vec3(0.025,0.027,0.032); rough=0.4; } }
    else { float asphalt=noise(vec2(x*28.0,p.z*28.0)); alb=vec3(0.032,0.033,0.037)*(0.75+0.5*asphalt); rough=0.19+0.3*smoothstep(0.35,0.65,fbm(vec2(x,p.z)*0.5));
      float az=abs(p.z); if(abs(az-3.7)<0.07){ alb=vec3(0.7,0.68,0.62); rough=0.4; }
      if((abs(p.z-1.75)<0.065||abs(p.z+1.75)<0.065)&&fract(x/6.0)<0.45){ alb=vec3(0.72,0.7,0.64); rough=0.4; }
      if(az>4.35){ alb=mix(vec3(0.03,0.07,0.015),vec3(0.1,0.12,0.035),noise(vec2(x,p.z)*3.0))*(0.6+noise(vec2(x,p.z)*17.0)); rough=0.95; } } }
  else if(i==21){ alb=vec3(0.25,0.23,0.2); rough=0.8; }
  else if(i==22){ alb=mix(vec3(0.008,0.032,0.012),vec3(0.07,0.14,0.025),noise3(vec3(uA.w>0.5?p.x:x,p.y,p.z)*4.5)); rough=0.8; }
  else if(i==23){ alb=vec3(0.16,0.17,0.19); metal=0.8; rough=0.35; }
  else if(i==24){ alb=vec3(0.8); emi=n.y<0.2?vec3(8.0,5.0,2.2):vec3(0.4); }
  else if(i==25){ alb=vec3(0.07,0.045,0.03); rough=0.9; }
  else if(i==26){ alb=vec3(0.5,0.52,0.55); metal=0.9; rough=0.35; }
  else if(i==27){ alb=vec3(0.04,0.07,0.1); metal=0.7; rough=0.08; float fx=abs(fract(x*0.0+(p.x)*0.8)-0.5), fy=fract(p.y*0.75); if(fx<0.43&&fy>0.12) emi=vec3(1.9,1.35,0.72)*(0.45+0.55*hash(floor(vec2(p.x*0.8,p.y*0.75)))); }
  else if(i==28){ alb=vec3(0.75,0.74,0.72); rough=0.35; metal=0.3; }
  else if(i==30){ alb=vec3(0.42,0.32,0.22)*(0.9+0.2*noise(p.xy*21.0)); rough=0.7; float c=abs(mod(p.x,4.0)-2.0); if(c>0.55&&p.y>0.6&&p.y<3.6){ alb=vec3(0.03,0.03,0.04); rough=0.06; emi=vec3(1.8,1.05,0.42)*(0.5+0.5*noise(p.xy*1.7)); if(abs(c-1.28)<0.025||abs(p.y-2.6)<0.025) emi*=0.05; } }
  else if(i==31){ float v=fbm(p.xy*2.4+fbm(p.zx*3.0)*2.0); alb=mix(vec3(0.62,0.53,0.42),vec3(0.3,0.24,0.18),pow(1.0-abs(v-0.5)*2.0,10.0)); rough=0.22; }
  else if(i==32){ alb=vec3(0.018,0.027,0.055); rough=0.3; if(n.y<-0.7&&length(fract(p.xz/1.0)-0.5)<0.07) emi=vec3(6.0,3.8,1.7); }
}
vec3 ambient(vec3 p,vec3 n){ return mix(vec3(0.18,0.13,0.1),vec3(0.42,0.46,0.75),n.y*0.5+0.5)+vec3(0.18,0.08,0.05)*sat(n.z); }
vec3 pt(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal,vec3 lp,vec3 col){ vec3 d=lp-p; float r2=dot(d,d); return shadeLight(n,v,d/sqrt(r2),col/(0.5+r2),alb,rough,metal); }
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  vec3 c=vec3(0);
  if(uA.w>0.5){ c+=pt(p,n,v,alb,rough,metal,vec3(-2.5,4.0,-3.0),vec3(11.0,6.5,3.0))+pt(p,n,v,alb,rough,metal,vec3(2.5,4.0,-3.0),vec3(11.0,6.5,3.0))+pt(p,n,v,alb,rough,metal,vec3(-4.0,2.6,2.8),vec3(5.0,5.0,6.5)); }
  else { float off=mod(p.x+uA.x,9.0)-4.5; c+=pt(p,n,v,alb,rough,metal,vec3(p.x-off,4.7,-4.4),vec3(13.0,7.5,3.0));
    if(p.x>2.4){ float d=p.x-2.3; float cone=exp(-pow(p.z/(0.45+d*0.22),2.0))*sat(1.0-p.y*1.4); c+=alb*vec3(3.4,3.0,2.2)*cone/(1.0+d*d*0.09); } }
  return c;
}
vec3 envLight(vec3 p,vec3 rd,float rough){
  vec3 c=rd.y>0.0?skyCol(normalize(vec3(rd.x,rd.y+rough*0.4,rd.z))):mix(vec3(0.16,0.11,0.09),vec3(0.025,0.025,0.03),sat(-rd.y*3.0));
  float streak=smoothstep(0.035,0.0,abs(rd.y-0.38))*smoothstep(0.2,1.0,sin((rd.x+(p.x+uA.x)*0.11)*7.0)); c+=vec3(2.5,1.6,0.8)*streak*(1.0-rough*2.0);
  if(uA.w>0.5&&rd.z<-0.3&&rd.y<0.45) c=mix(c,vec3(0.75,0.45,0.22),smoothstep(0.1,0.7,sin(rd.x*14.0))*0.6+0.2);
  return c; }
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ vec3 hz=vec3(0.85,0.45,0.32)+sunColor()*pow(sat(dot(rd,sunDir())),5.0)*0.08; return mix(c,hz,sat(1.0-exp(-max(t-8.0,0.0)*0.0085))); }
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  for(int i=0;i<2;i++){ vec3 c=vec3(2.45,0.73,i==0?-0.58:0.58); vec3 oc=c-ro; float t=dot(oc,rd); if(t>0.0&&t<depth+0.4){ float d=length(oc-rd*t); col+=vec3(1.0,0.85,0.6)*exp(-d*9.0)*0.22*(1.0-uA.w*0.7); } }
  return col; }
`};
