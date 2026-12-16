/* Mio 7.1 — renderer budgets and wall-clock animation pacing. */
(()=>{
const modes=Object.freeze({
  Auto:{dpr:1,outputPixels:1100000,scenePixels:550000,initialScale:0.68,minScale:0.23,maxScale:0.90},
  Fast:{dpr:0.85,outputPixels:700000,scenePixels:300000,initialScale:0.60,minScale:0.20,maxScale:0.78},
  High:{dpr:1.75,outputPixels:3000000,scenePixels:1300000,initialScale:0.70,minScale:0.30,maxScale:1.0}
});
function dimensions(cssW,cssH,dpr,scale,mode='Auto'){
 const m=modes[mode]||modes.Auto;
 let W=Math.max(2,cssW*Math.min(dpr||1,m.dpr)), H=Math.max(2,cssH*Math.min(dpr||1,m.dpr));
 const factor=Math.min(1,Math.sqrt(m.outputPixels/(W*H))); W=Math.max(2,Math.floor(W*factor)); H=Math.max(2,Math.floor(H*factor));
 const s=Math.min(scale,Math.sqrt(m.scenePixels/(W*H)));
 return {W,H,w:Math.max(2,Math.floor(W*s)),h:Math.max(2,Math.floor(H*s))};
}
function adapt(scale,fps,mode='Auto'){
 const m=modes[mode]||modes.Auto;
 // Separate thresholds prevent the buffer from resizing on every fluctuation.
 return fps<24?Math.max(m.minScale,scale*(fps<12?0.70:0.85)):fps>48?Math.min(m.maxScale,scale*1.08):scale;
}
function elapsed(now,last,hidden=false,speed=2){
 const real=hidden?0:Math.max(0,(now-last)/1000);
 return {real,visual:real*speed};
}
window.MioPerformance={modes,dimensions,adapt,elapsed};
})();
