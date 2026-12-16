'use client';
import {useId,useState} from 'react';
import CallbackPanel from './CallbackPanel';
import FeedbackPanel from './FeedbackPanel';
import UnlockPanel from './UnlockPanel';
import IntentPanel from './IntentPanel';
import type {ContactDraftRef} from './IntentPanel';
import {lockedMessage} from '../../public/itinerary-access/preview.mjs';
import {openItineraryPdf} from '../../public/visuals/pdf-export.mjs';
import ItineraryVisual from './ItineraryVisual';
import {dayDate,dayTitle,activityTags} from '../../public/visuals/brochure.mjs';
type Day={day:number;title?:string;city?:string;description?:string;activities?:string[]};
type Props={title:string;destination:string;subtitle:string;mode:'group'|'private';days:Day[];month:number;start?:string;code:string;active?:boolean;metadata?:string[];sections?:{label:string;items:string[]}[];notice?:string;preview?:{locked:true;total_days:number;summary:string;itinerary_id?:string};groupUnlock?:any;contactDraft?:ContactDraftRef;onCustomize?:(tab:'profile'|'route'|'experiences')=>void};
export default function VisualBrochure({title,destination,subtitle,mode,days:initialDays,month,start='',code,active=true,metadata=[],sections=[],notice='',preview:initialPreview,groupUnlock,contactDraft,onCustomize}:Props){
 const id=useId();const [exportError,setExportError]=useState(false);
 const unlockKey=JSON.stringify([initialPreview?.itinerary_id,groupUnlock,code]);
 const [unlocked,setUnlocked]=useState<{key:string;days:Day[]}|null>(null);
 const [capture,setCapture]=useState<{key:string;itinerary_id:string;phone:string}|null>(null);
 const captured=capture?.key===unlockKey?capture:null;
 const verified=unlocked?.key===unlockKey;
 const days=verified?unlocked.days:initialDays,preview=verified?undefined:initialPreview;
 if(initialPreview?.locked&&(initialPreview.itinerary_id||groupUnlock)&&!captured)return <section className="assistant" style={{padding:20,border:'1px solid #d8b36d',borderRadius:12}}><small>YOUR TRIP IS READY</small><div className="mio-access-steps" aria-label="Itinerary access progress"><span aria-current="step">1 · Contact details</span><span>2 · Day 1 preview</span><span>3 · Verify &amp; unlock</span></div><h2>View your itinerary</h2><p>Confirm your contact details to see Day 1. WhatsApp verification is separate and required only for the full itinerary and PDF.</p><IntentPanel contactDraft={contactDraft} code={code} itineraryId={initialPreview.itinerary_id} group={groupUnlock} onCaptured={result=>setCapture({key:unlockKey,...result})}/></section>;
 return <div className="mio-brochure">
  <div className="mio-brochure-hero">
   <ItineraryVisual active={active} code={code} descriptor={{kind:'cover',destination,title:mode==='group'?title:destination,month}}/>
   <div className="mio-hero-copy"><p className="mio-kicker">YOUGOTRIP / MIO AI</p><h2>{title}</h2><p>{subtitle}</p>{initialPreview?.locked&&<p className="mio-access-badge">{verified?'✓ WhatsApp verified · full itinerary unlocked':'Day 1 preview · full itinerary locked'}</p>}{metadata.filter(Boolean).length>0&&<ul className="mio-meta">{metadata.filter(Boolean).map((v,i)=><li key={i}>{v}</li>)}</ul>}<button type="button" className="mio-brochure-link" disabled={!!preview?.locked} onClick={()=>{if(preview?.locked)return;setExportError(!openItineraryPdf({title,destination,subtitle,mode,days,month,start,metadata,sections,notice},code));}}>{preview?.locked?'PDF locked':'Download PDF ↗'}</button>{exportError&&<p role="alert">Allow popups to open the PDF brochure.</p>}<a className="mio-brochure-link" href={`${'#'}${id}-days`}>Explore your journey ↓</a>{preview?.locked&&(preview.itinerary_id||groupUnlock)&&<a className="mio-brochure-link mio-unlock-link" href={`#${id}-unlock`}>Unlock full itinerary →</a>}<p className="mio-hero-note">AI-generated destination illustrations. Not actual supplier photography.</p></div>
  </div>
  {captured&&<CallbackPanel key={unlockKey} code={code} itineraryId={captured.itinerary_id}/>}
  <div className="mio-brochure-content" id={`${id}-days`}>{preview?.locked&&<section className="assistant" style={{padding:16,border:'1px solid #d8b36d',borderRadius:12}}><small>YOUR HOLIDAY AT A GLANCE</small><h2>Day 1 complimentary preview</h2><p>{preview.summary}</p></section>}<div className="mio-brochure-heading"><div><p className="mio-kicker">YOUR JOURNEY / DAY BY DAY</p><h2>Your itinerary</h2></div><span className="mio-visual-label">✦ AI visual itinerary</span></div><p className="mio-brochure-note">{mode==='group'?'Published programme · original approved text retained.':'Personalised illustrative plan · services and timings require verification.'} Select an image to enlarge it.</p>
   <nav className="mio-day-nav" aria-label="Jump to itinerary day">{days.map((d,i)=><a key={i} href={`#${id}-day-${i}`}>D{String(d.day).padStart(2,'0')}</a>)}</nav>
   <div className="mio-visual-days">{days.map((d,i)=>{const text=mode==='group'?(d.description||''):(d.activities||[]).join('; ');const titleText=d.title||dayTitle(text,d.day);const date=dayDate(start,d.day);return <article key={`${d.day}-${i}`} id={`${id}-day-${i}`} className="mio-photo-day"><ItineraryVisual active={active} code={code} descriptor={mode==='group'?{kind:'day',destination,title:`Day ${d.day} · ${title}`,description:d.description,month}:{kind:'day',destination,title:d.title||'',city:d.city,description:text,month}}/><div className="mio-day-copy"><p className="mio-day-number">DAY {String(d.day).padStart(2,'0')}{date?` · ${date}`:''}</p><details open><summary><h3>{titleText}</h3>{d.city&&<span className="mio-city">⌖ {d.city}</span>}<span className="mio-expand" aria-hidden="true"/></summary>{mode==='group'?<p className="mio-source-text">{d.description}</p>:<ul>{d.activities?.map((a,j)=><li key={j}>{a}</li>)}</ul>}</details><div className="mio-activity-tags" aria-label="Topics mentioned in this day">{activityTags(text).map(tag=><span key={tag}>{tag}</span>)}</div></div></article>;})}</div>
   {preview?.locked&&<section id={`${id}-unlock`} className="assistant mio-unlock-section" style={{padding:20,border:'1px solid #d8b36d',borderRadius:12,marginTop:16}}><small>PERSONALISED ITINERARY / PROTECTED</small>{preview.total_days>1&&<h2>Day 2–{preview.total_days} · Locked</h2>}<p>{lockedMessage}</p>{(preview.itinerary_id||groupUnlock)?<UnlockPanel key={unlockKey} code={code} itineraryId={captured?.itinerary_id||preview.itinerary_id} group={captured?undefined:groupUnlock} phone={captured?.phone} total={preview.total_days} mode={mode} onUnlock={days=>setUnlocked({key:unlockKey,days})}/>:<p>Select a current published departure, confirm travellers and dietary preference, then view your itinerary.</p>}</section>}
  </div>
  {captured&&<FeedbackPanel key={unlockKey} code={code} itineraryId={captured.itinerary_id} verified={verified} onCustomize={mode==='private'?onCustomize:undefined}/>}
 </div>;
}
