// Shared browser/server contract for optional private-tour experience requests.
export const MAX_WISHES=8;
export const MAX_WISH_LENGTH=100;
/** @typedef {{destination:string,include:string[],avoid:string[]}} Wishlist */
/** @returns {Wishlist} */
export function emptyWishlist(destination=''){return {destination,include:[],avoid:[]};}
export function privateTrip(profile){return profile?.trip_type==='Private / FIT'&&!!profile.destination&&!profile.suggested_fields?.includes('trip_type');}
const key=v=>v.normalize('NFKC').toLowerCase();
function normalise(value){if(typeof value!=='string'||/[\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(value))throw Error('Use a single-line experience request.');const v=value.trim().replace(/\s+/gu,' ');if(!v||v.length>MAX_WISH_LENGTH)throw Error(`Experience requests must contain 1–${MAX_WISH_LENGTH} characters.`);return v;}
/** Strict validation at the server boundary; never silently drop a contradictory selection. @returns {Wishlist} */
export function validateWishlist(raw,profile){
 if(raw===undefined)return emptyWishlist(profile.destination||'');
 if(!privateTrip(profile))throw Error('Experience customisation is only available for confirmed private holidays.');
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['destination','include','avoid'].includes(k))||raw.destination!==profile.destination)throw Error('Experience requests do not match the current destination. Review your wishlist.');
 const seen=new Set();
 const parse=list=>{if(!Array.isArray(list)||list.length>MAX_WISHES)throw Error(`Choose at most ${MAX_WISHES} requests in each list.`);return list.map(item=>{const v=normalise(item),k=key(v);if(seen.has(k))throw Error('An experience cannot be duplicated or both included and avoided.');seen.add(k);return v;});};
 return {destination:profile.destination,include:parse(raw.include),avoid:parse(raw.avoid)};
}
/** @returns {Wishlist} */
export function activeWishlist(profile,raw){return privateTrip(profile)&&raw?.destination===profile.destination?raw:emptyWishlist(profile.destination||'');}
/** @param {Wishlist} current @param {'include'|'avoid'} list @param {string} value @returns {Wishlist} */
export function addWish(current,list,value){if(list!=='include'&&list!=='avoid')throw Error('Invalid request list.');const v=normalise(value);const other=list==='include'?'avoid':'include';if(current[other].some(x=>key(x)===key(v)))throw Error('Remove this experience from the opposite list first.');if(current[list].some(x=>key(x)===key(v)))return current;if(current[list].length>=MAX_WISHES)throw Error(`Choose at most ${MAX_WISHES} requests in each list.`);return {...current,[list]:[...current[list],v]};}
/** @param {Wishlist} current @param {'include'|'avoid'} list @param {number} index @returns {Wishlist} */
export function removeWish(current,list,index){return {...current,[list]:current[list].filter((_,i)=>i!==index)};}
const ideas={Beaches:['Beach time','Coastal walks'],Culture:['Historic landmarks','Local markets'],Adventure:['Outdoor adventure','Guided nature walks'],Nature:['Scenic viewpoints','Nature walks'],Food:['Local cuisine','Food markets'],Nightlife:['Evening entertainment'],Shopping:['Local shopping'],Relaxation:['Free time','Slow mornings'],Photography:['Scenic photography stops']};
/** Generic ideas, not assertions that an attraction exists or is operating. @returns {string[]} */
export function experienceIdeas(interests=[]){return [...new Set([...interests.flatMap(x=>Object.hasOwn(ideas,x)?ideas[x]:[]),'Local sightseeing','Free time','Scenic viewpoints','Cultural experiences','Local cuisine'])].slice(0,8);}
/** @param {Wishlist} wishlist @returns {{label:string,items:string[]}[]} */
export function wishlistSections(wishlist){return [{label:'Experiences requested (not confirmed)',items:wishlist.include},{label:'Experiences to avoid (requested)',items:wishlist.avoid}].filter(s=>s.items.length);}
