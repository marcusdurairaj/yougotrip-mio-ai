'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {journeyStage} from '../../lib/journey.mjs';
import {scenes,sceneClip,mediaPath,progressPercent} from '../../lib/cinema.mjs';
type Stage=keyof typeof scenes;
const stations:[Stage,string][]=[['packing','Pack'],['road','Depart'],['checkin','Check in'],['boarding','Board'],['flight','Fly'],['arrival','Arrive']];
export default function JourneyView({confirmed,event,planning,ready,destination}:{confirmed:string[],event:number,planning:boolean,ready:boolean,destination:string}){
 const stage=journeyStage(confirmed,planning,ready) as Stage;
 const scene=scenes[stage];
 const [reduced,setReduced]=useState(true),[paused,setPaused]=useState(false),[airborne,setAirborne]=useState(false),[failed,setFailed]=useState(false),[loaded,setLoaded]=useState(false),[full,setFull]=useState(false);
 const video=useRef<HTMLVideoElement>(null);
 const clip=sceneClip(stage,stage==='flight'&&airborne);
 useEffect(()=>{const q=window.matchMedia('(prefers-reduced-motion: reduce)');const sync=()=>setReduced(q.matches);sync();q.addEventListener('change',sync);return()=>q.removeEventListener('change',sync);},[]);
 useEffect(()=>{if(stage!=='flight')setAirborne(false);},[stage]);
 useEffect(()=>{setFailed(false);setLoaded(false);},[clip]);
 useEffect(()=>{const v=video.current;if(!v)return;if(paused||reduced){v.pause();return;}void v.play().catch(()=>{});},[clip,paused,reduced,loaded]);
 useEffect(()=>{const sync=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',sync);return()=>document.removeEventListener('fullscreenchange',sync);},[]);
 const index=stations.findIndex(([key])=>key===stage);
 async function toggleFull(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();}catch{/* viewport mode remains available */}}
 return <div className="cinema-layer" data-stage={stage}>
 <div className="cinema-film" aria-hidden="true">
 <video key={clip} ref={video} className={loaded&&!failed?'is-loaded':''} src={mediaPath(clip)} muted playsInline preload="metadata" loop={stage!=='arrival'&&clip!=='takeoff'} onLoadedData={()=>setLoaded(true)} onError={()=>setFailed(true)} onEnded={()=>{if(stage==='flight'&&clip==='takeoff')setAirborne(true);}} style={{objectPosition:scene.position}}/>
 </div><div className="cinema-grade" aria-hidden="true"/>
 <div className="cinema-story"><div className="cinema-kicker"><span className="cinema-dot"/> CHAPTER {String(index+1).padStart(2,'0')} / 06 · {scene.label.toUpperCase()}</div><h2>{stage==='arrival'&&destination?`Welcome to ${destination}.`:scene.headline}</h2><p>{scene.description}</p>{destination&&stage!=='arrival'&&<div className="cinema-destination">DESTINATION <strong>{destination}</strong></div>}{failed&&<p className="cinema-media-note">Development: add <code>{clip}.mp4</code> to public/mio/cinema to enable this scene.</p>}</div>
 <div className="cinema-tools"><button type="button" className="secondary" onClick={()=>setPaused(v=>!v)} aria-pressed={paused||reduced} disabled={reduced}>{reduced?'Reduced motion':paused?'Play film':'Pause film'}</button><button type="button" className="secondary" onClick={()=>void toggleFull()}>{full?'Exit fullscreen':'Fullscreen'}</button></div>
 <div className="cinema-progress"><div className="cinema-progress-heading"><span>THE JOURNEY</span><span>{ready?'Itinerary ready':planning?'Preparing itinerary':`${confirmed.length} / 11 details covered`}</span></div><div className="cinema-line" style={{'--progress':`${progressPercent(confirmed.length,planning,ready)}%`} as CSSProperties}><div className="cinema-line-fill"/><div className="cinema-marker" data-confirmation={event} aria-hidden="true"/></div><ol aria-label="Journey chapters">{stations.map(([key,label],i)=><li key={key} className={i===index?'active':i<index?'done':''} aria-current={i===index?'step':undefined}>{label}</li>)}</ol></div>
 </div>;
}
