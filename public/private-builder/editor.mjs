import {addWish,removeWish,experienceIdeas,MAX_WISH_LENGTH,MAX_WISHES} from './wishlist.mjs';
import {curatedSightseeing,sightseeingLabel,sightseeingRequest,discoverSightseeing,mergeSightseeing} from './sightseeing.mjs';
// Short-lived in-memory ideas only, never persisted.
const discoveryCache=new Map();
// Shared DOM editor: customer text is assigned with textContent, never interpolated as HTML.
/** @param {HTMLElement} host @param {{value: import('./wishlist.mjs').Wishlist, interests:string[],cities?:string[],code?:string,disabled?:boolean,onChange:(next:import('./wishlist.mjs').Wishlist)=>void}} options */
export function mountWishlist(host,{value,interests,cities=[],code='',disabled=false,onChange}){
 let current=value,disposed=false,pending=false,discoveryError='';
 let request;try{request=sightseeingRequest({destination:value.destination,cities});}catch{request=null;}
 const cacheKey=request?JSON.stringify(request):'';
 const starter=request?curatedSightseeing(request.destination,request.cities,interests):[];
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,action,off=false)=>{const b=el('button',text,'mio-wish-button');b.type='button';b.disabled=disabled||off;b.addEventListener('click',action);return b;};
 function render(){
  host.replaceChildren();const root=el('section','','mio-wish-panel');host.append(root);
  root.append(el('p','PRIVATE HOLIDAY / EXPERIENCE DESIGN','mio-wish-kicker'),el('h3','Make this holiday yours'),el('p','Choose optional experiences to prioritise or avoid. Suggestions are planning ideas, not verified attractions or bookings. Mio will plan around them where feasible.','mio-wish-note'));
  const status=el('p','','mio-wish-error');status.setAttribute('role','status');
  function apply(action){try{const next=action();if(next!==current){current=next;onChange(next);render();}else status.textContent='Already on your list.';}catch(e){status.textContent=e.message;}}
  const sightseeing=el('section','','mio-sightseeing');sightseeing.append(el('h4','Explore sightseeing in '+(request?.destination||'your destination')),el('p',cities.length?'Suggestions for your selected overnight cities. Nearby excursions may require transfers.':'Choose attractions for your destination, or select cities first to narrow suggestions.','mio-wish-note'));
  const aiIdeas=discoveryCache.get(cacheKey)||[];const ideas=mergeSightseeing(starter,aiIdeas);
  const cards=el('div','','mio-sightseeing-grid');
  for(const idea of ideas){const name=sightseeingLabel(idea),card=el('article','','mio-sightseeing-card');card.append(el('small',idea.city+' · '+idea.country+' · '+(idea.source==='ai'?'AI idea — unverified':'Starter idea — unverified')),el('strong',idea.name),el('p',idea.description,'mio-wish-note'));const actions=el('div','','mio-wish-chips');for(const list of ['include','avoid']){const exists=current[list].includes(name);actions.append(button(exists?(list==='include'?'✓ Prioritised':'✓ Avoiding'):(list==='include'?'+ Prioritise':'Avoid'),()=>apply(()=>addWish(current,list,name)),exists));}card.append(actions);cards.append(card);}
  if(!ideas.length)sightseeing.append(el('p','No starter suggestions for this destination or route. Add your own or request AI ideas.','mio-wish-note'));else sightseeing.append(cards);
  const discover=button(pending?'Discovering…':aiIdeas.length?'Refresh AI sightseeing ideas':'Discover more with AI',async()=>{if(pending||disposed||disabled||!code||!request)return;pending=true;discoveryError='';render();try{const result=await discoverSightseeing(request,code);if(discoveryCache.size>=12&&!discoveryCache.has(cacheKey))discoveryCache.delete(discoveryCache.keys().next().value);discoveryCache.set(cacheKey,result);if(!result.length)discoveryError='No additional ideas returned. Manual entry is available.';}catch(e){discoveryError=e.message;}finally{pending=false;if(!disposed&&host.isConnected)render();}},pending||!code||!request);sightseeing.append(discover,el('p','Optional: uses one text-model request. No images, live schedules, fares or bookings.','mio-wish-note'));if(discoveryError){const msg=el('p',discoveryError,'mio-wish-error');msg.setAttribute('role','status');sightseeing.append(msg);}root.append(sightseeing);
  const choices=el('div','','mio-wish-chips');for(const idea of experienceIdeas(interests)){const selected=current.include.includes(idea);const b=button(selected?'✓ '+idea:'+ '+idea,()=>apply(()=>addWish(current,'include',idea)),selected);choices.append(b);}root.append(choices);
  for(const list of ['include','avoid']){
   const box=el('div','','mio-wish-list');box.append(el('h4',list==='include'?'Prioritise these experiences':'Avoid these experiences'));
   const rows=el('ul','','mio-wish-rows');current[list].forEach((text,i)=>{const row=el('li');row.append(el('span',text),button('Remove',()=>apply(()=>removeWish(current,list,i))));rows.append(row);});if(!current[list].length)box.append(el('p','No requests yet.','mio-wish-note'));box.append(rows);
   const form=el('div','','mio-wish-entry'),label=el('label',list==='include'?'Add your own attraction or activity':'Add an activity or experience to avoid'),input=el('input');input.type='text';input.maxLength=MAX_WISH_LENGTH;input.disabled=disabled||current[list].length>=MAX_WISHES;input.placeholder=list==='include'?'e.g. a specific museum or viewpoint':'e.g. late-night activities';label.append(input);const add=()=>apply(()=>addWish(current,list,input.value));input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add();}});form.append(label,button('Add',add,current[list].length>=MAX_WISHES));box.append(form);root.append(box);
  }
  root.append(status,el('p','Changes apply to your next generated itinerary. Review the draft for feasibility and whether it meets your requests.','mio-wish-note'));
 }
 render();return ()=>{disposed=true;host.replaceChildren();};
}
