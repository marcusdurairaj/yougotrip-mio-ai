import {readFile} from 'node:fs/promises';
import {db,embed} from '../lib/service.mjs';
const path=process.argv[2]||'knowledge/sample.json';
const docs=JSON.parse(await readFile(path,'utf8'));
for(const d of docs){if(typeof d.source_key!=='string'||typeof d.title!=='string'||typeof d.content!=='string'||d.content.length>8000||typeof d.approved!=='boolean')throw Error('Invalid knowledge entry');const embedding=await embed(`${d.title}\n${d.content}`);await db('mio_knowledge?on_conflict=source_key',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({source_key:d.source_key,title:d.title,content:d.content,approved:d.approved,valid_until:d.valid_until||null,updated_at:new Date().toISOString(),embedding})});console.log('Ingested:',d.source_key);}
