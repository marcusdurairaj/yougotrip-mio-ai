import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {NextRequest,NextResponse} from 'next/server';
import {createHash,randomBytes} from 'node:crypto';
import {db} from '../../../lib/service.mjs';
import {cleanProfile,missing,duration,localToday} from '../../../lib/planner.mjs';
import {runConsultationTurn} from '../../../lib/consultation-turn.mjs';
import {savePrivatePreview,sanitizeConsultation,previewChatInstruction} from '../../../lib/itinerary-preview.mjs';
import {validateMessage} from '../../../lib/core.mjs';
import {validateWishlist} from '../../../public/private-builder/wishlist.mjs';
import {assessPrivateBudget,budgetReviewKey,preliminaryBudget} from '../../../lib/budget-feasibility.mjs';
import {optimiseBudget} from '../../../lib/budget-optimisation.mjs';
import {destinationAlternatives} from '../../../lib/destination-alternatives.mjs';
import {dynamicRecords,loadRateSheets} from '../../../lib/dynamic-cost.mjs';
import {multiCityRecords,multiCityReferences,loadMultiCityRateSheets} from '../../../lib/multi-city-cost.mjs';
import {loadBudgetRecords} from '../../../lib/budget-knowledge.mjs';
import budgetRanges from '../../../knowledge/private-budget-ranges.json';
import {validateRoute,dayAssignments,citiesFor} from '../../../lib/route-plan.mjs';
export const runtime='nodejs';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export async function POST(req:NextRequest){
 try{
  const gate=await authorizePlanner(req,'chat',db);if(gate)return NextResponse.json({error:gate.error},{status:gate.status});
  const text=await req.text();if(text.length>40000)return NextResponse.json({error:'Request too large.'},{status:413});
  let input;try{input=JSON.parse(text);}catch{return NextResponse.json({error:'Invalid request.'},{status:400});}
  if(!input||typeof input!=='object'||Array.isArray(input))return NextResponse.json({error:'Invalid request.'},{status:400});
  const {message,mode,profile,route=[],private_customization,budget_review_key}=input;
  if(!['chat','plan','budget_preview','budget_final_preview'].includes(mode))return NextResponse.json({error:'Invalid mode.'},{status:400});
  const isReview=mode==='budget_final_preview';
  const isPlan=mode==='plan'||isReview;
  const trip=cleanProfile(profile);
  const today=localToday();
  if(mode==='budget_preview'){
   const records=await loadBudgetRecords(budgetRanges,today),sheets=await loadRateSheets(today),multi=await loadMultiCityRateSheets(today);
   const multipleCountries=new Set(citiesFor(trip.destination).map(c=>c.country)).size>1;
   const singles=multipleCountries?[]:dynamicRecords(trip,[],undefined,sheets,today,true);
   const assessment=preliminaryBudget(trip,records,today,[...singles,...multiCityReferences(trip,multi,today)]);
   return NextResponse.json({assessment:{...assessment,alternatives:optimiseBudget(trip,records,multipleCountries?[]:sheets,today,assessment),destinationAlternatives:destinationAlternatives(trip,records,sheets,today,assessment)}});
  }
  if(isPlan&&(trip.trip_type==='Group tour'||trip.trip_type==='Flexible'))return NextResponse.json({error:'Choose a published group itinerary or explicitly switch to Private / FIT before generating a custom itinerary.'},{status:400});
  if(isPlan && missing(trip,today).length) return NextResponse.json({error:'Complete the guided trip details first.',missing:missing(trip,today)},{status:400});
  const routeError=validateRoute(route,trip.destination,duration(trip));
  if(isPlan&&routeError)return NextResponse.json({error:routeError},{status:400});
  let wishlist;
  if(isPlan&&private_customization!==undefined){try{wishlist=validateWishlist(private_customization,trip);}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Invalid experience requests.'},{status:400});}}
  if(isPlan){
   const records=await loadBudgetRecords(budgetRanges,today);
   const dynamic=route.length>1?multiCityRecords(trip,route,wishlist,await loadMultiCityRateSheets(today),today):dynamicRecords(trip,route,wishlist,await loadRateSheets(today),today);
   const assessment=assessPrivateBudget(trip,route,wishlist,records,today,dynamic);
   const review_key=budgetReviewKey(trip,route,wishlist,assessment);
   if(isReview)return NextResponse.json({assessment,review_key});
   if(budget_review_key!==review_key)return NextResponse.json({code:'BUDGET_REVIEW_REQUIRED',error:'Review the budget assessment before generating.',assessment,review_key},{status:409});
  }
  const planning=isPlan?{mode:'plan',today,customer_profile:trip,days:duration(trip),selected_route:route,day_assignments:dayAssignments(route),private_customization:wishlist,access_policy:'Keep Day 1 self-contained. Do not include later daily schedules or later-day activities in its title or activity text.',budget_guidance:'Respect the customer budget as a target. For delegated accommodation, prioritise practical cost-conscious options; never claim affordability without a verified applicable estimate. Preserve explicit hotel choices.'}:{mode:'chat',today,customer_profile:trip,selected_route:routeError?[]:route,access_policy:previewChatInstruction};
  if(!validateMessage(message))return NextResponse.json({error:'Enter a message of 1–2000 characters'},{status:400});
  let token=req.cookies.get('mio_session')?.value;
  let session=token&&/^[a-f0-9]{64}$/.test(token)?(await db(`mio_sessions?token_hash=eq.${hash(token)}&select=id`))[0]:null;
  if(!session){token=randomBytes(32).toString('hex');session=(await db('mio_sessions',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({token_hash:hash(token)})}))[0];}
  const history=(await db(`mio_messages?session_id=eq.${session.id}&select=role,content,metadata&order=id.desc&limit=12`)).reverse();
  const turn=await runConsultationTurn({history,message,trip,today,isPlan,planning,route});
  if('planError' in turn&&turn.planError)return NextResponse.json({error:turn.planError},{status:502});
  const {result,sync,replyLanguage,localised,docs}=turn;
  const projection=isPlan?await savePrivatePreview(db,session.id,result,trip,route,wishlist,replyLanguage):null;
  const visible=isPlan?{reply:projection!.preview.summary,lead:result.lead,escalation_required:result.escalation_required,...projection}:sanitizeConsultation(result);
  await db('mio_messages',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify([{session_id:session.id,role:'user',content:message,metadata:{planner:sync.profile} },{session_id:session.id,role:'assistant',content:visible.reply,metadata:{reply_language:replyLanguage,source_ids:result.source_ids,escalation_required:result.escalation_required,lead:result.lead,itinerary_preview:projection?.preview||null,route:isPlan?route:[],planner:sync.profile}}])});
  const response=NextResponse.json({...visible,reply_language:replyLanguage,localized_questions:localised.questions,profile:sync.profile,planning_request:sync.planning,profile_changed:sync.changed,profile_rejected:sync.rejected,sources:isPlan?[]:docs.filter((d:{id:string})=>result.source_ids.includes(d.id)).map((d:{id:string,title:string})=>({id:d.id,title:d.title}))},{headers:{'Cache-Control':'private, no-store'}});
  response.cookies.set('mio_session',token!,{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:86400});return response;
 }catch(e){console.error('Mio request failed:',e instanceof Error?e.message:'Unknown error');return NextResponse.json({error:'Mio is temporarily unavailable. Check the server configuration.'},{status:503});}
}

// Start a fresh conversation without deleting previously stored messages.
export async function DELETE(req:NextRequest){
 try{
  const gate=await authorizePlanner(req,'reset',db);if(gate)return NextResponse.json({error:gate.error},{status:gate.status});
  const response=NextResponse.json({ok:true});
  response.cookies.set('mio_session','',{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:0});
  return response;
 }catch{return NextResponse.json({error:'Unable to reset session'},{status:503});}
}
