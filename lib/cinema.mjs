// Real footage / offline-rendered cinematics, supplied as local assets.
export const scenes = Object.freeze({
 packing:{clip:'packing',label:'Before you leave',headline:'Every journey begins with a dream.',description:'Make this holiday yours.',position:'50% 50%'},
 road:{clip:'road',label:'En route',headline:'The world is waiting.',description:'Your departure is taking shape.',position:'50% 50%'},
 checkin:{clip:'checkin',label:'At the terminal',headline:'A little closer to adventure.',description:'Make the details personal.',position:'50% 50%'},
 boarding:{clip:'boarding',label:'Ready to board',headline:'Your next chapter awaits.',description:'Review your preferences before departure.',position:'50% 50%'},
 flight:{clip:'takeoff',label:'In flight',headline:'Above the ordinary.',description:'Mio is preparing your personalised itinerary.',position:'50% 50%'},
 arrival:{clip:'arrival',label:'Touchdown',headline:'Welcome to your next adventure.',description:'Your draft itinerary is ready to explore.',position:'50% 50%'}
});
export function sceneClip(stage,airborne=false){return stage==='flight'&&airborne?'flight':(scenes[stage]?.clip||'packing');}
export function mediaPath(clip){return '/mio/cinema/'+clip+'.mp4';}
export function progressPercent(confirmed,planning,ready){return ready?100:planning?94:Math.min(90,Math.max(0,confirmed/11*90));}
