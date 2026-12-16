/* Hotel entrance at dusk. uA = (door open 0..1, -, -, -) */
MioScenes.entrance = {
  defines:{STEPS:120,SHADOW_STEPS:28,FAR:'80.0',NEAR:'0.05',SCALE:'1.2',SHADOW_FAR:'20.0'},
  glsl:`
vec3 sunDir(){ return normalize(vec3(-0.7,0.22,0.68)); }
vec3 sunColor(){ return vec3(2.4,1.15,0.55); }
vec3 skyCol(vec3 rd){ float y=max(rd.y,0.0); vec3 c=mix(vec3(0.7,0.3,0.2),vec3(0.015,0.032,0.105),pow(sat(y*2.1),0.5));
  float cl=fbm(rd.xz/(y+0.15)*1.6+uTime*0.008); c=mix(c,vec3(0.5,0.2,0.2),smoothstep(0.55,0.9,cl)*sat(y*6.0)*0.7); return c; }
vec3 background(vec3 ro,vec3 rd){ return rd.y<0.0?vec3(0.05,0.035,0.035):skyCol(rd); }
vec2 map(vec3 p){
  vec2 res=vec2(p.y,2.0);
  /* steps */
  U(res,sdBox(p-vec3(0,0.075,-0.7),vec3(4.2,0.075,1.5)),3.0);
  U(res,sdBox(p-vec3(0,0.19,-1.2),vec3(3.8,0.06,1.2)),3.0);
  /* facade with doorway */
  float wall=sdBox(p-vec3(0,5.5,-2.7),vec3(13.0,5.5,0.35));
  wall=max(wall,-sdBox(p-vec3(0,2.0,-2.7),vec3(1.7,1.85,1.0)));
  vec3 wq=vec3(mod(p.x+1.2,2.4)-1.2,mod(p.y-0.5,2.3)-1.15,p.z+2.35);
  if(p.y>5.1&&p.y<10.0&&abs(p.x)<12.0) wall=max(wall,-sdBox(wq,vec3(0.72,0.78,0.22)));
  U(res,wall,4.0);
  U(res,sdBox(p-vec3(0,7.5,-2.82),vec3(12.0,2.5,0.04)),5.0);
  /* lobby */
  U(res,sdBox(p-vec3(0,2.5,-10.0),vec3(6.0,2.6,0.2)),6.0);
  U(res,sdBox(vec3(abs(p.x)-5.2,p.y-2.5,p.z+6.5),vec3(0.2,2.6,3.5)),6.0);
  U(res,sdBox(p-vec3(0,4.65,-6.5),vec3(5.4,0.2,3.6)),15.0);
  U(res,sdBox(p-vec3(0,0.12,-6.2),vec3(5.2,0.13,3.9)),7.0);
  vec3 dk=p-vec3(0,0.8,-8.6); U(res,sdRBox(dk,vec3(1.6,0.55,0.45),0.08),8.0); U(res,sdRBox(dk-vec3(0,0.6,0),vec3(1.7,0.05,0.52),0.02),7.0);
  vec3 ch=p-vec3(0,3.5,-6.4); U(res,sdTorus(ch,0.85,0.025),9.0); U(res,sdTorus(ch-vec3(0,0.28,0),0.55,0.022),9.0); U(res,sdTorus(ch+vec3(0,0.25,0),0.32,0.02),9.0);
  vec3 lc=vec3(abs(p.x)-3.3,p.y-2.4,p.z+7.5); U(res,sdCyl(lc,0.24,2.3),7.0);
  /* revolving-height glass doors in brass frames, swing inward */
  for(int s=0;s<2;s++){ float sg=s==0?-1.0:1.0; vec3 q=p-vec3(sg*1.68,2.0,-2.55); q.x*=-sg; q.xz=rot(uA.x*1.65)*q.xz; q.x-=0.83;
    float frame=max(sdBox(q,vec3(0.83,1.84,0.035)),-sdBox(q,vec3(0.74,1.74,0.2)));
    U(res,frame,9.0); U(res,sdBox(q,vec3(0.75,1.75,0.006)),10.0);
    U(res,sdCap(q,vec3(0.6,-0.35,0.085),vec3(0.6,0.35,0.085),0.025),9.0); }
  U(res,max(sdBox(p-vec3(0,2.05,-2.32),vec3(1.84,1.99,0.06)),-sdBox(p-vec3(0,2.0,-2.32),vec3(1.71,1.86,0.3))),9.0);
  /* canopy and columns */
  U(res,sdRBox(p-vec3(0,4.55,-0.7),vec3(4.7,0.27,1.9),0.05),11.0);
  U(res,sdBox(p-vec3(0,4.34,1.14),vec3(4.55,0.035,0.035)),9.0);
  vec3 c=vec3(abs(p.x)-3.45,p.y,p.z-0.35);
  float col=sdCyl(c-vec3(0,2.3,0),0.25-0.012*abs(sin(atan(c.z,c.x)*9.0)),2.1);
  col=min(col,sdBox(c-vec3(0,0.37,0),vec3(0.36,0.14,0.36))); col=min(col,sdBox(c-vec3(0,4.2,0),vec3(0.34,0.09,0.34)));
  U(res,col*0.9,3.0);
  /* lanterns, planters, topiary */
  vec3 ln=vec3(abs(p.x)-2.25,p.y-2.45,p.z+2.25); U(res,sdRBox(ln,vec3(0.09,0.28,0.09),0.03),12.0); U(res,sdBox(ln-vec3(0,0.31,0),vec3(0.13,0.025,0.13)),9.0); U(res,sdBox(ln+vec3(0,0.31,0),vec3(0.13,0.025,0.13)),9.0);
  vec3 pl=vec3(abs(p.x)-2.65,p.y,p.z+0.2);
  if(sdBox(pl-vec3(0,1.3,0),vec3(0.55,1.35,0.55))<0.15){
    U(res,sdRBox(pl-vec3(0,0.6,0),vec3(0.34,0.35,0.34),0.04),13.0);
    float b=sdSphere(pl-vec3(0,1.25,0),0.36); b=min(b,sdSphere(pl-vec3(0,1.82,0),0.27)); b=min(b,sdSphere(pl-vec3(0,2.25,0),0.17));
    U(res,(b+0.09*(noise3(p*15.0)-0.45))*0.6,14.0); U(res,sdCyl(pl-vec3(0,1.6,0),0.03,0.65),13.0);
  } else U(res,sdBox(pl-vec3(0,1.3,0),vec3(0.55,1.35,0.55)),13.0);
  /* hedges and path lights */
  vec3 hd=vec3(abs(p.x)-7.6,p.y-0.5,p.z+0.8); U(res,(sdRBox(hd,vec3(2.6,0.5,0.55),0.25)+0.11*(noise3(p*8.0)-0.45))*0.6,14.0);
  vec3 bl=vec3(abs(p.x)-2.15,p.y-0.33,mod(p.z,1.8)-0.9); if(p.z>1.2&&p.z<10.0){ U(res,sdCyl(bl,0.045,0.33),13.0); U(res,sdSphere(bl-vec3(0,0.37,0),0.065),12.0); } else U(res,max(sdBox(p-vec3(0,0.4,5.6),vec3(2.4,0.5,4.4)),0.12),13.0);
  return res;
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  int i=int(id+0.5);
  if(i==2){ vec2 g=p.xz/0.9; alb=vec3(0.055,0.05,0.055)*(0.75+0.5*hash(floor(g))+0.4*fbm(p.xz*5.0)); rough=0.12+0.3*smoothstep(0.4,0.65,fbm(p.xz*0.7)); vec2 e=abs(fract(g)-0.5); if(max(e.x,e.y)>0.49) alb*=0.4;
    if(abs(p.x)<1.35&&p.z>0.0){ alb=vec3(0.012,0.022,0.07)*(0.7+0.6*noise(p.xz*160.0)); rough=0.9; if(abs(abs(p.x)-1.22)<0.045){ alb=vec3(0.75,0.52,0.2); metal=1.0; rough=0.4; } } }
  else if(i==3){ float v=fbm(vec2(p.x*2.0+p.y,p.z*2.0+p.y*0.7)+fbm(p.xy*3.0)*2.0); alb=mix(vec3(0.6,0.52,0.42),vec3(0.3,0.25,0.2),pow(1.0-abs(v-0.5)*2.0,10.0)); rough=0.25;
    if(abs(p.x)<1.35&&n.y>0.8){ alb=vec3(0.012,0.022,0.07); rough=0.9; } }
  else if(i==4){ alb=vec3(0.5,0.4,0.29)*(0.9+0.2*noise(p.xy*23.0)); rough=0.75; vec2 g=vec2(p.x/1.2+0.5*floor(p.y/0.55),p.y/0.55); vec2 e=abs(fract(g)-0.5); if(p.y<4.6&&(e.y>0.48||e.x>0.492)) alb*=0.6; }
  else if(i==5){ vec2 g=floor(vec2((p.x+1.2)/2.4,(p.y-0.5)/2.3)); float h=hash(g); alb=vec3(0.015,0.02,0.04); rough=0.06;
    if(h>0.42){ float curtain=0.6+0.4*abs(sin(p.x*17.0))*step(0.35,abs(fract((p.x+1.2)/2.4)-0.5)+0.1); emi=vec3(2.1,1.2,0.48)*(0.25+0.6*h)*curtain; }
    if(abs(mod(p.x+1.2,2.4)-1.2)<0.03) emi*=0.1; }
  else if(i==6){ alb=vec3(0.3,0.16,0.075)*(0.7+0.6*fbm(vec2((p.x+p.z)*14.0,p.y*0.8))); rough=0.35; float s=abs(fract((p.x+p.z)/0.8)-0.5); if(s>0.47) emi=vec3(1.9,1.05,0.4);
    if(p.z<-9.7&&abs(p.x)<1.7&&p.y>2.0&&p.y<3.7){ alb=vec3(0.02,0.035,0.09); emi=vec3(0); vec2 q=vec2(p.x,p.y-2.85); if(abs(length(q)-0.5)<0.025) emi=vec3(3.0,2.0,0.8); } }
  else if(i==7){ float v=fbm(p.xz*1.4+fbm(p.xz*3.0)*2.3); alb=mix(vec3(0.7,0.62,0.5),vec3(0.28,0.2,0.13),pow(1.0-abs(v-0.5)*2.0,12.0)); rough=0.09; }
  else if(i==8){ alb=vec3(0.12,0.055,0.025); rough=0.3; if(abs(fract(p.x/0.22)-0.5)<0.07){ emi=vec3(1.4,0.75,0.28)*step(p.y,1.15); } }
  else if(i==9){ alb=vec3(0.85,0.62,0.29); metal=1.0; rough=0.25; if(length(p-vec3(0,3.5,-6.4))<1.05) emi=vec3(7.0,4.4,1.9); }
  else if(i==10){ alb=vec3(0.93,0.95,0.97); glass=1.0; }
  else if(i==11){ alb=vec3(0.018,0.026,0.052); rough=0.3; metal=0.4; if(n.y<-0.8){ vec2 g=fract(p.xz/0.85)-0.5; if(length(g)<0.07) emi=vec3(6.0,3.9,1.8); else alb=vec3(0.2,0.11,0.05); } }
  else if(i==12){ alb=vec3(0.8,0.5,0.2); emi=vec3(5.5,2.9,0.95); }
  else if(i==13){ alb=vec3(0.025,0.025,0.03); rough=0.3; metal=0.5; }
  else if(i==14){ alb=mix(vec3(0.008,0.035,0.012),vec3(0.055,0.13,0.028),noise3(p*21.0)); rough=0.7; }
  else if(i==15){ alb=vec3(0.65,0.52,0.36); rough=0.8; emi=vec3(0.3,0.18,0.08); }
}
vec3 ambient(vec3 p,vec3 n){ vec3 c=mix(vec3(0.14,0.1,0.1),vec3(0.2,0.27,0.52),n.y*0.5+0.5)+vec3(0.14,0.06,0.04)*sat(n.z);
  if(p.z<-2.9) c=vec3(0.75,0.48,0.25)*(0.75+0.25*n.y); return c; }
vec3 pt(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal,vec3 lp,vec3 col){ vec3 d=lp-p; float r2=dot(d,d); return shadeLight(n,v,d/sqrt(r2),col/(0.35+r2),alb,rough,metal); }
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  vec3 m=vec3(abs(p.x),p.y,p.z), mn=vec3(p.x<0.0?-n.x:n.x,n.yz), mv=vec3(p.x<0.0?-v.x:v.x,v.yz);
  vec3 c=pt(m,mn,mv,alb,rough,metal,vec3(2.2,2.5,-1.95),vec3(2.6,1.35,0.45));
  c+=pt(m,mn,mv,alb,rough,metal,vec3(1.8,4.0,0.2),vec3(5.0,3.2,1.5));
  c+=pt(m,mn,mv,alb,rough,metal,vec3(3.9,0.25,1.15),vec3(2.4,1.4,0.55));
  c+=pt(p,n,v,alb,rough,metal,vec3(0,3.0,-6.0),p.z<-2.7?vec3(9.0,6.0,3.0):vec3(0));
  c+=pt(p,n,v,alb,rough,metal,vec3(0,1.8,-3.2),vec3(3.5,2.2,1.0)*(0.25+uA.x));
  return c;
}
vec3 envLight(vec3 p,vec3 rd,float rough){ if(p.z<-2.8) return mix(vec3(0.4,0.22,0.1),vec3(1.3,0.85,0.4),sat(rd.y+0.3));
  vec3 c=skyCol(normalize(vec3(rd.x,abs(rd.y)+rough*0.4,rd.z))); if(rd.z<-0.4&&rd.y<0.4) c+=vec3(0.5,0.28,0.12); return c; }
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ return mix(c,vec3(0.17,0.1,0.14),sat(1.0-exp(-max(t-14.0,0.0)*0.012))); }
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  for(int i=0;i<2;i++){ vec3 c=vec3(i==0?-2.25:2.25,2.45,-2.2); vec3 oc=c-ro; float t=dot(oc,rd); if(t>0.0&&t<depth+0.3){ float d=length(oc-rd*t); col+=vec3(1.0,0.55,0.2)*exp(-d*7.0)*0.3; } }
  return col;
}
`};
