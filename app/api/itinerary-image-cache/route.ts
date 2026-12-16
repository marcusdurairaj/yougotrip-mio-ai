import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {db} from '../../../lib/service.mjs';
import {imageSettings,visualRequest} from '../../../lib/itinerary-images.mjs';
import {createPersistentVisualStore} from '../../../lib/visual-store.mjs';
import {readExportImage} from '../../../lib/visual-export.mjs';
export const runtime='nodejs';
export async function POST(req:Request){
 const fail=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
 try{
  const gate=await authorizePlanner(req,'image-cache',db,process.env,false);if(gate)return fail(gate.error,gate.status);
  const text=await req.text();if(text.length>12000)return fail('Request too large.',413);
  let input;try{input=visualRequest(JSON.parse(text));}catch{return fail('Invalid image description.',400);}
  const image=await readExportImage(input,imageSettings(),createPersistentVisualStore());
  if(!image)return fail('No stored image matches this visual.',404);
  return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return fail('Stored visual unavailable.',503);}
}
