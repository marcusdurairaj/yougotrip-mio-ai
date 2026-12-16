/** @typedef {{city:string,country:string,description:string,tags:string[]}} City */
/** @typedef {{city:string,nights:number}} Stop */
const c=(city,country,description,tags)=>({city,country,description,tags});
const catalog={
 'bali':[c('Ubud','Indonesia','Rice terraces, art and nature',['Nature','Culture','Relaxation']),c('Seminyak','Indonesia','Beach clubs, dining and villas',['Beaches','Nightlife','Food']),c('Nusa Dua','Indonesia','Resort beaches and water experiences',['Beaches','Relaxation']),c('Uluwatu','Indonesia','Clifftop landscapes and coastal culture',['Nature','Beaches','Photography'])],
 'japan korea':[c('Tokyo','Japan','City culture, shopping and food',['Shopping','Food','Nightlife']),c('Kyoto','Japan','Historic districts and gardens',['Culture','Nature','Photography']),c('Osaka','Japan','Food and urban experiences',['Food','Nightlife','Shopping']),c('Seoul','South Korea','Palaces, markets and city culture',['Culture','Shopping','Food']),c('Busan','South Korea','Coastal scenery and markets',['Beaches','Nature','Food'])],
 'malaysia singapore':[c('Kuala Lumpur','Malaysia','City landmarks and food',['Culture','Food','Shopping']),c('Penang','Malaysia','Heritage streets and local cuisine',['Culture','Food']),c('Singapore','Singapore','Gardens, attractions and city experiences',['Nature','Shopping','Culture'])],
 'vietnam':[c('Hanoi','Vietnam','Old Quarter and culture',['Culture','Food']),c('Da Nang','Vietnam','Coastal city and nearby heritage',['Beaches','Nature']),c('Hoi An','Vietnam','Lantern streets and heritage',['Culture','Photography']),c('Ho Chi Minh City','Vietnam','City life and food',['Food','Shopping','Culture'])],
 'kashmir':[c('Srinagar','India','Lakes, gardens and local culture',['Nature','Culture']),c('Gulmarg','India','Mountain scenery',['Nature','Adventure']),c('Pahalgam','India','Valleys and scenic walks',['Nature','Relaxation'])],
 'thailand':[c('Bangkok','Thailand','Temples, food and shopping',['Culture','Food','Shopping']),c('Phuket','Thailand','Beaches and island experiences',['Beaches','Relaxation']),c('Krabi','Thailand','Coastal scenery and islands',['Nature','Beaches']),c('Chiang Mai','Thailand','Culture and mountain landscapes',['Culture','Nature'])]
};
export function destinationKey(d){
 const key=String(d||'').toLowerCase().replace(/\band\b|&|\+|\//g,' ').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
 const aliases={'south korea':'korea','republic of korea':'korea','japan south korea':'japan korea','south korea japan':'japan korea','korea japan':'japan korea','singapore malaysia':'malaysia singapore'};
 return aliases[key]||key;
}
// Single-country itineraries must never inherit cities from the other country.
catalog.japan=catalog['japan korea'].filter(x=>x.country==='Japan');
catalog.korea=catalog['japan korea'].filter(x=>x.country==='South Korea');
catalog.malaysia=catalog['malaysia singapore'].filter(x=>x.country==='Malaysia');
catalog.singapore=catalog['malaysia singapore'].filter(x=>x.country==='Singapore');
/** @returns {City[]} */
export function citiesFor(destination){return catalog[destinationKey(destination)]||[];}
/** @returns {City[]} */
export function rankedCities(destination,interests=[]){return [...citiesFor(destination)].sort((a,b)=>b.tags.filter(t=>interests.includes(t)).length-a.tags.filter(t=>interests.includes(t)).length);}
/** @param {unknown} raw @param {string} destination @param {number} days */
export function validateRoute(raw,destination,days){
 if(!Array.isArray(raw))return 'Invalid city route.';
 if(!raw.length)return null;
 const options=citiesFor(destination),seen=new Set(),countries=new Set();let total=0,lastCountry='';
 if(!Number.isInteger(days)||days<2||days>14)return 'Select travel dates of 2–14 days before allocating nights.';
 for(const s of raw){const city=options.find(x=>x.city===s?.city);if(!city||seen.has(s.city)||!Number.isInteger(s.nights)||s.nights<1||s.nights>13)return 'Select unique supported cities with positive whole nights.';seen.add(s.city);total+=s.nights;if(city.country!==lastCountry){if(countries.has(city.country))return 'Keep stays in each country together to avoid international backtracking.';countries.add(city.country);lastCountry=city.country;}}
 if(total!==days-1)return `Allocate exactly ${days-1} nights (currently ${total}).`;
 if(new Set(options.map(x=>x.country)).size!==countries.size)return 'Include at least one city in each destination country.';
 return null;
}
/** @param {Stop[]} stops @returns {{day:number,city:string}[]} */
export function dayAssignments(stops){const out=[];for(const s of stops){for(let n=0;n<s.nights;n++)out.push({day:out.length+1,city:s.city});}if(stops.length)out.push({day:out.length+1,city:stops[stops.length-1].city});return out;}
/** @param {Stop[]} stops @param {Array<{day:number,city?:string}>} itinerary */
export function matchesRoute(stops,itinerary){if(!stops.length)return true;const expected=dayAssignments(stops);return itinerary.length===expected.length&&expected.every((x,i)=>itinerary[i]?.day===x.day&&itinerary[i]?.city===x.city);}
