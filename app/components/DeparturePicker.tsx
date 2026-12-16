'use client';
import {useEffect,useRef} from 'react';
import {mountDeparture} from '../../public/departure/editor.mjs';
export default function DeparturePicker({value,onConfirm}:{value:string,onConfirm:(value:string)=>void}){
 const root=useRef<HTMLDivElement>(null),cb=useRef(onConfirm);cb.current=onConfirm;
 useEffect(()=>{if(!root.current)return;const picker=mountDeparture(root.current,{value,onConfirm:(v:string)=>cb.current(v)});return ()=>picker.dispose();},[value]);
 return <div ref={root}/>;
}
