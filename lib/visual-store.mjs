// Server only. No raw itinerary text or customer details in persistent metadata.
import {randomUUID} from 'node:crypto';
const BUCKET='mio-visuals';
const PATH=/^[a-f0-9]{64}\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.webp$/;
export function createPersistentVisualStore({env=process.env,fetcher=fetch,uuid=randomUUID}={}){
 async function request(path,opts={}){
  const key=env.SUPABASE_SERVICE_ROLE_KEY,base=env.SUPABASE_URL;
  if(!key||!base)throw Error('Visual storage is not configured.');
  const r=await fetcher(`${base.replace(/\/$/,'')}${path}`,{...opts,headers:{apikey:key,Authorization:`Bearer ${key}`,...opts.headers},signal:AbortSignal.timeout(25000),cache:'no-store'});
  if(!r.ok)throw Error(`Visual storage request failed (${r.status}).`);
  return r;
 }
 async function rpc(name,args){return (await request(`/rest/v1/rpc/${name}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args)})).json();}
 function pathFor(key,token){const path=`${key}/${token}.webp`;if(!PATH.test(path))throw Error('Invalid visual storage path.');return path;}
 return {
  async findReady(keys){
   if(!Array.isArray(keys)||!keys.length||keys.length>32||!keys.every(key=>/^[a-f0-9]{64}$/.test(key)))throw Error('Invalid visual lookup keys.');
   const query=new URLSearchParams({select:'cache_key,object_path',status:'eq.ready',cache_key:`in.(${keys.join(',')})`});
   const rows=await (await request(`/rest/v1/mio_visual_images?${query}`)).json();
   if(!Array.isArray(rows))throw Error('Invalid visual lookup response.');
   for(const key of keys){const row=rows.find(r=>r.cache_key===key);if(row)return {key,path:row.object_path};}
   return null;
  },
  async findAlias(keys){
   if(!Array.isArray(keys)||!keys.length||keys.length>32||!keys.every(key=>/^[a-f0-9]{64}$/.test(key)))throw Error('Invalid visual alias keys.');
   const query=new URLSearchParams({select:'alias_key,target_key',alias_key:`in.(${keys.join(',')})`});
   const rows=await (await request(`/rest/v1/mio_visual_aliases?${query}`)).json();
   if(!Array.isArray(rows))throw Error('Invalid visual alias response.');
   const targets=keys.map(key=>rows.find(row=>row.alias_key===key)?.target_key).filter(Boolean);
   if(!targets.length)return null;
   return this.findReady([...new Set(targets)]);
  },
  async linkAlias(alias,target){
   if(![alias,target].every(key=>typeof key==='string'&&/^[a-f0-9]{64}$/.test(key))||alias===target)throw Error('Invalid visual alias.');
   await request('/rest/v1/mio_visual_aliases?on_conflict=alias_key',{method:'POST',headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({alias_key:alias,target_key:target})});
  },
  async claim(key,v,s){const token=uuid();const result=await rpc('mio_visual_claim',{p_key:key,p_model:s.model,p_quality:s.quality,p_kind:v.kind,p_month:v.month,p_limit:s.limit,p_token:token});
   if(!['ready','busy','limit','claimed'].includes(result?.state))throw Error('Invalid visual reservation.');
   return {...result,token};},
  async read(key,path){if(typeof path!=='string'||!PATH.test(path)||!path.startsWith(`${key}/`))throw Error('Invalid cached image path.');
   const r=await request(`/storage/v1/object/authenticated/${BUCKET}/${path}`);const length=Number(r.headers.get('content-length')||0);if(length>8388608)throw Error('Cached image too large.');return Buffer.from(await r.arrayBuffer());},
  async save(key,token,image){const path=pathFor(key,token);await request(`/storage/v1/object/${BUCKET}/${path}`,{method:'POST',headers:{'Content-Type':'image/webp','x-upsert':'false'},body:image});
   if(await rpc('mio_visual_finish',{p_key:key,p_token:token,p_size:image.length})!==true)throw Error('Visual reservation expired before publication.');},
  async fail(key,token){await rpc('mio_visual_fail',{p_key:key,p_token:token});},
  async reuse(key){await rpc('mio_visual_reuse',{p_key:key});}
 };
}
