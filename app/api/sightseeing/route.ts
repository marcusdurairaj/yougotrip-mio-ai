import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {db,discoverAttractions} from '../../../lib/service.mjs';
import {sightseeingRequest,validateDiscovery} from '../../../public/private-builder/sightseeing.mjs';
export const runtime='nodejs';
let active=false;
export async function POST(req:Request){
 const respond=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 try{
  const gate=await authorizePlanner(req,'sightseeing',db,process.env,false);if(gate)return respond({error:gate.error},gate.status);
  const body=await req.text();if(body.length>5000)return respond({error:'Request too large.'},413);
  let query;try{query=sightseeingRequest(JSON.parse(body));}catch{return respond({error:'Invalid sightseeing request.'},400);}
  if(active)return respond({error:'A discovery is already running. Retry later.'},429);
  active=true;try{return respond({ideas:validateDiscovery(await discoverAttractions(query),query)});}finally{active=false;}
 }catch{return respond({error:'AI discovery unavailable. Use manual experience entry.'},503);}
}
