/* Dining table with cinematic food reveal.
   uA = (cloche lift 0..1, diet 0 none|1 veg|2 non-veg|3 vegan|4 jain|5 flexible, -, -) */
MioScenes.dining = {
  defines:{STEPS:110,SHADOW_STEPS:36,FAR:'18.0',SCALE:'0.35',SHADOW_FAR:'3.0'},
  glsl:`
vec3 sunDir(){ return normalize(vec3(-0.65,0.58,-0.48)); }
vec3 sunColor(){ return vec3(3.6,2.5,1.5); }
vec3 background(vec3 ro,vec3 rd){
  vec3 c=mix(vec3(0.025,0.015,0.012),vec3(0.02,0.028,0.055),sat(rd.y*1.5+0.5));
  /* restaurant bokeh and tall dusk windows */
  vec2 s=vec2(atan(rd.x,-rd.z),rd.y);
  float win=smoothstep(0.03,0.0,abs(fract(s.x*1.9)-0.5)-0.36)*smoothstep(-0.12,-0.05,s.y)*smoothstep(0.65,0.4,s.y);
  c+=win*mix(vec3(0.34,0.14,0.09),vec3(0.03,0.07,0.2),sat(s.y*2.4+0.2));
  for(int i=0;i<3;i++){ float sc=7.0+float(i)*4.0; vec2 q=s*sc+float(i)*7.3; vec2 g=floor(q), f=fract(q)-0.5; float h=hash(g);
    if(h>0.76){ vec2 o=vec2(hash(g+1.0),hash(g+2.0))-0.5; float d=length(f-o*0.4); c+=mix(vec3(1.5,0.8,0.3),vec3(0.9,0.5,0.35),hash(g+3.0))*smoothstep(0.27,0.19,d)*(0.12+0.5*hash(g+5.0))*smoothstep(0.5,-0.05,s.y)*smoothstep(-0.35,-0.1,s.y); } }
  return c;
}
float lathePlate(vec3 p,float R){
  float r=length(p.xz); float y=p.y-0.009-0.02*smoothstep(R*0.62,R*0.98,r);
  return max(abs(y)-0.006,r-R)*0.8;
}
float wineGlass(vec3 p){
  float r=length(p.xz);
  float bowl=abs(sdEll(p-vec3(0,0.215,0),vec3(0.062,0.082,0.062)))-0.0016;
  bowl=max(bowl,p.y-0.255);
  float stem=sdCyl(p-vec3(0,0.072,0),0.0045,0.068);
  float foot=max(abs(p.y-0.006-0.012*sat(1.0-r/0.03))-0.003,r-0.05);
  return min(bowl,min(stem,foot));
}
vec2 candle(vec3 p,vec2 res){
  float bb=sdBox(p-vec3(0,0.2,0),vec3(0.09,0.26,0.09)); if(bb>0.05){ U(res,bb,1.0); return res; }
  U(res,sdCyl(p-vec3(0,0.012,0),0.058,0.012)-0.003,12.0);
  U(res,sdCyl(p-vec3(0,0.09,0),0.009,0.075),12.0);
  U(res,sdCyl(p-vec3(0,0.235,0),0.022,0.07)-0.002,13.0);
  vec3 f=p-vec3(0,0.34,0); f.x-=sin(uTime*9.0)*0.004*sat(f.y*50.0);
  U(res,sdEll(f,vec3(0.009,0.026+0.002*sin(uTime*13.0),0.009)),14.0);
  return res;
}
/* food sits on the main plate, origin = plate centre */
vec2 food(vec3 p,vec2 res){
  int d=int(uA.y+0.5); if(d==0) return res;
  float bb=length(p-vec3(0,0.06,0))-0.27; if(bb>0.03){ U(res,bb,1.0); return res; }
  float r=length(p.xz);
  if(d==4){ /* thali with katoris */
    U(res,max(abs(sdCyl(p-vec3(0,0.034,0),0.232,0.012))-0.003,-(p.y-0.034))*0.9,15.0);
    U(res,sdCyl(p-vec3(0,0.027,0),0.23,0.003),15.0);
    for(int i=0;i<4;i++){ float a=3.4+float(i)*0.86; vec3 q=p-vec3(cos(a)*0.145,0.052,sin(a)*0.145);
      U(res,max(abs(sdCyl(q,0.052,0.022))-0.0025,q.y-0.02),15.0);
      U(res,sdCyl(q-vec3(0,0.006,0),0.049,0.004)+0.004*noise3(q*95.0),20.0+float(i)); }
    vec3 q=p-vec3(0.03,0.025,0.02); U(res,sdEll(q,vec3(0.075,0.05,0.065))+0.006*noise3(p*150.0),24.0);
    for(int i=0;i<3;i++){ vec3 t=p-vec3(-0.095+float(i)*0.012,0.036+float(i)*0.008,0.085-float(i)*0.008); U(res,sdCyl(t,0.068,0.0022)-0.002+0.002*noise3(t*70.0),25.0); }
    vec3 g=p-vec3(0.105,0.043,0.075); U(res,sdSphere(g,0.021)+0.002*noise3(g*120.0),26.0); U(res,sdSphere(g-vec3(0.036,0,-0.012),0.019),26.0);
    return res;
  }
  if(d==3){ /* vegan bowl */
    float bowl=abs(sdSphere(p-vec3(0,0.175,0),0.165))-0.005; bowl=max(bowl,p.y-0.105); U(res,bowl,27.0);
    U(res,max(sdSphere(p-vec3(0,0.175,0),0.16),p.y-0.065)+0.006*noise3(p*80.0),28.0);
    for(int i=0;i<5;i++){ vec3 q=p-vec3(-0.075+float(i)*0.017,0.079+float(i)*0.002,-0.025-float(i)*0.006); q.xz=rot(-0.5-float(i)*0.1)*q.xz; q.xy=rot(0.5)*q.xy;
      U(res,sdEll(q,vec3(0.008,0.022,0.058)),29.0); }
    for(int i=0;i<12;i++){ float fi=float(i); vec3 q=p-vec3(0.062+0.045*cos(fi*2.4)*sqrt(fi/11.0),0.077+0.012*hash(vec2(fi,2.0)),-0.04+0.045*sin(fi*2.4)*sqrt(fi/11.0)); U(res,sdSphere(q,0.0145),30.0); }
    for(int i=0;i<5;i++){ float fi=float(i); vec3 q=p-vec3(-0.035+0.028*fi,0.083,0.07-0.012*abs(fi-2.0)); U(res,sdSphere(q,0.019),31.0); }
    U(res,(sdEll(p-vec3(-0.07,0.075,0.05),vec3(0.055,0.03,0.045))+0.016*noise3(p*75.0)-0.006)*0.6,32.0);
    return res;
  }
  /* plated mains */
  if(d==1||d==5){
    vec3 q=p-vec3(-0.055,0.02,-0.015); U(res,max(sdEll(q,vec3(0.082,0.06,0.075)),-q.y)+0.0055*noise3(p*160.0),d==1?33.0:24.0);
    for(int i=0;i<9;i++){ float fi=float(i); vec3 t=p-vec3(0.07+0.055*cos(fi*2.4)*sqrt(fi/8.0),0.04+0.016*hash(vec2(fi,1.0)),-0.03+0.055*sin(fi*2.4)*sqrt(fi/8.0));
      if(i%3==0) U(res,sdSphere(t,0.022),31.0); else if(i%3==1) U(res,sdRBox(vec3(rot(fi)*t.xz,t.y).xzy,vec3(0.018,0.016,0.018),0.006),34.0); else U(res,(sdSphere(t,0.025)+0.012*noise3(t*120.0)-0.004)*0.6,32.0); }
  }
  if(d==2||d==5){
    for(int i=0;i<3;i++){ float fi=float(i); vec3 q=p-vec3(-0.01+fi*0.047+(d==5?-0.05:0.0),0.047,0.065-fi*0.016+(d==5?0.025:0.0)); q.xz=rot(0.55)*q.xz;
      float m=sdRBox(q,vec3(0.02,0.022,0.062),0.017)+0.004*(noise3(p*70.0)-0.5); U(res,m*0.85,35.0); }
  }
  if(d==2){
    vec3 q=p-vec3(-0.07,0.045,-0.055); U(res,smin(sdEll(q,vec3(0.062,0.036,0.048)),sdCap(q,vec3(0.04,0,0.01),vec3(0.105,0.012,0.035),0.011),0.025)+0.003*noise3(p*110.0),36.0);
    U(res,sdSphere(q-vec3(0.115,0.014,0.039),0.011),37.0);
    for(int i=0;i<4;i++){ float fi=float(i); vec3 t=p-vec3(0.075+0.03*cos(fi*1.9),0.037,-0.065+0.03*sin(fi*1.9)); U(res,sdSphere(t,0.021),i<2?31.0:34.0); }
  }
  vec3 l=p-vec3(0.115,0.04,0.065); l.xz=rot(0.7)*l.xz; U(res,max(sdEll(l,vec3(0.045,0.032,0.032)),l.y-0.004),38.0);
  for(int i=0;i<6;i++){ float fi=float(i); vec3 t=p-vec3(-0.02+0.07*cos(fi*1.7),0.082-0.02*hash(vec2(fi,7.0)),0.0+0.07*sin(fi*1.7)); t.xz=rot(fi*2.0)*t.xz; U(res,sdEll(t,vec3(0.017,0.0025,0.008)),32.0); }
  for(int i=0;i<14;i++){ float fi=float(i); float a=fi*0.2+0.3; U(res,sdSphere(p-vec3(cos(a)*0.168,0.021+0.0,sin(a)*0.168),0.0045+0.0035*hash(vec2(fi,3.0))),39.0); }
  return res;
}
vec2 map(vec3 p){
  vec2 res=vec2(sdRBox(p-vec3(0,-0.06,-0.15),vec3(1.5,0.06,0.95),0.012),2.0);
  U(res,p.y+0.78,3.0);
  U(res,sdBox(p-vec3(0,0.0015,-0.05),vec3(1.52,0.0016,0.37)),4.0);
  U(res,lathePlate(p-vec3(0,0.002,0),0.36),5.0);
  U(res,lathePlate(p-vec3(0,0.012,0),0.285),6.0);
  res=food(p-vec3(0,0.012,0),res);
  /* silver cloche */
  float up=uA.x;
  if(up<0.995){
    vec3 q=p-vec3(0,0.04,0); q.y-=up*0.85; q.z+=up*up*0.55; q.yz=rot(up*0.7)*q.yz;
    float bb=length(q-vec3(0,0.13,0))-0.36;
    if(bb<0.05){
      float dome=max(abs(sdEll(q,vec3(0.272,0.215,0.272)))-0.004,-q.y);
      dome=min(dome,sdTorus(q,0.272,0.008)); dome=min(dome,sdSphere(q-vec3(0,0.243,0),0.028)); dome=min(dome,sdCyl(q-vec3(0,0.218,0),0.009,0.02));
      U(res,dome*0.8,7.0);
    } else U(res,bb,1.0);
  }
  /* cutlery */
  vec3 k=p-vec3(0.45,0.008,0.03);
  if(abs(p.x)>0.37&&abs(p.x)<0.6){
    U(res,sdRBox(k-vec3(0,0,0.08),vec3(0.011,0.005,0.095),0.004),8.0); U(res,sdEll(k-vec3(0.004,0,-0.095),vec3(0.019,0.003,0.095)),8.0);
    vec3 f=p-vec3(-0.45,0.008,0.03); U(res,sdRBox(f-vec3(0,0,0.075),vec3(0.009,0.005,0.1),0.004),8.0); U(res,sdRBox(f-vec3(0,0,-0.05),vec3(0.025,0.003,0.028),0.003),8.0);
    vec3 t=f-vec3(0,0,-0.12); t.x=abs(abs(t.x)-0.012)-0.0065; U(res,sdRBox(t,vec3(0.0032,0.0025,0.046),0.0022),8.0);
  }
  /* glasses */
  vec3 g=p-vec3(0.48,0,-0.34);
  if(length(g-vec3(0,0.13,0))<0.2){ U(res,wineGlass(g),9.0); } else U(res,length(g-vec3(0,0.13,0))-0.17,1.0);
  vec3 g2=p-vec3(0.62,0,-0.19);
  if(length(g2-vec3(0,0.13,0))<0.2){ U(res,wineGlass(g2*1.1)/1.1,9.0); } else U(res,length(g2-vec3(0,0.13,0))-0.17,1.0);
  res=candle(p-vec3(-0.55,0,-0.36),res);
  res=candle((p-vec3(-0.74,0,-0.2))*1.25,res);
  /* flowers in a brass vase */
  vec3 v=p-vec3(0.0,0,-0.68);
  if(length(v-vec3(0,0.18,0))<0.34){
    U(res,max(sdEll(v-vec3(0,0.07,0),vec3(0.095,0.1,0.095)),v.y-0.14),12.0);
    vec3 b=v-vec3(0,0.22,0); float d=sdEll(b,vec3(0.18,0.1,0.13))+0.05*(noise3(b*31.0)-0.45); U(res,d*0.55,10.0);
    U(res,sdEll(b-vec3(0,-0.04,0),vec3(0.23,0.05,0.16))+0.035*(noise3(b*47.0)-0.4),11.0);
  } else U(res,length(v-vec3(0,0.18,0))-0.29,1.0);
  /* napkin */
  vec3 nk=p-vec3(-0.64,0.018,0.17); nk.xz=rot(0.12)*nk.xz; U(res,sdRBox(nk,vec3(0.075,0.017,0.15),0.014),16.0);
  return res;
}
void surface(float id,vec3 p,vec3 n,inout vec3 alb,inout float rough,inout float metal,inout vec3 emi,inout float glass){
  int i=int(id+0.5); float s=noise3(p*130.0), s2=noise3(p*55.0);
  if(i==2){ float g=fbm(vec2(p.x*3.0+fbm(p.xz*4.0)*1.4,p.z*26.0)); alb=mix(vec3(0.028,0.012,0.006),vec3(0.14,0.066,0.028),g); rough=0.14; }
  else if(i==3){ alb=vec3(0.03,0.02,0.015); rough=0.5; }
  else if(i==4){ alb=vec3(0.012,0.022,0.052)*(0.75+0.5*noise(p.xz*420.0)); rough=0.82; float e=abs(abs(p.z+0.05)-0.34); if(e<0.006){ alb=vec3(0.75,0.52,0.22); metal=1.0; rough=0.4; } }
  else if(i==5){ float r=length(p.xz); alb=vec3(0.012,0.022,0.06); rough=0.1; if(abs(r-0.352)<0.006||abs(r-0.3)<0.002){ alb=vec3(0.85,0.62,0.28); metal=1.0; rough=0.22; } }
  else if(i==6){ float r=length(p.xz); alb=vec3(0.84,0.82,0.78); rough=0.11; if(abs(r-0.276)<0.0045){ alb=vec3(0.85,0.62,0.28); metal=1.0; rough=0.22; } }
  else if(i==7){ alb=vec3(0.9,0.89,0.87); metal=1.0; rough=0.13; }
  else if(i==8){ alb=vec3(0.88,0.84,0.76); metal=1.0; rough=0.2; }
  else if(i==9){ alb=vec3(0.96,0.98,0.99); glass=1.0; }
  else if(i==10){ alb=mix(vec3(0.75,0.62,0.45),vec3(0.9,0.87,0.82),noise3(p*40.0)); rough=0.8; }
  else if(i==11){ alb=vec3(0.02,0.075,0.022)*(0.6+s); rough=0.6; }
  else if(i==12){ alb=vec3(0.83,0.6,0.28); metal=1.0; rough=0.24; }
  else if(i==13){ alb=vec3(0.85,0.78,0.64); rough=0.4; emi=vec3(0.7,0.3,0.08)*smoothstep(0.24,0.31,p.y); }
  else if(i==14){ alb=vec3(0); emi=vec3(14.0,6.5,1.6); }
  else if(i==15){ alb=vec3(0.86,0.76,0.56); metal=1.0; rough=0.27+0.06*s; }
  else if(i==16){ alb=vec3(0.82,0.77,0.66)*(0.85+0.3*noise(p.xz*500.0)); rough=0.9; }
  else if(i==20){ alb=mix(vec3(0.75,0.37,0.02),vec3(0.9,0.55,0.05),s2); rough=0.2; if(s>0.75) alb=vec3(0.06,0.17,0.02); }
  else if(i==21){ alb=mix(vec3(0.38,0.07,0.012),vec3(0.65,0.22,0.03),s2); rough=0.22; if(s>0.73) alb=vec3(0.8,0.72,0.55); }
  else if(i==22){ alb=vec3(0.06,0.14,0.018)*(0.5+1.4*s); rough=0.35; if(s2>0.7) alb=vec3(0.8,0.75,0.6); }
  else if(i==23){ alb=vec3(0.86,0.83,0.74); rough=0.25; if(s>0.77) alb=vec3(0.75,0.5,0.05); }
  else if(i==24){ alb=vec3(0.85,0.8,0.66)*(0.8+0.35*s); rough=0.55; if(s2>0.74) alb=vec3(0.8,0.48,0.05); }
  else if(i==25){ alb=mix(vec3(0.68,0.46,0.2),vec3(0.2,0.07,0.015),smoothstep(0.55,0.76,noise3(p*85.0))); rough=0.62; }
  else if(i==26){ alb=vec3(0.28,0.07,0.01)*(0.7+0.6*s); rough=0.15; }
  else if(i==27){ alb=vec3(0.03,0.028,0.025)*(0.7+0.8*s); rough=0.32; }
  else if(i==28){ alb=vec3(0.65,0.5,0.28)*(0.65+0.7*s); rough=0.65; }
  else if(i==29){ alb=mix(vec3(0.55,0.62,0.09),vec3(0.11,0.24,0.018),smoothstep(0.0,0.025,length(p.xz-vec2(-0.045,-0.04))-0.025)); rough=0.3; }
  else if(i==30){ alb=vec3(0.68,0.42,0.12)*(0.7+0.6*s); rough=0.5; }
  else if(i==31){ alb=vec3(0.55,0.022,0.008)*(0.75+0.5*s2); rough=0.12; }
  else if(i==32){ alb=mix(vec3(0.018,0.1,0.008),vec3(0.15,0.33,0.025),s); rough=0.45; }
  else if(i==33){ alb=vec3(0.82,0.47,0.04)*(0.75+0.45*s); rough=0.48; if(s2>0.74) alb=vec3(0.08,0.2,0.02); }
  else if(i==34){ alb=mix(vec3(0.85,0.7,0.42),vec3(0.4,0.16,0.025),smoothstep(0.5,0.75,s2)); rough=0.35; if(uA.y<2.5&&uA.y>1.5) alb=vec3(0.75,0.28,0.02); }
  else if(i==35){ float stripe=smoothstep(0.55,0.9,sin((p.x*0.5+p.z)*190.0)); alb=mix(vec3(0.36,0.105,0.022),vec3(0.055,0.016,0.006),max(stripe,smoothstep(0.52,0.78,s2))); rough=0.24+0.2*s; }
  else if(i==36){ alb=mix(vec3(0.5,0.19,0.025),vec3(0.17,0.045,0.008),smoothstep(0.4,0.75,s2)); rough=0.2+0.18*s; }
  else if(i==37){ alb=vec3(0.82,0.76,0.62); rough=0.45; }
  else if(i==38){ alb=n.y>0.8?vec3(0.9,0.72,0.1):vec3(0.8,0.55,0.015); rough=0.25; if(n.y>0.8&&abs(fract(atan(p.z-0.065,p.x-0.115)*1.3)-0.5)<0.06) alb=vec3(0.9,0.85,0.55); }
  else if(i==39){ alb=vec3(0.28,0.05,0.008); rough=0.08; }
  else alb=vec3(0.2);
}
vec3 ambient(vec3 p,vec3 n){ return mix(vec3(0.13,0.075,0.05),vec3(0.24,0.26,0.36),n.y*0.5+0.5)+vec3(0.07,0.04,0.02)*sat(n.z); }
vec3 pt(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal,vec3 lp,vec3 col){ vec3 d=lp-p; float r2=dot(d,d); return shadeLight(n,v,d/sqrt(r2),col/(0.08+r2),alb,rough,metal); }
vec3 localLights(vec3 p,vec3 n,vec3 v,vec3 alb,float rough,float metal){
  float fl=0.93+0.07*sin(uTime*11.0)*sin(uTime*7.3);
  return pt(p,n,v,alb,rough,metal,vec3(-0.55,0.38,-0.33),vec3(0.34,0.16,0.045)*fl)
       + pt(p,n,v,alb,rough,metal,vec3(-0.74,0.31,-0.16),vec3(0.22,0.1,0.028)*fl)
       + pt(p,n,v,alb,rough,metal,vec3(0.25,1.15,0.35),vec3(2.0,1.65,1.25))
       + pt(p,n,v,alb,rough,metal,vec3(1.0,0.5,0.2),vec3(0.2,0.25,0.42));
}
vec3 envLight(vec3 p,vec3 rd,float rough){
  vec3 c=background(p,rd)+mix(vec3(0.07,0.04,0.025),vec3(0.14,0.15,0.2),sat(rd.y));
  c+=vec3(3.2,2.6,1.9)*pow(sat(dot(rd,normalize(vec3(0.25,0.9,0.35)))),mix(60.0,5.0,rough));
  c+=vec3(1.2,1.4,2.2)*smoothstep(0.1,0.0,abs(rd.x-0.8))*smoothstep(-0.1,0.3,rd.y)*(1.0-rough);
  c+=vec3(1.8,1.1,0.55)*smoothstep(0.08,0.0,abs(rd.x+0.72))*smoothstep(-0.1,0.25,rd.y)*(1.0-rough);
  return c;
}
vec3 atmosphere(vec3 c,vec3 ro,vec3 rd,float t){ return mix(c,vec3(0.02,0.015,0.016),sat((t-3.0)*0.14)); }
vec3 volume(vec3 col,vec3 ro,vec3 rd,float depth){
  for(int i=0;i<2;i++){ vec3 c=i==0?vec3(-0.55,0.34,-0.36):vec3(-0.74,0.272,-0.2); vec3 oc=c-ro; float t=dot(oc,rd); if(t>0.0&&t<depth+0.06){ float d=length(oc-rd*t); col+=vec3(1.6,0.7,0.2)*exp(-d*38.0)*0.5; } }
  return col;
}
`};
