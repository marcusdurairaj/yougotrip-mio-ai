import {authorizePlanner} from '../../../lib/pilot-access.mjs';
import {db} from '../../../lib/service.mjs';
import {createVisualService,generateOpenAIImage,imageSettings,visualRequest,VisualLimitError} from '../../../lib/itinerary-images.mjs';
import {interpretVisual} from '../../../lib/semantic-visuals.mjs';
import {createPersistentVisualStore} from '../../../lib/visual-store.mjs';
export const runtime='nodejs';
const service=createVisualService({generate:generateOpenAIImage,store:createPersistentVisualStore(),interpret:interpretVisual});
export async function POST(req:Request){
 const fail=(error:string,status:number)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
 try{
  const gate=await authorizePlanner(req,'image',db,process.env,false);if(gate)return fail(gate.error,gate.status);
  if(process.env.MIO_IMAGES_ENABLED!=='true')return fail('AI imagery is disabled. Enable it in the server configuration.',403);
  const text=await req.text();if(text.length>12000)return fail('Request too large.',413);
  let input;try{input=visualRequest(JSON.parse(text));}catch{return fail('Image description is invalid or contains restricted information.',400);}
  const {image,cached}=await service.get(input,{...imageSettings(),cacheOnly:process.env.MIO_IMAGE_CACHE_ONLY==='true',semanticEnabled:process.env.MIO_SEMANTIC_VISUALS_ENABLED!=='false'});
  return new Response(new Uint8Array(image),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Mio-Image-Cache':cached?'hit':'miss','X-Content-Type-Options':'nosniff'}});
 }catch(e){if(e instanceof VisualLimitError)return fail(e.message,429);console.error('Mio visual request failed (storage or provider).');return fail('Image generation unavailable. Your itinerary is still ready.',503);}
}
