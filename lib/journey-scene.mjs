import * as T from 'three';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease=t=>t*t*(3-2*t);
const v=(x,y,z)=>new T.Vector3(x,y,z);
/** Real-time procedural WebGL scene. No external models or textures. @param {HTMLDivElement} host */
export function createJourneyScene(host){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.outputColorSpace=T.SRGBColorSpace;
 host.appendChild(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
 const scene=new T.Scene();scene.background=new T.Color('#a8bdcf');scene.fog=new T.Fog('#a8bdcf',35,105);
 const camera=new T.PerspectiveCamera(44,1,.1,160);const target=v(0,1,0);camera.position.set(6,4,7);camera.lookAt(target);
 const ambient=new T.HemisphereLight(0xdcecff,0x66584b,2.3);scene.add(ambient);
 const sun=new T.DirectionalLight(0xffe0b0,3.5);sun.position.set(-5,8,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.5,far:40});sun.shadow.bias=-.0005;scene.add(sun);
 const fill=new T.DirectionalLight(0xc3ddff,.8);fill.position.set(5,4,-5);scene.add(fill);
 const mat=(color,roughness=.65,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const navy=mat(0x142940,.48,.15), gold=mat(0xb59659,.32,.65), white=mat(0xe3e0d8,.62), black=mat(0x20242a,.6), glass=mat(0x85a8bc,.16,.38), concrete=mat(0x8e969a,.9), wood=mat(0x99724d,.85), asphalt=mat(0x373d43,.96), cloth=mat(0x567176,.95);
 function mesh(g,m,p,x=0,y=0,z=0){const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;p.add(a);return a;}
 const box=(p,w,h,d,m,x=0,y=0,z=0)=>mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);
 const cyl=(p,r1,r2,h,m,x=0,y=0,z=0)=>mesh(new T.CylinderGeometry(r1,r2,h,28),m,p,x,y,z);
 const sphere=(p,r,m,x=0,y=0,z=0)=>mesh(new T.SphereGeometry(r,24,16),m,p,x,y,z);
 function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g;}
 // Rounded rectangular geometry, extruded with bevels to give believable edge highlights.
 function rounded(p,w,h,d,r,m,x=0,y=0,z=0){const s=new T.Shape();const a=w/2,b=h/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.01,d-.035),bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.017,bevelThickness:.017,curveSegments:8});g.translate(0,0,-(d-.035)/2);return mesh(g,m,p,x,y,z);}
 const room=group(scene), road=group(scene), terminal=group(scene), air=group(scene), arrival=group(scene);
 // Room: warm wood floor, soft textiles, glass window and bed.
 box(room,10,.22,9,wood,0,-.13,0);for(let i=-9;i<10;i++)box(room,.012,.004,9,mat(0x725437,.9),i*.5,0.003,0);
 box(room,10,4.7,.18,mat(0xbdb6a8),0,2.25,-4.3);box(room,.18,4.7,9,mat(0xd2ccc0),-4.9,2.25,0);
 box(room,3.35,2.35,.1,glass,1.95,2.75,-4.17);for(const x of [.25,1.95,3.65])box(room,.075,2.44,.14,white,x,2.75,-4.08);for(const y of [1.55,2.75,3.95])box(room,3.5,.07,.14,white,1.95,y,-4.08);
 box(room,3.8,.12,.47,wood,1.95,1.48,-4.0);box(room,3.25,.04,4.4,mat(0xc5b9a6,.99),-.65,.025,.45);
 const bed=group(room,-.85,0,-1.7);rounded(bed,3.3,.45,4.0,.13,wood,0,.39,0);rounded(bed,3.2,.34,3.9,.12,white,0,.75,0);rounded(bed,3.1,.12,2.8,.1,cloth,0,.98,.46);rounded(bed,3.3,1.55,.17,.12,navy,0,1.0,-1.96);for(const x of [-.8,.8])rounded(bed,1.22,.21,.62,.13,white,x,1.04,-1.35);
 const table=group(room,1.85,0,1.5);box(table,2.5,.13,1.5,wood,0,1.06,0);for(const x of [-1.05,1.05])for(const z of [-.57,.57])box(table,.10,1.0,.1,black,x,.51,z);
 const side=group(room,3.0,0,-2.4);box(side,1.25,.9,.65,wood,0,.45,0);box(side,1.28,.07,.7,white,0,.94,0);cyl(side,.06,.08,.55,gold,0,1.25,0);cyl(side,.28,.43,.38,white,0,1.67,0);const lamp=new T.PointLight(0xffc78c,18,5);lamp.position.set(0,1.7,0);side.add(lamp);
 const bag=group(table,0,1.17,0);const shell=mat(0x273b4b,.36,.22), lining=mat(0xb7a98e,.95);
 function caseHalf(p){rounded(p,1.67,1.07,.25,.16,shell);rounded(p,1.52,.92,.055,.12,lining,0,0,.148);for(const x of [-.51,0,.51])box(p,.045,.8,.045,gold,x,0,.165);}
 const lower=group(bag,0,.15,0);lower.rotation.x=-Math.PI/2;caseHalf(lower);
 const hinge=group(bag,0,.46,-.53);const lid=group(hinge,0,0,.53);lid.rotation.x=Math.PI/2;caseHalf(lid);hinge.rotation.x=-1.85;
 for(const x of [-.63,.63])for(const z of [-.47,.47]){const wheel=cyl(bag,.085,.085,.09,black,x,.025,z);wheel.rotation.z=Math.PI/2;}
 rounded(bag,.38,.065,.09,.025,gold,0,.20,.58);const items=[];
 for(let i=0;i<6;i++){const g=group(bag);const color=[0xe4ddd0,0x789899,0x9d765c,0x344d65,0x8f9c7b,0xbb9460][i];rounded(g,.43,.09,.34,.035,mat(color,.95));box(g,.34,.009,.012,white,0,.054,0);items.push(g);}
 // Road and terminal, all real geometry. Stylized procedural asset blockout.
 box(road,28,.2,14,mat(0x687c65),0,-.13,0);box(road,28,.04,4.8,asphalt,0,.02,0);for(let x=-13;x<14;x+=2)box(road,.9,.014,.06,white,x,.055,0);
 for(let x=-12;x<13;x+=3){const trunk=cyl(road,.10,.15,1.7,wood,x,.85,-3.4);sphere(road,.9,mat(0x456447,.95),x,2,-3.4);const pole=cyl(road,.035,.055,3,black,x+1,1.5,3.1);box(road,.6,.08,.15,white,x+1,3,2.9);}
 const airport=group(road,7,0,-5.5);box(airport,7,2.6,3,glass,0,1.3,0);box(airport,7.5,.18,3.5,white,0,2.72,0);for(let x=-3;x<=3;x++)box(airport,.07,2.55,.07,white,x,1.28,1.54);
 const car=group(road,-8,.02,.93);rounded(car,2.1,.56,.90,.12,navy,0,.44,0);rounded(car,1.2,.4,.77,.14,glass,-.13,.84,0);box(car,.20,.12,.06,white,.91,.48,.45);box(car,.2,.12,.06,white,.91,.48,-.45);const wheels=[];for(const x of [-.7,.72])for(const z of [-.46,.46]){const w=cyl(car,.23,.23,.16,black,x,.25,z);w.rotation.x=Math.PI/2;wheels.push(w);const hub=cyl(car,.12,.12,.17,gold,x,.25,z);hub.rotation.x=Math.PI/2;}
 box(terminal,15,.2,10,concrete,0,-.11,0);box(terminal,15,4.2,.15,glass,0,2,-4);for(let i=-7;i<=7;i++)box(terminal,.08,4.2,.09,white,i,2,-3.92);for(let i=-2;i<=2;i++){box(terminal,1.65,1.1,.82,white,i*2.3,.55,-1.8);box(terminal,1.7,.06,.9,navy,i*2.3,1.12,-1.8);box(terminal,.65,.4,.05,black,i*2.3,1.43,-2.02);box(terminal,1.2,.35,.05,navy,i*2.3,2.9,-3.75);}box(terminal,7,.29,.95,black,0,.65,1);for(let i=-13;i<14;i++)box(terminal,.018,.02,.9,concrete,i*.25,.81,1);const luggage=group(terminal,-3,.83,1);rounded(luggage,.85,.58,.4,.09,navy,0,.3,0);box(luggage,.22,.07,.08,gold,0,.64,0);
 // Aircraft with fuselage, swept wings, tail and nacelles.
 function plane(parent){const g=group(parent);const body=sphere(g,1,white);body.scale.set(.49,.49,3.3);const nose=sphere(g,.46,glass,0,.10,2.56);nose.scale.set(.89,.58,.65);function wing(sign){const sh=new T.Shape();sh.moveTo(sign*.32,.95);sh.lineTo(sign*3.3,-.8);sh.lineTo(sign*3.15,-1.2);sh.lineTo(sign*.32,-.55);sh.closePath();const geo=new T.ExtrudeGeometry(sh,{depth:.09,bevelEnabled:false});geo.rotateX(-Math.PI/2);const w=mesh(geo,white,g,0,-.14,0);w.receiveShadow=true;const eng=cyl(g,.27,.31,.76,navy,sign*1.1,-.40,.16);eng.rotation.x=Math.PI/2;}wing(1);wing(-1);const tail=box(g,.10,1.12,1.2,navy,0,.55,-2.33);tail.rotation.x=-.20;box(g,2.0,.09,.48,white,0,.1,-2.4);for(let i=0;i<13;i++)for(const x of [-.46,.46])box(g,.025,.105,.16,glass,x,.13,-1.85+i*.31);return g;}
 const jet=plane(air);const runway=group(air);box(runway,18,.18,32,mat(0x687b62),0,-.1,0);box(runway,5,.025,32,asphalt,0,.01,0);for(let z=-15;z<16;z+=2)box(runway,.08,.015,.95,white,0,.035,z);const landed=plane(arrival);box(arrival,18,.18,24,mat(0x627a61),0,-.1,0);box(arrival,4,.025,24,asphalt,0,.01,0);for(let z=-10;z<12;z+=2)box(arrival,.08,.015,.95,white,0,.035,z);for(let i=0;i<5;i++){const b=box(arrival,1.1,1.4+i*.3,1.25,glass,-4+i*2.0,.7+i*.15,-8);box(arrival,1.2,.08,1.4,white,b.position.x,b.position.y+(1.4+i*.3)/2,-8);}
 const clouds=[];const cloudMat=mat(0xf3f6f8,1);for(let i=0;i<15;i++){const g=group(air,(i%5-2)*5,-1.6-(i%3)*.5,Math.floor(i/5)*8-8);for(let j=0;j<4;j++){const c=sphere(g,1,cloudMat,j*.7,Math.sin(j)*.3,0);c.scale.set(1.6,.65,1.1);c.castShadow=false;}clouds.push(g);}
 let state={stage:'packing',count:0,event:0,reduced:false};let priorEvent=-1,start=performance.now(),raf=0,disposed=false,dirty=true;let previousStage='', closing=false;
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;}const observer=new ResizeObserver(resize);observer.observe(host);resize();
 /** @param {{stage:string,count:number,event:number,reduced:boolean}} next */
 function update(next){if(next.event!==priorEvent||next.stage!==state.stage){closing=state.stage==='packing'&&next.stage==='road'&&!next.reduced;start=performance.now();priorEvent=next.event;}state=next;dirty=true;}
 function frame(now){if(disposed)return;raf=requestAnimationFrame(frame);if(document.hidden||!host.clientWidth||!host.clientHeight)return;const elapsed=(now-start)/1000;const closeTime=(closing&&!state.reduced)?0.65:0;const closingNow=elapsed<closeTime;const t=state.reduced?1:ease(clamp((elapsed-closeTime)/1.05,0,1));const stage=closingNow?'packing':state.stage;const moving=!state.reduced&&(elapsed<1.2+closeTime||stage==='flight');if(!dirty&&!moving)return;dirty=false;
 room.visible=stage==='packing';road.visible=stage==='road';terminal.visible=stage==='checkin'||stage==='boarding';air.visible=stage==='flight';arrival.visible=stage==='arrival';
 const aim=v(0,1,0);let eye=v(4.7,3.2,5.5);
 if(stage==='packing'){aim.set(1.5,1.25,.8);eye.set(4.6-.35*t,3.65,5.7-.35*t);hinge.rotation.x=closingNow?-1.85*(1-ease(clamp(elapsed/.65,0,1))):-1.85;const filled=Math.min(6,state.count);items.forEach((a,i)=>{a.visible=i<filled;if(!a.visible)return;const row=Math.floor(i/3);const x=(i%3-1)*.48,z=row*.43-.21;const last=i===filled-1;const f=last&&!closingNow?t:1;a.position.set(x+(1-f)*.85,.29+(1-f)*1.5,z+(1-f)*.4);a.rotation.set((1-f)*.4,0,(1-f)*.3);});}
 if(stage==='road'){const x=-7+Math.min(2,state.count-4)*4+(t-1)*1.5;car.position.x=x;wheels.forEach(w=>w.rotation.y=t*8);eye.set(x-3,2.5,5);aim.set(x+1,.7,0);}
 if(stage==='checkin'||stage==='boarding'){luggage.position.x=stage==='boarding'?2.6:-2.6+4*t;eye.set(stage==='boarding'?5.7-.7*t:4.3-.4*t,3.3,6.5);aim.set(0,1.15,-.5);}
 if(stage==='flight'){const lift=state.reduced?1:ease(clamp(elapsed/2.5,0,1));runway.visible=lift<.95;jet.position.set(0,.65+2.2*lift,4*lift);jet.rotation.x=-.12*Math.sin(lift*Math.PI);eye.set(6,3.7+lift,-7+3*lift);aim.set(0,1.4+lift,3*lift);clouds.forEach((g,i)=>{g.visible=lift>.45;g.position.z=(Math.floor(i/5)*8-8+elapsed*1.2)%24-8;});}
 if(stage==='arrival'){landed.position.set(0,3.4*(1-t)+.55,-5+7*t);landed.rotation.x=-.07*(1-t);eye.set(7,4.5,6);aim.set(0,1,0);}
 if(previousStage!==stage||state.reduced){camera.position.copy(eye);target.copy(aim);previousStage=stage;}else{camera.position.lerp(eye,.12);target.lerp(aim,.12);}camera.lookAt(target);renderer.render(scene,camera);
 }raf=requestAnimationFrame(frame);
 function destroy(){disposed=true;cancelAnimationFrame(raf);observer.disconnect();const materials=new Set();scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>materials.add(m));}});materials.forEach(m=>m.dispose());renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}
 return {update,destroy};
}
