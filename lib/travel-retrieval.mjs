// Keep the actual customer question separate from profile metadata. Retrieve only
// approved, unexpired records via the existing SQL function.
/** @param {string} message @param {any} context */
export function travelQueries(message, context={}) {
 const raw=String(message||'').trim().slice(0,2000);
 const p=context.profile||{};
 const dest=String(p.destination||'').trim().slice(0,100);
 const last=String(context.previousUser||'').trim().slice(0,1000);
 const details=[dest,p.trip_type,p.start,p.end,p.route_notes,Array.isArray(p.inclusions)?p.inclusions.join(', '):''].filter(Boolean).join(' · ');
 const semantic=String(context.semantic?.search_query||'').trim().slice(0,600);
 const queries=context.mode==='plan'&&dest?[`${dest} travel itinerary, ${p.requested_days||''} days, ${details}`]:[raw];
 if(context.mode==='plan'&&dest)queries.push(`${dest} tour package itinerary, inclusions, accommodation, meals, sightseeing and transport`);
 else if(semantic&&semantic!==raw)queries.push(semantic);
 else if(dest)queries.push(`${dest}: ${raw}`);
 else if(last&&raw.length<180)queries.push(`${last}\nFollow-up question: ${raw}`);
 else if(raw)queries.push(`Travel destination, tour package or itinerary question: ${raw}`);
 return [...new Set(queries.filter(Boolean))].slice(0,2);
}
/** @param {string} message @param {any} context @param {{embedMany:Function,match:Function,threshold:number}} deps */
export async function searchTravelKnowledge(message,context,deps){
 const queries=travelQueries(message,context);
 if(!queries.length)return [];
 const vectors=await deps.embedMany(queries);
 if(!Array.isArray(vectors)||vectors.length!==queries.length)throw Error('Invalid query embeddings');
 const threshold=deps.threshold;
 const merge=lists=>{const seen=new Set(),out=[];for(let i=0;i<8;i++)for(const list of lists){const d=list[i];if(d&&!seen.has(d.id)){seen.add(d.id);out.push(d);}}return out.slice(0,8);};
 let lists=await Promise.all(vectors.map(v=>deps.match(v,threshold,5)));
 // Retry only an empty search. The lower threshold yields candidates, not facts;
 // the answer instructions require actual support before citing any candidate.
 if(lists.every(l=>!l.length)&&threshold>0.35)lists=await Promise.all(vectors.map(v=>deps.match(v,Math.max(.35,threshold-.1),5)));
 return merge(lists);
}
