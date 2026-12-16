import {randomUUID} from 'node:crypto';
import {isId,validPhone} from './whatsapp-unlock.mjs';
const origin='YOUGOTRIP_MIO_AI';
const id=v=>/^\d+$/.test(String(v))&&Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
const safe=(v,n=300)=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f\[\]<>]/g,' ').trim().slice(0,n):'';
const list=v=>Array.isArray(v)?v.slice(0,20).map(s=>safe(s)).filter(Boolean).join(', '):'';
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v?v:'';
const integer=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000000?v:null;
export function bitrixConfig(env=process.env){
 if(env.MIO_BITRIX_ENABLED!=='true')return null;
 const u=new URL(env.MIO_BITRIX_WEBHOOK||'');
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||!/^\/rest\/[1-9]\d*\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))throw Error('Configure a dedicated HTTPS Bitrix inbound webhook base URL.');
 const category=Number(env.MIO_BITRIX_CATEGORY_ID??'3'),stage=env.MIO_BITRIX_STAGE_ID||'C3:NEW',source=env.MIO_BITRIX_SOURCE_ID||'WEB';
 if(!Number.isSafeInteger(category)||category<0||!(/^[A-Z0-9_:]+$/.test(stage))||(category>0?!stage.startsWith(`C${category}:`):stage.includes(':'))||!/^[A-Z0-9_:-]+$/.test(source))throw Error('Invalid CRM target configuration.');
 const responsible=env.MIO_BITRIX_RESPONSIBLE_ID?id(env.MIO_BITRIX_RESPONSIBLE_ID):null;
 if(env.MIO_BITRIX_RESPONSIBLE_ID&&!responsible)throw Error('Invalid responsible person ID.');
 return {base:u.href.replace(/\/$/,'')+'/',category,stage,source,responsible};
}
const methods=new Set(['crm.deal.list','crm.duplicate.findbycomm','crm.contact.add','crm.deal.add','crm.deal.update','crm.status.list','crm.deal.fields','crm.deal.get','crm.activity.todo.add']);
// A fresh timeout per call, rather than one deadline for the whole multi-step sync.
const knownErrors=new Set(['ACCESS_DENIED','ERROR_ACCESS_DENIED','ERROR_REQUIRED_FIELD','ERROR_ARGUMENT','ERROR_ARGUMENT_MISSING','ERROR_CORE','ERROR_METHOD_NOT_FOUND','ERROR_NOT_FOUND','INVALID_CREDENTIALS','QUERY_LIMIT_EXCEEDED','OPERATION_TIME_LIMIT','ERROR_BATCH_LENGTH_EXCEEDED','ERROR_EMPTY_FIELDS','ERROR_BAD_REQUEST','INVALID_REQUEST','ERROR_INVALID_PARAMETER','ERROR_INVALID_PARAMETERS','ERROR_SAVE_ENTITY','ERROR_ENTITY_NOT_FOUND','ERROR_PERMISSION_DENIED']);
class CrmCallError extends Error{
 constructor(message,diagnostic){super(message);this.diagnostic=diagnostic;}
}
export function bitrixClient(config,fetcher=fetch,signal=undefined){return async(method,body)=>{
 if(!methods.has(method))throw Error('Unsupported CRM action');
 let r;
 try{r=await fetcher(config.base+method+'.json',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:signal||AbortSignal.timeout(30000),redirect:'error',cache:'no-store'});}
 catch(e){throw new CrmCallError('CRM request unsuccessful',e?.name==='TimeoutError'||e?.name==='AbortError'?'request_timeout':'network_failure');}
 let j;try{j=await r.json();}catch{throw new CrmCallError('CRM response unsuccessful',`invalid_json_http_${r.status}`);}
 if(!r.ok||!j||j.error||!Object.hasOwn(j,'result')){
  const code=knownErrors.has(j?.error)?j.error:'unclassified_api_error';
  // Only field identifiers, never the raw remote description (may contain PII).
  const field=typeof j?.error_description==='string'?j.error_description.match(/\bUF_CRM_(?:DEAL_)?[A-Z0-9]{8,24}\b/)?.[0]:null;
  throw new CrmCallError('CRM response unsuccessful',`http_${r.status}:${code}${field?':'+field:''}`);
 }
 return j.result;
};}
export function dealFields(config,enquiry,payload,contact,contactLinkPending=false){
 const unlinked=enquiry.intent_capture===true&&contactLinkPending===true&&contact===null;
 if(!isId(enquiry.itinerary_id)||!validPhone(enquiry.phone)||(!id(contact)&&!unlinked))throw Error('Invalid enquiry contact');
 const p=payload?.profile??{},g=payload?.group,dest=safe(p.destination);if(!dest)throw Error('Destination missing');
 const start=day(g?.departure||p.start),end=g?'':day(p.end),adults=integer(p.adults),children=integer(p.children),pp=integer(p.budget_per_person);
 const budget=p.budget_pending_amount?'Unconfirmed':p.budget_flexible?'Flexible':pp&&safe(p.currency,8)?`${safe(p.currency,8)} ${pp} per person (customer budget, not quote)${adults!==null&&children!==null?`; party budget ${pp*(adults+children)}`:''}`:'Not specified';
 const ages=Array.isArray(p.child_ages)?p.child_ages.filter(a=>Number.isInteger(a)&&a>=0&&a<=17).slice(0,50).join(', '):'';
 const nights=Array.isArray(payload.itinerary)&&payload.itinerary.length>0?payload.itinerary.length-1:null;
 const intent=enquiry.intent_capture===true;
 const comments=[intent?'Mio AI — View Itinerary enquiry':'Mio AI — verified itinerary enquiry',`Mio enquiry ID: ${enquiry.itinerary_id}`,unlinked?'CONTACT LINK REQUIRED: Multiple CRM contacts match the supplied phone. Verify the customer and link the correct contact manually. Do not assume identity from the phone match.':'',`${intent?'Customer-provided phone (verification status in Source information)':'Verified WhatsApp'}: ${enquiry.phone}`,`Destination: ${dest}`,`Tour: ${g?'Group':'Private / FIT'}`,`Departure: ${safe(p.departure_city)}`,`Travel dates: ${start||'Not specified'}${end?' to '+end:''}${!g&&p.date_tentative?' (tentative)':''}`,`Nights: ${nights??'Not specified'}`,`Adults: ${adults??'Unknown'}; children: ${children??'Unknown'}${ages?'; ages: '+ages:''}`,`Budget: ${budget}`,`Accommodation: ${safe(p.stay)}`,`Diet: ${safe(p.diet)}`,`Occasion: ${safe(p.occasion)}`,`Travel pace: ${safe(p.pace)}`,`Interests: ${list(p.interests)}`,`Inclusions: ${list(p.inclusions)}`,`Route notes: ${safe(p.route_notes,600)}`,intent&&Array.isArray(payload.route)&&payload.route.length?`Selected route: ${payload.route.slice(0,20).map(s=>`${safe(s.city)} (${integer(s.nights)??'?'} nights)`).join(', ')}`:'',intent?`Experiences requested: ${list(payload.private_customization?.include)}`:'',intent?`Experiences to avoid: ${list(payload.private_customization?.avoid)}`:'',g?`Published package: ${safe(g.package_key)}; revision: ${safe(String(g.version??''))}`:'', intent?`Capture trigger: View Itinerary; WhatsApp marketing consent: ${enquiry.marketing_consent?'YES':'NO'}. Customer-provided contact information.`:'WhatsApp authentication only; no marketing consent. Full itinerary is available in the restricted Mio enquiry dashboard.'].filter(Boolean).join('\n');
 return {TITLE:intent?`Mio AI — ${dest} — ${safe(enquiry.customer_name,120)}`:`${dest} — Mio AI`,CATEGORY_ID:config.category,STAGE_ID:config.stage,...(unlinked?{}:{CONTACT_IDS:[Number(contact)]}),SOURCE_ID:config.source,SOURCE_DESCRIPTION:intent?'Mio AI Travel Planner | WhatsApp pending':'Mio AI Travel Planner',UTM_SOURCE:'mio_ai',UTM_MEDIUM:'website',UTM_CAMPAIGN:'Mio AI Travel Planner',ORIGINATOR_ID:origin,ORIGIN_ID:enquiry.itinerary_id,COMMENTS:comments,UF_CRM_1780724545081:dest,UF_CRM_1796190910822:'no',...(intent?intentDealFields(enquiry,payload,comments):{}),...(config.responsible?{ASSIGNED_BY_ID:config.responsible}:{})};
}
// Enum values below are from the YouGoTrip crm.deal.fields response.
const destinations={'japan':291,'japan & korea':293,'malaysia':295,'singapore':297,'malaysia & singapore':299,'thailand':301,'vietnam':303,'bali':305,'dubai':307,'usa':309,'sri lanka':311,'europe':313,'maldives':315,'australia':317,'new zealand':319,'australia & new zealand':321};
const nightsOptions={3:323,4:325,5:327,6:329,7:331,9:333,10:335,11:337};
export function intentDealFields(e,payload,comments){
 const p=payload.profile||{},g=payload.group,dest=safe(p.destination),start=day(g?.departure||p.start);
 const n=Array.isArray(payload.itinerary)&&payload.itinerary.length?payload.itinerary.length-1:null;
 let end=g?'':day(p.end);
 if(g&&start&&n!==null){const d=new Date(start+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);end=d.toISOString().slice(0,10);}
 const adults=integer(p.adults),children=integer(p.children),pax=adults!==null&&children!==null&&adults>0?String(adults+children):'';
 const duration=n===null?'':`${n}N${n+1}D`,month=start?new Date(start+'T00:00:00Z').toLocaleString('en-GB',{month:'long',timeZone:'UTC'}):'';
 const hotel=safe(p.stay),star=hotel.match(/^([345])\s*[- ]?\s*star$/i)?.[1],destId=destinations[dest.toLowerCase().replace(/\s+and\s+/g,' & ')];
 const f={UF_CRM_1780724328460:safe(e.customer_name,120),UF_CRM_1780724503933:safe(e.email,254),UF_CRM_1780724519055:safe(e.customer_location,120),UF_CRM_68E73C9F25C0A:safe(e.customer_location,120),
 UF_CRM_1780724545081:dest,UF_CRM_68E73C9F54C4B:dest,UF_CRM_1780724601544:g?393:391,
 UF_CRM_1780724620035:pax,UF_CRM_69231B2ABC4C7:pax,UF_CRM_68E73C9F5DC7D:duration,
 UF_CRM_68E73C9F66729:hotel,UF_CRM_68E73C9F78992:safe(p.departure_city),
 UF_CRM_1780724638692:[month,duration].filter(Boolean).join(' / '),UF_CRM_69231B2ADA30A:start,
 UF_CRM_1780724856135:401,UF_CRM_1780724874872:'Mio AI',UF_CRM_68E73C9F4358D:'Mio AI',
 UF_CRM_1780725050252:421,UF_CRM_1795166706473:safe(payload.reply_language),UF_CRM_1780725217329:comments,UF_CRM_68E73C9F818FA:comments,
 UF_CRM_1796190910822:e.marketing_consent?'YES':'NO'};
 if(/^\+91\d{10}$/.test(e.phone))f.UF_CRM_1780724381449=Number(e.phone.slice(3));
 if(start){f.UF_CRM_1780724703459=start;f.UF_CRM_68E73C9F6F607=start;const m=Number(start.slice(5,7))-1;f.UF_CRM_1780896344743=467+2*m;f.UF_CRM_1780896459434=491+2*m;}
 if(end)f.UF_CRM_1780724715312=end;
 if(destId)f.UF_CRM_68E73CE9BB2EA=destId;
 if(star)f.UF_CRM_68E73CE9AED15=({3:285,4:287,5:289})[star];
 if(n!==null&&(nightsOptions[n]||n>=12))f.UF_CRM_68E73CE9C9ABC=nightsOptions[n]||339;
 return Object.fromEntries(Object.entries(f).filter(([,v])=>v!==''));
}
async function existingDeal(call,plan){const rows=await call('crm.deal.list',{filter:{'=ORIGINATOR_ID':origin,'=ORIGIN_ID':plan},select:['ID','ORIGINATOR_ID','ORIGIN_ID']});if(!Array.isArray(rows)||rows.some(r=>r.ORIGINATOR_ID!==origin||r.ORIGIN_ID!==plan||!id(r.ID))||rows.length>1)throw Error('CRM origin match needs review');return rows.length?id(rows[0].ID):null;}
export async function crmPreflight(config,call=bitrixClient(config)){
 const fields=await call('crm.deal.fields',{}),stages=await call('crm.status.list',{filter:{ENTITY_ID:config.category===0?'DEAL_STAGE':`DEAL_STAGE_${config.category}`}}),sources=await call('crm.status.list',{filter:{ENTITY_ID:'SOURCE'}});
 return {stage_ok:Array.isArray(stages)&&stages.some(s=>s.STATUS_ID===config.stage&&s.NAME==='New Enquiry'),source_ok:Array.isArray(sources)&&sources.some(s=>s.STATUS_ID===config.source),fields_ok:['UF_CRM_1780724545081','UF_CRM_1796190910822'].every(k=>fields?.[k]?.type==='string'&&!fields[k].isReadOnly),category:config.category,stage:config.stage};
}
/** @param {any} db @param {string} plan @param {any} config @param {any} call @param {{reconcile?:boolean,session?:string,intent?:boolean,recover?:boolean}} options */
export async function syncVerified(db,plan,config,call,options={}){
 if(!config)return {status:'disabled'};if(!isId(plan)||(options.session&&!isId(options.session)))return {status:'invalid'};
 const base=`${options.intent?'mio_intent_enquiries':'mio_verified_enquiries'}?itinerary_id=eq.${plan}${options.session?'&session_id=eq.'+options.session:''}`;
 const rows=await db(base+`&select=itinerary_id,session_id,phone,crm_status,crm_deal_id,crm_updated_at,crm_claim${options.intent?',customer_name,email,customer_location,marketing_consent':''}&limit=1`);
 if(rows?.length!==1||!validPhone(rows[0].phone)||!isId(rows[0].session_id))return {status:'missing'};
 const e=options.intent?{...rows[0],intent_capture:true}:rows[0];if(e.crm_status==='synced')return {status:'synced',deal_id:e.crm_deal_id};
 const patch=async(path,body)=>db(path,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify(body)});
 if(options.reconcile){
  if(!['review','syncing'].includes(e.crm_status)||Date.now()-Date.parse(e.crm_updated_at)<(e.crm_status==='syncing'?300000:120000))return {status:'busy',...(options.intent?{diagnostic:'reconciliation_cooldown'}:{})};
  let found;try{found=await existingDeal(call,plan);}catch(err){return {status:'review',...(options.intent?{diagnostic:'crm.deal.list:'+(err instanceof CrmCallError?err.diagnostic:'origin_lookup_failed')}:{})};}
  if(!found)return {status:'review',...(options.intent?{diagnostic:'no_matching_origin_deal; inspect CRM before recovery'}:{})};
  const result=await patch(base+`&crm_status=eq.${e.crm_status}&crm_claim=eq.${e.crm_claim}`,{crm_status:'synced',crm_deal_id:found,crm_updated_at:new Date().toISOString(),crm_claim:null,...(options.intent?{crm_error:null}:{})});
  return result?.length===1?{status:'synced',deal_id:found}:{status:'busy'};
 }
 const recovering=options.intent===true&&options.recover===true&&e.crm_status==='review';
 if(options.recover&&!recovering)return {status:'invalid',diagnostic:'only_review_records_can_be_recovered'};
 if(recovering&&(!Number.isFinite(Date.parse(e.crm_updated_at))||Date.now()-Date.parse(e.crm_updated_at)<300000))return {status:'busy',diagnostic:'recovery_cooldown_5_minutes'};
 if(!recovering&&!['pending','failed'].includes(e.crm_status))return {status:e.crm_status};
 const plans=await db(`mio_itinerary_vault?id=eq.${plan}&session_id=eq.${e.session_id}&select=payload&limit=1`);if(plans?.length!==1)return {status:'missing'};
 // Claim before any remote write. The partial unique index also serializes writes for this phone.
 // Recovery never removes the phone lock and is only allowed by an explicitly confirmed admin request.
 const claim=randomUUID();let locked;try{locked=await patch(base+`&crm_status=eq.${e.crm_status}`+(recovering?(e.crm_claim?`&crm_claim=eq.${e.crm_claim}`:'&crm_claim=is.null'):''),{crm_status:'syncing',crm_claim:claim,crm_updated_at:new Date().toISOString(),...(options.intent?{crm_error:null}:{})});}catch{return {status:'busy',...(options.intent?{diagnostic:'database_claim_failed; check other review/syncing enquiries for this phone'}:{})};}
 if(locked?.length!==1)return {status:'busy',...(options.intent?{diagnostic:'claim_not_acquired'}:{})};
 const finish=async(status,deal=null,diagnostic=null)=>{const r=await patch(base+`&crm_claim=eq.${claim}&crm_status=eq.syncing`,{crm_status:status,crm_deal_id:deal,crm_updated_at:new Date().toISOString(),...(status==='review'?{}:{crm_claim:null}),...(options.intent?{crm_error:diagnostic}:{})});return r?.length===1?{status,deal_id:deal,...(options.intent&&diagnostic?{diagnostic}:{})}:{status:'review',...(options.intent?{diagnostic:'database_finish_not_confirmed'}:{})};};
 let mayHaveWritten=recovering,step="crm.deal.list";
 try{
  const found=await existingDeal(call,plan);if(found){mayHaveWritten=true;step='persist_deal_id';return await finish('synced',found);}
  step='crm.duplicate.findbycomm';const raw=await call('crm.duplicate.findbycomm',{entity_type:'CONTACT',type:'PHONE',values:[e.phone]});
  if(!raw||typeof raw!=='object'||(Array.isArray(raw)?raw.length!==0:!Array.isArray(raw.CONTACT)))return await finish(recovering?'review':'failed',null,'crm.duplicate.findbycomm:unexpected_result');
  const contacts=Array.isArray(raw)?[]:[...new Set(raw.CONTACT.map(id))];
  // Invalid IDs remain blocked. Multiple valid matches do not block a customer-submitted intent.
  if(contacts.includes(null)||(contacts.length>1&&!options.intent))return await finish('review',null,'crm.duplicate.findbycomm:multiple_or_invalid_contacts');
  const contactLinkPending=options.intent===true&&contacts.length>1;
  mayHaveWritten=false;
  let contact=contactLinkPending?null:contacts[0];
  if(!contact&&!contactLinkPending){step='crm.contact.add';mayHaveWritten=true;contact=id(await call('crm.contact.add',{fields:{NAME:options.intent?safe(e.customer_name,120):'Mio verified traveller',PHONE:[{VALUE:e.phone,VALUE_TYPE:'MOBILE'}],...(options.intent&&e.email?{EMAIL:[{VALUE:e.email,VALUE_TYPE:'WORK'}]}:{}),COMMENTS:options.intent?'Customer-provided number; not yet verified.':'Verified WhatsApp number; customer name not collected. Authentication is not marketing consent.',...(config.responsible?{ASSIGNED_BY_ID:config.responsible}:{})}}));if(!contact)throw Error('Contact creation not confirmed');mayHaveWritten=false;}
  step='build_deal_fields';const fields=dealFields(config,e,plans[0].payload,contact,contactLinkPending);step='crm.deal.add';mayHaveWritten=true;
  const deal=id(await call('crm.deal.add',{fields}));if(!deal)throw Error('Deal creation not confirmed');step='persist_deal_id';return await finish('synced',deal,contactLinkPending?'contact_link_pending:multiple_matching_contacts':null);
 }catch(err){const diagnostic=step+':'+(err instanceof CrmCallError?err.diagnostic:'operation_not_confirmed');try{return await finish(mayHaveWritten?'review':'failed',null,diagnostic);}catch{return {status:'review',...(options.intent?{diagnostic:'database_finish_failed; '+diagnostic}:{})};}}
}
