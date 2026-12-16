'use client';
import {blankProfile,duration,stepValid,labelFor} from '../../lib/planner.mjs';
type Profile=ReturnType<typeof blankProfile>;
type Tab='profile'|'route'|'experiences'|'itinerary';
const navItems:{tab:Tab;icon:string;label:string}[]=[
 {tab:'profile',icon:'▤',label:'Trip brief'},
 {tab:'route',icon:'⌖',label:'City route'},
 {tab:'experiences',icon:'✧',label:'Experiences'},
 {tab:'itinerary',icon:'▦',label:'Itinerary'}
];
export function StudioNav({panelOpen,tab,group,privateMode,busy,onHome,onTab,onGroup,onPrivate}:{panelOpen:boolean;tab:Tab;group:boolean;privateMode:boolean;busy:boolean;onHome:()=>void;onTab:(tab:Tab)=>void;onGroup:()=>void;onPrivate:()=>void}){
 return <nav className="studio-nav" aria-label="Travel studio navigation">
 <div className="studio-editorial-brand"><span>YouGo<span>Trip</span> ↗</span><strong>Mio <em>AI</em></strong><i>Your Travel Architect</i></div><div className="studio-nav-caption">YOUR WORKSPACE</div>
 <button type="button" className={!panelOpen?'studio-current':''} aria-current={!panelOpen?'page':undefined} disabled={busy} onClick={onHome}><span aria-hidden="true">⌂</span> Plan a trip</button>
 <button type="button" className={panelOpen&&group?'studio-current':''} aria-current={panelOpen&&group?'page':undefined} disabled={busy} onClick={onGroup}><span aria-hidden="true">◇</span> Explore itineraries</button>
 <button type="button" disabled={busy} onClick={onPrivate}><span aria-hidden="true">✦</span> Private trip</button>
 <div className="studio-nav-caption studio-nav-divider">YOUR JOURNEY</div>
 {navItems.filter(item=>!group&&(item.tab!=='experiences'||privateMode)).map(item=><button type="button" key={item.tab} disabled={busy} className={panelOpen&&tab===item.tab?'studio-current':''} aria-current={panelOpen&&tab===item.tab?'page':undefined} onClick={()=>onTab(item.tab)}><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}
 <div className="studio-nav-end"><span>✈ &nbsp; YOUGOTRIP</span><strong>Travel<br/>Beyond Limits.</strong><p>Personalised planning, at your pace.</p></div>
 </nav>;
}
function heroArt(destination:string){
 const d=destination.toLowerCase();
 if(d.includes('sri lanka'))return '/mio/studio/sri-lanka.webp';
 if(/bali|indonesia/.test(d))return '/mio/studio/bali.webp';
 const pairs:[RegExp,number][]=[[/bali|indonesia/,0],[/japan|korea/,1],[/malaysia|singapore/,2],[/vietnam/,3],[/kashmir/,4],[/thailand/,5]];
 const found=pairs.find(([re])=>re.test(d));
 return found?`/mio/dest${found[1]}.svg`:'/mio/studio/horizon.svg';
}
export function StudioHero({profile,complete,total,ready,planning}:{profile:Profile;complete:number;total:number;ready:boolean;planning:boolean}){
 const destination=profile.destination.trim();
 return <div className="studio-hero">
 <div className="studio-hero-art" style={{backgroundImage:`url("${heroArt(destination)}")`}} aria-hidden="true"/>
 <div className="studio-hero-copy"><span className="studio-kicker">YOUR PERSONALISED JOURNEY</span><h2>{destination?'Plan your':'Discover your'}<br/><em>{destination?`${destination} escape`:'next escape'}</em></h2><p>{ready?'Your personalised draft is ready to explore.':planning?'Mio is designing your day-by-day journey.':'A journey designed around you, one detail at a time.'}</p><div className="studio-hero-benefits"><span>✦ &nbsp; AI personalised</span><span>◇ &nbsp; Curated experiences</span><span>⌖ &nbsp; Tailored routes</span></div></div>
 <div className="studio-art-credit">Illustrative scenery</div>
 <div className="studio-progress"><div><span>YOUR PLANNING PROGRESS</span><strong>{ready?'Draft ready':`${complete} / ${total} details`}</strong></div><div className="studio-progress-track" role="progressbar" aria-label="Confirmed trip details" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(total,complete)}><span style={{width:`${Math.min(100,complete/Math.max(1,total)*100)}%`}}/></div></div>
 </div>;
}
const money=(amount:number)=>`₹${amount.toLocaleString('en-IN')}`;
const experienceArt:Record<string,string>={Culture:'culture',Nature:'nature',Beaches:'beach',Adventure:'adventure',Food:'food',Relaxation:'beach',Photography:'nature'};
const experienceIcons:Record<string,string>={Culture:'◈',Nature:'♧',Beaches:'☀',Adventure:'△',Food:'♨',Nightlife:'☾',Shopping:'◇',Relaxation:'≈',Photography:'◎'};
export function StudioOverview({profile,ready,totalDays,route,group,privateMode,busy,onEdit,onTab,onGroup,onGenerate,canGenerate}:{profile:Profile;ready:boolean;totalDays:number;route:{city:string;nights:number}[];group:boolean;privateMode:boolean;busy:boolean;onEdit:(key:string)=>void;onTab:(tab:Tab)=>void;onGroup:()=>void;onGenerate:()=>void;canGenerate:boolean}){
 const confirmed=(key:string)=>stepValid(key,profile)&&!profile.suggested_fields.includes(key);
 const pax=confirmed('travellers')?profile.adults+profile.children:0;
 const days=confirmed('dates')?duration(profile):0;
 const budget=confirmed('budget')&&!profile.budget_flexible&&profile.budget_per_person>0;
 const fields=[['dates','Travel dates','▦'],['budget','Budget per person','◎'],['pace','Travel pace','↗'],['interests','Experience type','△'],['stay','Accommodation','▤']];
 const interests=profile.interests.filter(v=>v!=='Let Mio suggest');
 const showInterests=interests.length?interests:['Culture','Nature','Beaches'];
 const detail=(key:string,fallback:string)=>confirmed(key)?labelFor(key,profile):fallback;
 return <div className="studio-overview">
 <div className="studio-metrics">
 <div><span>▦ &nbsp; DESTINATION</span><strong>{profile.destination||'Your next escape'}</strong><small>{days>0?`${days-1} nights / ${days} days`:'Choose travel dates'}</small></div>
 <div><span>♙ &nbsp; TRAVELLERS</span><strong>{pax?`${profile.adults} adult${profile.adults===1?'':'s'}${profile.children?` + ${profile.children} child${profile.children===1?'':'ren'}`:''}`:'Your party'}</strong></div>
 <div><span>◇ &nbsp; TRIP TYPE</span><strong>{detail('trip_type','Your choice')}</strong></div>
 <div><span>▤ &nbsp; STAY PREFERENCE</span><strong>{detail('stay','Choose a stay')}</strong></div>
 <div><span>♧ &nbsp; DIETARY PREFERENCE</span><strong>{detail('diet','Your preference')}</strong></div>
 <button type="button" className="secondary studio-edit-all" disabled={busy} onClick={()=>group?onGroup():onTab('profile')}>Edit preferences ↗</button>
 </div>
 <div className="studio-overview-grid">
 <div className="studio-card studio-preferences"><div className="studio-card-head"><h3>Your trip preferences</h3></div><div className="studio-preference-grid">{fields.map(([key,label,icon])=><button type="button" key={key} disabled={busy||group} onClick={()=>onEdit(key)}><span className="editorial-field-icon" aria-hidden="true">{icon}</span><span><small>{label}</small><strong>{detail(key,'Choose preference')}</strong></span><span className={confirmed(key)?'editorial-check':'editorial-unset'} aria-hidden="true">{confirmed(key)?'✓':'›'}</span></button>)}</div><button type="button" className="secondary studio-wide" disabled={busy} onClick={()=>group?onGroup():onTab('profile')}>Refine preferences ↗</button></div>
 <div className="studio-card studio-route"><div className="studio-card-head"><h3>Suggested route</h3><button type="button" className="secondary" disabled={busy||group} onClick={()=>onTab('route')}>Edit ↗</button></div>{route.length?<div className="studio-route-stops">{route.map((stop,i)=><div key={stop.city}><div className="editorial-route-icon" aria-hidden="true">{String(i+1).padStart(2,'0')}</div><strong>{stop.city}</strong><small>{stop.nights} night{stop.nights===1?'':'s'}</small></div>)}</div>:<p>Choose cities and overnight stays, or let Mio suggest a route.</p>}<small>Planning route · transport not verified</small></div>
 <div className="studio-card studio-experiences"><div className="studio-card-head"><h3>Curated experiences for you</h3><button type="button" className="secondary" disabled={busy||group} onClick={()=>privateMode?onTab('experiences'):onEdit('interests')}>Add / manage ↗</button></div><div className="studio-experience-grid">{showInterests.map((v,i)=><div className="studio-experience" key={v}><div className="editorial-experience-photo" style={{backgroundImage:`url(${experienceArt[v]?`/mio/studio/${experienceArt[v]}.webp`:`/mio/dest${[1,4,0,3,2,5][i%6]}.svg`})`}}><span aria-hidden="true">{experienceIcons[v]||'✧'}</span></div><strong>{v}</strong><small>{interests.length?'Selected interest':'Inspiration'}</small></div>)}</div><small className="studio-theme-note">Illustrative imagery · not confirmed inclusions</small></div>
 <div className="studio-card studio-plan"><div className="studio-card-head"><h3>{ready?'Draft itinerary':'Your itinerary awaits'}</h3>{ready&&<small>{totalDays} days</small>}</div>{ready?<div className="studio-day-list">{Array.from({length:Math.min(14,Math.max(1,totalDays))},(_,i)=><div key={i}><span>DAY {String(i+1).padStart(2,'0')}</span><strong>{i===0?'Preview after contact details':'Locked · verify WhatsApp'}</strong></div>)}</div>:<p>Complete your travel details to create your personalised plan.</p>}<button className="studio-wide" type="button" disabled={busy||(!ready&&!group&&!canGenerate)} onClick={()=>group?onGroup():ready?onTab('itinerary'):onGenerate()}>{group?'Explore group tours':ready?'View itinerary':'Build itinerary'} →</button><small>Full itinerary and PDF require WhatsApp verification.</small></div>
 <div className="studio-card studio-budget"><div className="studio-card-head"><h3>Trip budget</h3></div><div className="studio-budget-amount">{budget?money(profile.budget_per_person):profile.budget_flexible?'Flexible':'Not confirmed'}</div><small>Per person · planning allowance</small>{budget&&pax>0&&<p className="editorial-total"><strong>{money(profile.budget_per_person*pax)}</strong><br/>For {pax} travellers</p>}{profile.inclusions.length>0&&<div className="editorial-inclusions"><small>Requested inclusions</small>{profile.inclusions.map(v=><p key={v}>✓ &nbsp; {v}</p>)}</div>}<div className="studio-budget-notice">Not a quote. Affordability, prices and availability require verification.</div><button className="secondary studio-wide" type="button" disabled={busy||group} onClick={()=>onEdit('budget')}>Review budget ↗</button></div>
 </div></div>;
}
