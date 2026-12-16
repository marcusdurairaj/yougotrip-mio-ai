/* International airport: check-in baggage belt and boarding gate.
   uA = (belt distance, -, -, -) */
MioScenes.terminal = {
  defines:{STEPS:130,SHADOW_STEPS:28,FAR:'180.0',NEAR:'0.1',HITEPS:'0.0007',SCALE:'1.2',SHADOW_FAR:'30.0'},
  glsl:`
vec3 sunDir(){ return normalize(vec3(0.35,0.42,-0.84)); }
vec3 sunColor(){ return vec3(6.0,4.4,2.8); }
vec3 skyCol(vec3 rd){ float y=max(rd.y,0.0); vec3 c=mix(vec3(1.25,0.92,0.7),vec3(0.14,0.3,0.7),pow(sat(y*2.4),0.6));
  float cl=fbm(rd.xz/(y+0.12)*1.5+vec2(uTime*0.008,0)); c=mix(c,vec3(1.6,1.25,1.0),smoothstep(0.5,0.86,cl)*sat(y*8.0)*0.85);
  float s=sat(dot(rd,sunDir())); c+=sunColor()*(pow(s,1200.0)*2.0+pow(s,20.0)*0.08); return c; }
vec3 background(vec3 ro,vec3 rd){ if(rd.y<0.02){ float a=atan(rd.x,-rd.z); return mix(vec3(0.15,0.16,0.18),vec3(0.9,0.7,0.55),0.5)*(0.8+0.4*noise(vec2(a*60.0,3.0))); } return skyCol(rd); }
vec2 map(vec3 p){
  vec2 res=vec2(sdBox(p-vec3(0,-0.5,2.0),vec3(30.0,0.5,14.0)),2.0);
  U(res,p.y+4.0,20.0);
  /* glass curtain wall at z=-12 */
  vec3 m=vec3(mod(p.x+1.7,3.4)-1.7,p.y,p.z+12.0);
  if(abs(p.x)<30.0){ U(res,sdBox(m-vec3(0,4.0,0),vec3(0.055,4.2,0.14)),3.0);
    U(res,sdBox(vec3(0,p.y-2.9,p.z+12.0),vec3(30.0,0.04,0.09)),3.0); U(res,sdBox(vec3(0,p.y-5.7,p.z+12.0),vec3(30.0,0.04,0.09)),3.0); U(res,sdBox(vec3(0,p.y-0.1,p.z+12.0),vec3(30.0,0.12,0.2)),3.0); }
  /* wave roof with ribs */
  float wave=7.6+0.55*sin(p.x*0.28)+0.06*p.z;
  float roof=max(abs(p.y-wave-0.35)-0.16,abs(p.z+0.5)-13.0)*0.8; U(res,roof,4.0);
  float rz=mod(p.z,2.2)-1.1; U(res,max(max(abs(p.y-wave-0.05)-0.17,abs(rz)-0.09),abs(p.z+1.0)-12.0)*0.8,5.0);
  /* columns */
  vec3 c=vec3(mod(p.x,10.2)-5.1,p.y,p.z+8.4); U(res,max(sdCyl(c-vec3(0,4.2,0),0.17+0.012*c.y,4.2),abs(p.x)-26.0),6.0);
  /* baggage belt */
  vec3 b=p-vec3(0,0,-1.6);
  if(sdBox(b-vec3(0,1.0,0),vec3(12.0,1.2,1.0))<0.2){
    U(res,sdBox(b-vec3(0,0.42,0),vec3(11.0,0.12,0.48)),7.0);
    vec3 r=b; r.z=abs(r.z); U(res,sdRBox(r-vec3(0,0.5,0.55),vec3(11.0,0.11,0.07),0.035),8.0);
    U(res,sdBox(vec3(mod(b.x,2.4)-1.2,b.y-0.15,abs(b.z)-0.42),vec3(0.07,0.18,0.06)),8.0);
    float bx=uA.x;
    vec3 q=b-vec3(bx,0.78,0.0);
    if(length(q)<0.9){ U(res,sdRBox(q,vec3(0.5,0.24,0.34),0.085),9.0); vec3 s=q; s.x=abs(s.x)-0.24; U(res,sdRBox(s,vec3(0.034,0.248,0.348),0.008),10.0);
      U(res,max(sdTorus((q-vec3(0,0.0,0.34)),0.11,0.018),-(q.z-0.34)),10.0); U(res,sdBox(q-vec3(0.38,0.252,0.05),vec3(0.055,0.004,0.1)),11.0);
      vec3 k=vec3(abs(q.x)-0.46,q.y,abs(q.z)-0.29); U(res,sdSphere(k,0.06),8.0); }
    else U(res,length(q)-0.75,1.0);
    for(int i=0;i<2;i++){ float ox=bx+(i==0?-3.7:4.3); vec3 o=b-vec3(ox,0.8,0.02*float(i)); o.xz=rot(0.12-0.25*float(i))*o.xz; U(res,sdRBox(o,i==0?vec3(0.3,0.26,0.24):vec3(0.44,0.2,0.3),0.1),i==0?12.0:13.0); }
    /* scanner arch */
    vec3 s=b-vec3(6.4,1.0,0); U(res,max(sdRBox(s,vec3(0.75,0.95,0.82),0.1),-sdBox(s+vec3(0,0.12,0),vec3(1.0,0.55,0.52))),14.0);
  } else U(res,sdBox(b-vec3(0,1.0,0),vec3(12.0,1.2,1.0)),8.0);
  /* check-in counters */
  vec3 k=vec3(mod(p.x+3.0,6.0)-3.0,p.y,p.z+3.9);
  float kb=sdBox(p-vec3(-10.0,0.8,-3.9),vec3(12.0,1.0,0.65));
  if(kb<0.2){ U(res,sdRBox(k-vec3(0,0.55,0),vec3(1.4,0.55,0.38),0.07),15.0); U(res,sdRBox(k-vec3(0,1.13,0.02),vec3(1.48,0.035,0.44),0.02),6.0);
    U(res,sdRBox(k-vec3(0.55,1.46,-0.05),vec3(0.31,0.21,0.025),0.015),16.0); U(res,sdBox(k-vec3(0.55,1.22,-0.08),vec3(0.03,0.1,0.02)),3.0); }
  else U(res,kb,3.0);
  /* gate lounge seats */
  vec3 st=vec3(mod(p.x,0.82)-0.41,p.y,p.z+8.7);
  if(p.x<-3.5&&p.x>-12.0||p.x>3.5&&p.x<12.0){ U(res,sdRBox(st-vec3(0,0.48,0),vec3(0.34,0.075,0.3),0.06),17.0); vec3 bk=st-vec3(0,0.82,-0.32); bk.yz=rot(-0.2)*bk.yz; U(res,sdRBox(bk,vec3(0.34,0.31,0.06),0.05),17.0);
    U(res,sdBox(st-vec3(0.39,0.4,0),vec3(0.025,0.25,0.3)),8.0); U(res,sdBox(st-vec3(0,0.22,0),vec3(0.42,0.025,0.04)),8.0); }
  else U(res,max(sdBox(vec3(abs(p.x)-7.75,p.y-0.7,p.z+8.7),vec3(4.35,0.8,0.5)),0.1),8.0);
  /* departure board */
  U(res,sdRBox(p-vec3(-4.6,4.15,-8.0),vec3(2.0,0.92,0.09),0.03),18.0);
  U(res,sdCyl(vec3(abs(p.x+4.6)-1.5,p.y-6.4,p.z+8.0),0.02,1.4),3.0);
  /* aircraft on the apron */
  vec3 a=p-vec3(3.0,0.35,-44.0); a.xz=rot(0.42)*a.xz; a*=0.95;
  vec2 pl=sdPlane(a-vec3(0,4.2,0),1.0); U(res,pl.x/0.95,pl.y);
  vec3 j=p-vec3(24.0,0,-30.0); U(res,sdBox(j-vec3(0,0.0,0),vec3(1.6,0.5,3.0)),19.0);
  return res;
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  int i=int(id+0.5);
  if(i>=90){ vec3 a=p-vec3(3.0,0.35,-44.0); a.xz=rot(0.42)*a.xz; a*=0.95; planeSurface(id,a-vec3(0,4.2,0),alb,rough,metal,emi); return; }
  if(i==2){ if(p.z<-12.0){ alb=vec3(0.14,0.14,0.145)*(0.8+0.4*fbm(p.xz)); rough=0.7; } else { vec2 g=p.xz/1.6; float v=fbm(p.xz*0.8+fbm(p.xz*2.0)*1.8);
      alb=mix(vec3(0.46,0.42,0.36),vec3(0.28,0.24,0.2),pow(1.0-abs(v-0.5)*2.0,9.0))*(0.92+0.16*hash(floor(g))); rough=0.075; vec2 e=abs(fract(g)-0.5); if(max(e.x,e.y)>0.494) alb*=0.55;
      if(abs(p.z-0.9)<0.05){ alb=vec3(0.75,0.52,0.22); metal=1.0; rough=0.2; } } }
  else if(i==20){ alb=vec3(0.12,0.125,0.13)*(0.8+0.4*fbm(p.xz*0.5)); rough=0.7; if(abs(p.x-4.0-(p.z+52.0)*0.45)<0.18) alb=vec3(0.8,0.55,0.05); }
  else if(i==3){ alb=vec3(0.05,0.055,0.065); metal=0.7; rough=0.35; }
  else if(i==4){ alb=vec3(0.5,0.38,0.24)*(0.8+0.3*fbm(vec2(p.x*14.0,p.z*0.5))); rough=0.5; if(abs(fract(p.x/0.28)-0.5)>0.43) alb*=0.45; }
  else if(i==5){ alb=vec3(0.82,0.81,0.78); rough=0.35; if(n.y<-0.75&&abs(mod(p.z,2.2)-1.1)<0.025) emi=vec3(3.4,2.7,1.7); }
  else if(i==6){ alb=vec3(0.83,0.8,0.74); rough=0.18; metal=0.25; }
  else if(i==7){ float s=abs(fract((p.x-uA.x)*3.2)-0.5); alb=vec3(0.017)*(s<0.07?3.0:1.0); rough=0.55; }
  else if(i==8){ alb=vec3(0.7,0.71,0.73); metal=1.0; rough=0.28; }
  else if(i==9){ alb=vec3(0.016,0.032,0.09)*(0.8+0.4*noise(p.xy*230.0+p.z*170.0)); rough=0.3; }
  else if(i==10){ alb=vec3(0.82,0.6,0.28); metal=1.0; rough=0.25; }
  else if(i==11){ alb=vec3(0.88,0.86,0.8); rough=0.5; if(fract(p.x*55.0)<0.4&&abs(p.z+1.56)<0.04) alb=vec3(0.03); }
  else if(i==12){ alb=vec3(0.25,0.035,0.045); rough=0.35; }
  else if(i==13){ alb=vec3(0.28,0.17,0.08); rough=0.5; }
  else if(i==14){ alb=vec3(0.6,0.6,0.62); metal=0.5; rough=0.3; if(abs(p.y-1.68)<0.025&&p.z>-0.8) emi=vec3(0.2,1.8,2.2); }
  else if(i==15){ alb=vec3(0.02,0.032,0.075); rough=0.22; if(abs(p.y-0.12)<0.025) emi=vec3(3.0,2.0,0.85); if(abs(p.y-0.78)<0.012){ alb=vec3(0.8,0.6,0.28); metal=1.0; } }
  else if(i==16){ alb=vec3(0.02); rough=0.12; if(n.z>0.8){ float row=floor(p.y*34.0); emi=vec3(0.18,0.42,0.8)*(0.25+1.2*step(0.55,noise(vec2(p.x*55.0,row*3.1)))*step(0.45,fract(p.y*34.0))); } }
  else if(i==17){ alb=vec3(0.1,0.055,0.028)*(0.8+0.4*noise(p.xy*140.0)); rough=0.4; }
  else if(i==18){ alb=vec3(0.012,0.016,0.03); rough=0.12; if(n.z>0.8){ vec2 q=vec2(p.x+4.6,p.y-4.15); float row=floor(q.y*6.2), fy=fract(q.y*6.2); vec2 cell=vec2(floor(q.x*17.0),row);
        float on=step(0.22,hash(cell))*step(0.25,fy)*step(fy,0.76)*step(0.2,fract(q.x*17.0))*step(abs(q.x),1.8)*step(abs(q.y),0.74);
        vec3 col=q.x>1.05?vec3(0.5,1.7,0.8):q.x<-1.1?vec3(2.2,1.4,0.45):vec3(1.2,1.25,1.35); if(abs(q.x+0.85)<0.08||abs(q.x-0.9)<0.1) on=0.0; if(q.y>0.58) col=vec3(2.4,1.6,0.6); emi=col*on; } }
  else if(i==19){ alb=vec3(0.75,0.55,0.08); rough=0.4; }
}
vec3 ambient(vec3 p,vec3 n){
  if(p.z<-12.1) return mix(vec3(0.3,0.24,0.2),vec3(0.55,0.68,1.0),n.y*0.5+0.5);
  float win=1.0/(1.0+0.012*max(p.z+12.0,0.0)*max(p.z+12.0,0.0));
  return vec3(0.38,0.35,0.33)+vec3(0.6,0.55,0.52)*win*sat(0.55-0.45*n.z)+vec3(0.12,0.08,0.05)*sat(-n.y);
}
vec3 pt(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal,vec3 lp,vec3 col){ vec3 d=lp-p; float r2=dot(d,d); return shadeLight(n,v,d/sqrt(r2),col/(1.0+r2),alb,rough,metal); }
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  if(p.z<-12.1) return vec3(0);
  float x=floor(p.x/6.0)*6.0+3.0;
  return pt(p,n,v,alb,rough,metal,vec3(x,5.5,-1.0),vec3(17.0,13.0,8.5))+pt(p,n,v,alb,rough,metal,vec3(x-6.0,5.5,-1.0),vec3(17.0,13.0,8.5))+pt(p,n,v,alb,rough,metal,vec3(x+6.0,5.5,-1.0),vec3(17.0,13.0,8.5))
       + pt(p,n,v,alb,rough,metal,vec3(2.0,3.5,4.0),vec3(14.0,13.0,12.0));
}
vec3 envLight(vec3 p,vec3 rd,float rough){
  if(p.z<-12.1) return rd.y>0.0?skyCol(rd):vec3(0.16,0.14,0.13);
  vec3 hall=mix(vec3(0.3,0.25,0.2),vec3(0.55,0.47,0.37),sat(rd.y));
  if(rd.y>0.25) hall+=vec3(1.6,1.25,0.8)*smoothstep(0.86,1.0,sin(rd.z/rd.y*5.0));
  float w=smoothstep(0.2,0.7,-rd.z)*smoothstep(0.7,0.2,rd.y)*step(-0.05,rd.y); return mix(hall,skyCol(rd),w); }
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ vec3 p=ro+rd*t; if(p.z<-12.2) return mix(c,vec3(0.95,0.72,0.58),sat(1.0-exp(-max(t-40.0,0.0)*0.0035))); return c; }
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  float tmax=min(depth,14.0), acc=0.0, off=hash(gl_FragCoord.xy+fract(uTime)); vec3 L=sunDir();
  for(int i=0;i<14;i++){ vec3 p=ro+rd*(float(i)+off)/14.0*tmax; if(p.z<-12.0) continue; float s=(-12.0-p.z)/L.z; vec3 w=p+L*s; if(w.y<7.6&&w.y>0.2&&abs(mod(w.x+1.7,3.4)-1.7)>0.2&&abs(w.y-2.9)>0.12&&abs(w.y-5.7)>0.12) acc+=1.0; }
  return col+sunColor()*acc/14.0*tmax*0.0016*(0.5+2.0*pow(sat(dot(rd,L)),5.0));
}
`};
