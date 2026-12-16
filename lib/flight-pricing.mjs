import {createHash,timingSafeEqual} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest();
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function flightRequest(input,today=new Date().toISOString().slice(0,10)){
 const origin=String(input?.origin??'').trim().toUpperCase(), destination=String(input?.destination??'').trim().toUpperCase();
 const {departure,returnDate,adults,childAges=[]}=input??{};
 if(!/^[A-Z]{3}$/.test(origin)||!/^[A-Z]{3}$/.test(destination)||origin===destination)throw Error('Enter distinct three-letter airport codes.');
 if(!dateOK(departure)||departure<today||!dateOK(returnDate)||returnDate<departure)throw Error('Enter valid future travel dates in order.');
 if(!Number.isInteger(adults)||adults<1||!Array.isArray(childAges)||adults+childAges.length>9||childAges.some(a=>!Number.isInteger(a)||a<0||a>17))throw Error('Enter 1–9 travellers with each child age from 0 to 17.');
 return {slices:[{origin,destination,departure_date:departure},{origin:destination,destination:origin,departure_date:returnDate}],passengers:[...Array.from({length:adults},()=>({type:'adult'})),...childAges.map(age=>({age}))],cabin_class:'economy',max_connections:2};
}
export function normalizeOffers(data,now=new Date()){
 if(data?.live_mode!==false||!Array.isArray(data.offers))throw Error('Unexpected provider response; test offers only.');
 return data.offers.filter(o=>o.live_mode===false&&typeof o.total_amount==='string'&&/^\d+(\.\d+)?$/.test(o.total_amount)&&Number.isFinite(Number(o.total_amount))&&Number(o.total_amount)>0&&/^[A-Z]{3}$/.test(o.total_currency)&&Date.parse(o.expires_at)>+now&&Array.isArray(o.slices)&&o.slices.length===2&&o.slices.every(s=>Array.isArray(s.segments)&&s.segments.length&&s.segments.every(x=>x.operating_carrier?.name))).slice(0,40).map(o=>({id:o.id,total:o.total_amount,currency:o.total_currency,expiresAt:o.expires_at,slices:o.slices.map(s=>({segments:s.segments.map(x=>({carrier:x.operating_carrier.name,origin:x.origin?.iata_code,destination:x.destination?.iata_code,departure:x.departing_at,arrival:x.arriving_at}))}))}));
}
export async function flightPricingHandler(req,{env=process.env,fetcher=fetch}={}){
 const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(env.NODE_ENV!=='development')return json({error:'Pricing lab is development-only.'},403);
 const code=env.MIO_TRAINING_ACCESS_CODE;
 if(!code||!timingSafeEqual(digest(req.headers.get('x-mio-training-code')||''),digest(code)))return json({error:'Invalid training access code.'},401);
 const token=env.DUFFEL_TEST_ACCESS_TOKEN;
 if(!token?.startsWith('duffel_test_'))return json({error:'Configure a Duffel test access token on the server.'},503);
 let data;try{data=flightRequest(await req.json());}catch(e){return json({error:e.message},400);}
 try{
 const result=await fetcher('https://api.duffel.com/air/offer_requests?return_offers=true&supplier_timeout=10000',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Duffel-Version':'v2','Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({data}),signal:AbortSignal.timeout(20000),cache:'no-store'});
 if(!result.ok)return json({error:`Flight supplier returned HTTP ${result.status}. Check test access or search parameters.`},502);
 const payload=await result.json(),now=new Date();return json({mode:'sandbox',provider:'Duffel',searchedAt:now.toISOString(),travellers:data.passengers.length,offers:normalizeOffers(payload.data,now)});
 }catch{return json({error:'Flight supplier unavailable or unexpected response. No price was generated.'},502);}
}
