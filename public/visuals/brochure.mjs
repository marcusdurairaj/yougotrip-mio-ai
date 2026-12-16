// Presentation-only helpers. Never modify itinerary content or image descriptors.
export function dayDate(start, day) {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(start)) || !Number.isInteger(day) || day<1 || day>366) return '';
 const d=new Date(start+'T00:00:00Z');
 if(!Number.isFinite(d.getTime()) || d.toISOString().slice(0,10)!==start)return '';
 d.setUTCDate(d.getUTCDate()+day-1);
 return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(d);
}
export function dayTitle(description, day) {
 const t=String(description||'').trim();
 const first=t.split(/[:\n]|\.\s/)[0].trim();
 return first && first.length<=94 ? first : `Day ${day} itinerary`;
}
// Labels describe mentions only; they do not imply an activity is included.
export function activityTags(text) {
 const t=String(text||'');
 /** @type {[string, RegExp][]} */
 const patterns=[
 ['Flights',/\b(flight|flights|airfare|airport)\b/i],
 ['Transfers',/\b(transfer|transfers|coach|train|rail|drive)\b/i],
 ['Culture',/\b(temple|palace|shrine|museum|heritage)\b/i],
 ['Nature',/\b(mountain|lake|waterfall|forest|garden|beach|glacier)\b/i],
 ['Meals',/\b(meals|breakfast|lunch|dinner)\b/i],
 ['Shopping',/\b(shopping|market|mall)\b/i],
 ['Stay',/\b(hotel|resort|accommodation|check-in)\b/i],
 ['Cruise',/\b(cruise|boat|ferry)\b/i]
 ];
 return patterns.filter(([,re])=>re.test(t)).map(([label])=>label).slice(0,5);
}
