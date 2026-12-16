// Shared unverified preview contract; no unlock or export capability in this phase.
export function validPreview(data,total,firstCity){
 const p=data?.preview,d=data?.itinerary?.[0];
 return p?.locked===true&&Number.isInteger(total)&&total>=1&&p.total_days===total&&typeof p.itinerary_id==='string'&&/^[a-f0-9-]{36}$/.test(p.itinerary_id)&&typeof p.summary==='string'&&Array.isArray(data.itinerary)&&data.itinerary.length===1&&d?.day===1&&typeof d.title==='string'&&typeof d.city==='string'&&(!firstCity||firstCity===d.city)&&Array.isArray(d.activities)&&d.activities.length>0&&d.activities.every(a=>typeof a==='string');
}
export const lockedMessage='Verify your WhatsApp number to unlock the full itinerary and PDF. Free access; no payment required.';
