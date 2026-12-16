import {retrieveTravel,answer,interpretTravel,localiseTravelReply} from './service.mjs';
import {duration,labelFor,stepValid,steps,questionFor} from './planner.mjs';
import {chooseReplyLanguage} from './reply-language.mjs';
import {processTravelChat} from './travel-response.mjs';
import {planSummary} from './core.mjs';
import {matchesRoute} from './route-plan.mjs';
/** Shared consultation pipeline. Caller owns session persistence; no images or session writes here.
 * @param {any} input @param {any} deps @returns {Promise<any>} */
export async function runConsultationTurn({history,message,trip,today,isPlan,planning,route},deps={retrieveTravel,answer,interpretTravel,localiseTravelReply}){
 const {retrieveTravel,answer,interpretTravel,localiseTravelReply}=deps;
  const previousUser=history.filter((m)=>m.role==='user').at(-1)?.content||'';
  const priorLanguage=history.filter((m)=>m.role==='assistant'&&m.metadata?.reply_language).at(-1)?.metadata?.reply_language||'';
  const semantic=isPlan?null:await interpretTravel(message,{today,profile:trip,reply_language:priorLanguage,previous_user_messages:history.filter((m)=>m.role==='user').slice(-3).map((m)=>m.content)});
  const replyLanguage=chooseReplyLanguage(semantic?.language,priorLanguage);
  const docs=await retrieveTravel(message,{mode:isPlan?'plan':'chat',profile:trip,previousUser,semantic});
  const context={...planning,semantic_intent:semantic,reply_language:replyLanguage};
  let result=await answer(history,message,docs,context);
  if(isPlan){
    const expected=duration(trip);
    const reason=r=>!Array.isArray(r?.itinerary)||r.itinerary.length!==expected?'day_count':!matchesRoute(route,r.itinerary)?'city_route':null;
    const firstFailure=reason(result);
    if(firstFailure){
      console.warn('Mio plan validation:',{attempt:1,reason:firstFailure,expectedDays:expected,receivedDays:Array.isArray(result?.itinerary)?result.itinerary.length:0});
      result=await answer(history,message,docs,{...context,plan_retry:{reason:firstFailure,expected_days:expected,instruction:'Generate the entire itinerary again, with exactly the expected number of consecutive days and the exact selected city assignments. Do not return an empty itinerary or a partial plan.'}});
      const secondFailure=reason(result);
      if(secondFailure){
        console.warn('Mio plan validation:',{attempt:2,reason:secondFailure,expectedDays:expected,receivedDays:Array.isArray(result?.itinerary)?result.itinerary.length:0});
        return {planError:secondFailure==='day_count'?'Mio could not produce a complete itinerary. Please try again.':'Mio did not match your selected city route. Please regenerate.'};
      }
    }
  }
  const sync=isPlan?{profile:trip,changed:[],rejected:[],planning:true}:processTravelChat(result,trip,message,today,semantic);
  if(!isPlan){const p=sync.profile;result.lead={destination:p.destination||null,travel_month:stepValid('dates',p,today)?new Date(p.start+'T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):null,travellers:stepValid('travellers',p,today)?labelFor('travellers',p):null,departure_city:p.departure_city||null,budget:stepValid('budget',p,today)?labelFor('budget',p):null,trip_type:p.suggested_fields.includes('trip_type')?null:p.trip_type||null};}
  if(isPlan){
    if(result.itinerary.length!==duration(trip))return {planError:'Mio could not produce a complete itinerary. Please try again.'};
    if(!matchesRoute(route,result.itinerary))return {planError:'Mio did not match your selected city route. Please regenerate.'};
    result.reply=planSummary(duration(trip));
    result.lead={destination:trip.destination,travel_month:new Date(trip.start+'T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}),travellers:labelFor('travellers',trip),departure_city:trip.departure_city,budget:labelFor('budget',trip),trip_type:trip.trip_type};
  }
  const headings=Object.fromEntries(steps.map(s=>[s.key,questionFor(s.key,sync.profile)]));
  const localised=await localiseTravelReply(result.reply,headings,replyLanguage);
  result.reply=localised.reply;
 return {result,sync,replyLanguage,localised,docs};
}
