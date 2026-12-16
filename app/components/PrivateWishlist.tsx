'use client';
import {useEffect,useRef} from 'react';
import {mountWishlist} from '../../public/private-builder/editor.mjs';
import {emptyWishlist} from '../../public/private-builder/wishlist.mjs';
type Wishlist=ReturnType<typeof emptyWishlist>;
export default function PrivateWishlist({value,interests,cities,code,disabled,onChange}:{value:Wishlist;interests:string[];cities:string[];code:string;disabled:boolean;onChange:(next:Wishlist)=>void}){
 const host=useRef<HTMLDivElement>(null), change=useRef(onChange);
 useEffect(()=>{change.current=onChange;},[onChange]);
 useEffect(()=>{if(host.current)return mountWishlist(host.current,{value,interests,cities,code,disabled,onChange:next=>change.current(next)});},[value,interests,cities,code,disabled]);
 return <div ref={host}/>;
}
