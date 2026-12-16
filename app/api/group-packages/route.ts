import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {db} from '../../../lib/service.mjs';
import {groupPreview} from '../../../lib/itinerary-preview.mjs';
import {findGroupPackages} from '../../../lib/group-packages.mjs';
export const runtime='nodejs';
export async function POST(req:Request){
 const respond=(data:object,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 try{
  const gate=await authorizePlanner(req,'catalogue',db,process.env,false);if(gate)return respond({error:gate.error},gate.status);
  const text=await req.text();if(text.length>20000)return respond({error:'Request too large.'},413);
  let body;try{body=JSON.parse(text);}catch{return respond({error:'Invalid request.'},400);}
  return respond({packages:(await findGroupPackages(body?.profile)).map(groupPreview)});
 }catch{return respond({error:'Package catalogue is unavailable. Check the Phase 8.6 migration and server configuration.'},503);}
}
