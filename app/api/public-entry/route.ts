import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../lib/service.mjs';
import {pilotReady,pilotOrigin} from '../../../lib/pilot-access.mjs';
import {localCustomerEnabled,localCustomerOrigin} from '../../../lib/local-customer-access.mjs';
import {publicEnabled,publicReady,readPublicSession,admitPublic,PUBLIC_COOKIE,PUBLIC_TTL} from '../../../lib/public-access.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function GET(req:NextRequest){
 if(process.env.NODE_ENV==='development'){
  if(localCustomerEnabled())return localCustomerOrigin(req)?reply({mode:'local'}):reply({mode:'closed'},403);
  return reply({mode:'code'});
 }
 if(!pilotReady()||(publicEnabled()&&!publicReady()))return reply({mode:'closed'},503);
 if(!publicEnabled())return reply({mode:'code'});
 return reply({mode:'public',siteKey:process.env.MIO_TURNSTILE_SITE_KEY,verified:!!readPublicSession(req)});
}
export async function POST(req:NextRequest){
 if(process.env.NODE_ENV!=='production'||!pilotReady()||!publicReady())return reply({error:'Public entry unavailable.'},503);
 if(req.headers.get('origin')!==pilotOrigin())return reply({error:'Cross-origin request denied.'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Invalid request.'},400);
 let token:unknown;
 try{const text=await req.text();if(text.length>4096)return reply({error:'Request too large.'},413);token=JSON.parse(text).token;}catch{return reply({error:'Invalid request.'},400);}
 const result=await admitPublic(req,token,db);
 if(!result.session)return reply({error:result.error},result.status);
 const r=reply({verified:true});
 r.cookies.set(PUBLIC_COOKIE,result.session.token,{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:PUBLIC_TTL});
 return r;
}
