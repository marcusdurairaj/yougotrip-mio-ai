// Visual state is derived only from confirmed, validated answers, never drafts.
export const journeySteps=['destination','occasion','trip_type','travellers','departure_city','dates','budget','interests','pace','stay','diet'];
export function confirmJourney(previous,key){return journeySteps.includes(key)?[...new Set([...previous,key])]:[...previous];}
export function mergeJourney(previous,validKeys){return journeySteps.filter(k=>validKeys.includes(k));}
export function journeyStage(keys,planning,ready){
 if(ready)return 'arrival'; if(planning)return 'flight';
 const has=k=>keys.includes(k);
 if(journeySteps.every(has))return 'boarding';
 if(has('departure_city')&&has('dates'))return 'checkin';
 if(has('departure_city')||has('dates'))return 'road';
 return 'packing';
}
export const journeyLabels={packing:'Pack your bags',road:'On the way to the airport',checkin:'Airport check-in',boarding:'Ready to board',flight:'Your itinerary is taking shape',arrival:'Welcome to your destination'};
