'use client';
import {useEffect,useRef} from 'react';
import {mountIntent} from '../../public/itinerary-access/intent.mjs';
export type ContactDraft={name:string;country:string;other:string;phone:string;email:string;location:string};
export type ContactDraftRef={current:ContactDraft|null};
type Capture={itinerary_id:string;phone:string};
export default function IntentPanel({code,itineraryId,group,contactDraft,onCaptured}:{code:string;itineraryId?:string;group?:any;contactDraft?:ContactDraftRef;onCaptured:(result:Capture)=>void}){
 const ref=useRef<HTMLDivElement>(null),cb=useRef(onCaptured);cb.current=onCaptured;
 const groupJSON=JSON.stringify(group||null);
 useEffect(()=>{if(!ref.current)return;return mountIntent(ref.current,{code,itineraryId,group:JSON.parse(groupJSON),contactDraft,onCaptured:result=>cb.current(result)});},[code,itineraryId,groupJSON,contactDraft]);
 return <div className="mio-access-form" ref={ref}/>;
}
