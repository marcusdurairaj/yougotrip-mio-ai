/* Optional sound, generated live in the browser (no audio files). Off by default. */
window.MioAudio = (()=>{
  let ctx, master, bed, bedF, eng, engF, engG, on=false;
  function noiseBuf(){ const b=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate), d=b.getChannelData(0); let last=0; for(let i=0;i<d.length;i++){ last=(last+0.02*(Math.random()*2-1))/1.02; d[i]=last*3.5; } return b; }
  function loop(buf,freq,gain){ const s=ctx.createBufferSource(); s.buffer=buf; s.loop=true; const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=freq; const g=ctx.createGain(); g.gain.value=gain; s.connect(f).connect(g).connect(master); s.start(); return [f,g]; }
  function init(){
    ctx=new (window.AudioContext||window.webkitAudioContext)(); master=ctx.createGain(); master.gain.value=0; master.connect(ctx.destination);
    const buf=noiseBuf(); [bedF,bed]=loop(buf,500,0.12); [engF,engG]=loop(buf,120,0);
    eng=ctx.createOscillator(); eng.type='sawtooth'; eng.frequency.value=55; const ef=ctx.createBiquadFilter(); ef.type='lowpass'; ef.frequency.value=160; const eg=ctx.createGain(); eg.gain.value=0; eng.connect(ef).connect(eg).connect(master); eng.start(); eng.g=eg;
    [130.81,196,246.94,329.63].forEach((hz,i)=>{ const o=ctx.createOscillator(); o.type='sine'; o.frequency.value=hz; const g=ctx.createGain(); g.gain.value=0.016; const l=ctx.createOscillator(); l.frequency.value=0.05+i*0.023; const lg=ctx.createGain(); lg.gain.value=0.012; l.connect(lg).connect(g.gain); o.connect(g).connect(master); o.start(); l.start(); });
  }
  const to=(p,v,t=0.6)=>p.setTargetAtTime(v,ctx.currentTime,t/3);
  function tone(hz,at,len,vol){ const o=ctx.createOscillator(), g=ctx.createGain(); o.frequency.value=hz; const t=ctx.currentTime+at; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+len); o.connect(g).connect(master); o.start(t); o.stop(t+len+0.05); }
  return {
    toggle(){ if(!ctx) init(); on=!on; ctx.resume(); to(master.gain,on?0.8:0,0.4); return on; },
    ambience(kind){ if(!ctx) return; const m={room:[380,0.07],dining:[650,0.08],land:[1100,0.16],entrance:[600,0.1],road:[800,0.22],terminal:[900,0.13],flight:[700,0.2]}[kind]||[500,0.1]; to(bedF.frequency,m[0],1.5); to(bed.gain,m[1],1.5); },
    engine(level,pitch){ if(!ctx) return; to(engG.gain,level*0.9,0.5); to(engF.frequency,90+pitch*900,0.5); to(eng.g.gain,level*0.09,0.5); to(eng.frequency,42+pitch*75,0.5); },
    whoosh(){ if(!ctx||!on) return; const s=ctx.createBufferSource(); s.buffer=noiseBuf(); const f=ctx.createBiquadFilter(); f.type='bandpass'; f.Q.value=0.8; const g=ctx.createGain(), t=ctx.currentTime; f.frequency.setValueAtTime(150,t); f.frequency.exponentialRampToValueAtTime(2200,t+0.7); f.frequency.exponentialRampToValueAtTime(200,t+1.4); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.35,t+0.65); g.gain.exponentialRampToValueAtTime(0.0001,t+1.4); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t+1.5); },
    chime(){ if(!ctx||!on) return; tone(783.99,0,0.9,0.12); tone(1174.66,0.09,1.1,0.08); },
    boarding(){ if(!ctx||!on) return; tone(659.25,0,0.8,0.18); tone(523.25,0.45,1.2,0.18); }
  };
})();
