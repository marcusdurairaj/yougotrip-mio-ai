import {applySemanticResult} from './semantic-travel.mjs';
import {mergeNaturalBrief,guardExtraction,briefReply} from './natural-brief.mjs';
/** @param {any} result @param {any} trip @param {string} message @param {string} today @param {any} [semantic] */
export function processTravelChat(result,trip,message,today,semantic=null){
 // An unresolved place choice must never silently launch a package search for the old destination.
 if(semantic?.destination_status==='ambiguous'&&semantic.intent==='planning'){
  result.reply=semantic.clarification||result.reply||'Which destination did you mean?';result.itinerary=[];result.profile_patch={};
  return {profile:trip,changed:[],rejected:[],planning:false};
 }
 const interpreted=applySemanticResult(result,semantic);
 Object.assign(result,interpreted);
 const semanticPlanning=semantic?.intent==='planning';
 const semanticInfo=['company_information','general_information','other'].includes(semantic?.intent);
 const patch={...(result.profile_patch||{})};
 const directFamily=/\b(?:my|our|with (?:my|our)|a) family\b|\bfamily (?:of|trip|holiday|vacation|tour)\b/i.test(message);
 const count=/\bfamily of (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)\b/i.exec(message);
 const numbers=['','one','two','three','four','five','six','seven','eight','nine','ten'];
 const party=semanticPlanning&&semantic.party_size?semantic.party_size:count?(Number(count[1])||numbers.indexOf(count[1].toLowerCase())):0;
 const explicitGroup=/\b(?:prefer|want|choose|join|select|book|take|like)\s+(?:to\s+)?(?:join\s+)?(?:us\s+in\s+)?(?:a\s+|the\s+|your\s+|our\s+|yougotrip(?:'s)?\s+)*(?:group tour|group trip|group departure)\b/i.test(message);
 const explicitPrivate=/\b(?:prefer|want|choose|select|book|like)\s+(?:a\s+|the\s+|to\s+)?(?:private (?:tour|trip|holiday)|fit package)\b/i.test(message);
 const negated=/\b(?:not|don't|do not|rather than|instead of|no)\b/i.test(message);
 if(directFamily&&!patch.occasion)patch.occasion='Family holiday';
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const monthYear=new RegExp('\\b(?:in|during)\\s+('+months.join('|')+')\\s+(20\\d{2})\\b','i').exec(message);
 if(monthYear&&!/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(message)){patch.travel_month=months.indexOf(monthYear[1].toLowerCase())+1;patch.travel_year=Number(monthYear[2]);patch.month_part='any';patch.start=null;patch.end=null;}
 if(!semantic?.trip_type&&!negated&&explicitGroup&&!explicitPrivate)patch.trip_type='Group tour';
 if(!semantic?.trip_type&&!negated&&explicitPrivate&&!explicitGroup)patch.trip_type='Private / FIT';
 if(party>0&&party<=50&&!(semanticPlanning&&semantic.composition_explicit)&&!/\b(?:adults?|child(?:ren)?|kids?|infants?)\b/i.test(message)){patch.adults=null;patch.children=null;patch.child_ages=null;}
 // An explicit personal travel brief is planning even if RAG makes the model label it company_information.
 // Do not turn ordinary questions about a package into a new trip.
 const personalPlan=/\b(?:we|i|my family|our family)\b[^.!?]{0,100}\b(?:planning|plan|want|would like|hope|intend)\s+(?:to\s+)?(?:visit|travel|go|take|book)\b/i.test(message);
 const choiceOnly=/^\s*(?:join (?:our |your |a |the |yougotrip )?group tour|(?:build|create|plan) (?:my|our|a) (?:own )?private (?:trip|holiday|itinerary))\s*[.!]?\s*$/i.test(message);
 const personalChoice=(!negated&&(explicitGroup||explicitPrivate)&&!!trip.destination)||choiceOnly;
 const planning=!semanticInfo&&(result.response_kind==='planning'||(!result.response_kind&&patch.planning_request===true)||personalPlan||personalChoice);
 if(planning){
  patch.planning_request=true;
  if(!semantic?.trip_type&&choiceOnly&&!negated)patch.trip_type=/private/i.test(message)?'Private / FIT':'Group tour';
  // Narrow fallback for explicit English destination phrases when an informational classification returned null fields.
  if(!patch.destination&&personalPlan){const d=/\b(?:visit|travel to|go to)\s+([^.!?\n,;]+?)(?=\s+(?:in|during|from|for|with|on)\b|[.!?,;]|$)/i.exec(message);if(d&&d[1].trim().length<=100)patch.destination=d[1].trim();}
  if(patch.budget_mentioned==null&&patch.budget_per_person==null){const b=/\bbudget\s*(?:is|of|:)?\s*(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d+)?)(?:\s*(lakhs?|lacs?|crores?|thousand))?/i.exec(message);if(b){const scale=/^(?:lakh|lac)/i.test(b[2]||'')?100000:/^crore/i.test(b[2]||'')?10000000:/^thousand/i.test(b[2]||'')?1000:1;const amount=Number(b[1].replace(/,/g,''))*scale;if(Number.isSafeInteger(amount)&&amount>0&&amount<=100000000)patch.budget_mentioned=amount;}}
 }

 const hasSplit=((semanticPlanning&&semantic.composition_explicit)||/\b(?:adults?|child(?:ren)?|kids?|infants?)\b/i.test(message))&&Number.isInteger(patch.adults)&&Number.isInteger(patch.children);
 const base=hasSplit?{...trip,party_size_hint:0}:trip;
 if(planning)result.response_kind='planning';
 const sync=planning?mergeNaturalBrief(base,guardExtraction(message,patch),today):{profile:trip,changed:[],rejected:[]};
 if(planning&&party>0&&party<=50){sync.profile.party_size_hint=party;if(sync.profile.adults+sync.profile.children!==party){sync.profile.adults=0;sync.profile.children=0;sync.profile.child_ages=[];}if(!sync.changed.includes('travellers'))sync.changed.push('travellers');}
 result.itinerary=[];
 // Informational questions never change trip state. Preserve substantive answers
 // even when the retrieval result was empty or a new trip field was captured.
 if(planning){const recap=briefReply(sync.profile,sync.changed,sync.rejected,today);result.reply=sync.profile.trip_type==='Group tour'&&!sync.profile.suggested_fields.includes('trip_type')?`I’ll check YouGoTrip’s published group packages for your destination and travel window. The scheduled itinerary, hotels and activities are fixed. You can review the published plan and tell us your dietary preference, or switch to a private holiday.${sync.profile.party_size_hint?` Travelling party: ${sync.profile.party_size_hint}.`:''}`:[result.reply?.trim(),recap].filter(Boolean).join('\n\n');}
 return {...sync,planning};
}
