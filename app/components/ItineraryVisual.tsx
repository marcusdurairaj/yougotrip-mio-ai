'use client';
import {useEffect,useRef} from 'react';
import {mountVisual} from '../../public/visuals/client.mjs';
type Descriptor={kind:'day'|'cover';destination:string;title:string;city?:string;description?:string;month?:number};
export default function ItineraryVisual({descriptor,code,active=true}:{descriptor:Descriptor;code:string;active?:boolean}){
 const ref=useRef<HTMLElement>(null);const serialized=JSON.stringify(descriptor);
 useEffect(()=>{const host=ref.current;if(!host||!active)return;return mountVisual(host,JSON.parse(serialized),code);},[serialized,code,active]);
 return <figure ref={ref} className={`mio-visual mio-visual-${descriptor.kind}`}><div className="mio-visual-status">Destination illustration</div></figure>;
}
