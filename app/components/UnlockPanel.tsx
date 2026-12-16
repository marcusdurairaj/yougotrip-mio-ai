'use client';
import {useEffect,useRef} from 'react';
import {mountUnlock} from '../../public/itinerary-access/unlock.mjs';
export default function UnlockPanel({code,itineraryId,group,phone,total,mode,onUnlock}:{code:string;itineraryId?:string;group?:any;phone?:string;total:number;mode:'private'|'group';onUnlock:(days:any[])=>void}){
 const ref=useRef<HTMLDivElement>(null),cb=useRef(onUnlock);cb.current=onUnlock;
 const groupJSON=JSON.stringify(group||null);
 useEffect(()=>{if(!ref.current)return;return mountUnlock(ref.current,{code,itineraryId,group:JSON.parse(groupJSON),phone,total,mode,onUnlock:days=>cb.current(days)});},[code,itineraryId,groupJSON,phone,total,mode]);
 return <div className="mio-access-form" ref={ref}/>;
}
