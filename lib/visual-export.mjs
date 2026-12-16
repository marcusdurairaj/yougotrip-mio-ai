import {visualRequest,visualDestinationVariants,visualKey} from './itinerary-images.mjs';
// Read-only export lookup. Never calls the model, claims a reservation, or updates usage.
export async function readExportImage(input,settings,store){
 const v=visualRequest(input);
 const keys=[...new Set(visualDestinationVariants(v.destination).map(destination=>visualKey({...v,destination},settings.model,settings.quality)))];
 const existing=await store.findReady(keys)||await store.findAlias(keys);
 if(!existing)return null;
 const image=await store.read(existing.key,existing.path);
 if(!Buffer.isBuffer(image)||image.length<12||image.length>8*1024*1024||image.toString('ascii',0,4)!=='RIFF'||image.toString('ascii',8,12)!=='WEBP')throw Error('Invalid stored image.');
 return image;
}
