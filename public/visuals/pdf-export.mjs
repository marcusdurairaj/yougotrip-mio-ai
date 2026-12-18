import {dayDate,dayTitle} from './brochure.mjs';
/** @typedef {{day:number,title?:string,city?:string,description?:string,activities?:string[]}} Day */
/** @typedef {{label:string,items:string[]}} Section */
/** @typedef {{title:string,destination:string,subtitle:string,mode:'group'|'private',days:Day[],month:number,start?:string,metadata?:string[],sections?:Section[],notice?:string}} ExportData */
/** @param {ExportData} data */
export function exportPages(data){
 const {title,destination,mode,month,start=''}=data;
 return [{kind:'cover',destination,title:mode==='group'?title:destination,month},...data.days.map(d=>mode==='group'?{kind:'day',destination,title:`Day ${d.day} · ${title}`,description:d.description,month}:{kind:'day',destination,title:d.title||'',city:d.city,description:(d.activities||[]).join('; '),month})];
}
const CSS=`
@page{size:A4;margin:15mm 16mm 17mm}*{box-sizing:border-box}html{font-family:Arial,'Noto Sans','Nirmala UI','Noto Sans Tamil','Noto Sans Devanagari',sans-serif;color:#14243a;background:#e9edf2}body{margin:0}main{max-width:210mm;margin:0 auto;background:white;padding:16mm}p,li{font-size:12pt;line-height:1.55;overflow-wrap:anywhere;white-space:pre-wrap}h1,h2,h3{overflow-wrap:anywhere;line-height:1.18}h1{font-size:34pt;margin:12mm 0 4mm;color:#10233c}h2{font-size:25pt;color:#10233c;margin:5mm 0}h3{font-size:15pt;margin:5mm 0 2mm}a{color:#183f68}.brand{font-weight:700;letter-spacing:.08em;font-size:11pt;color:#14243a;border-bottom:2px solid #ba914d;padding-bottom:4mm}.brand b{color:#987032}.kicker{color:#8d672b;font-size:10pt;font-weight:bold;letter-spacing:.12em;margin:5mm 0 2mm}.cover{break-after:page}.day{break-before:page}.terms{break-before:page}.visual{margin:5mm 0;break-inside:avoid}.visual img{display:block;width:100%;height:88mm;object-fit:cover;border-radius:3mm}.cover .visual img{height:99mm}.caption,.fine{font-size:9pt;color:#4b5b6e;line-height:1.45}.placeholder{padding:7mm;background:#f0f3f7;border-left:3px solid #ba914d;color:#44556a;font-size:11pt}.meta{border-top:1px solid #c6ced8;border-bottom:1px solid #c6ced8;padding:3mm 0;margin:6mm 0}.meta p{margin:1mm 0}.foot{border-top:1px solid #b9c6d6;margin-top:8mm;padding-top:3mm;font-size:9pt;color:#40556e}.toolbar{position:sticky;top:0;background:#101c30;color:#fff;padding:12px 20px;display:flex;align-items:center;gap:16px;flex-wrap:wrap;z-index:5}.toolbar button{background:#e2bd76;color:#102039;font-weight:bold;border:0;border-radius:6px;padding:12px 18px;cursor:pointer}.toolbar button:disabled{opacity:.5;cursor:wait}.toolbar span{font-size:14px}ul{padding-left:6mm}li{margin:1.5mm 0}h2,h3{break-after:avoid}p{orphans:3;widows:3}.section{margin:5mm 0}.notice{border-left:3px solid #ba914d;padding:2mm 4mm;background:#f5f2ec;font-size:11pt} @media print{html{background:white}main{padding:0;max-width:none}.toolbar{display:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.cover{break-after:auto}.day,.terms{break-before:page}} @media screen and (max-width:700px){main{padding:18px}.visual img,.cover .visual img{height:auto;max-height:300px}h1{font-size:27pt}}`;
/** @param {Document} doc @param {ExportData} data */
export function renderExport(doc,data){
 doc.title=`YouGoTrip – ${data.title} – Itinerary`;
 doc.documentElement.lang='en';
 const style=doc.createElement('style');style.textContent=CSS;doc.head.append(style);
 const el=(tag,text='',cls='')=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;e.dir='auto';return e;};
 const toolbar=el('div','','toolbar'),print=doc.createElement('button'),status=el('span','Retrieving stored illustrations…');print.textContent='Save / Print PDF';print.disabled=true;status.setAttribute('role','status');toolbar.append(print,status);doc.body.append(toolbar);
 const main=el('main');doc.body.append(main);
 const brand=()=>el('div','YOUGOTRIP  /  MIO AI','brand');
 const footer=()=>{const f=el('div','','foot');f.append(el('span','YouGoTrip · Your travel architect · '));const a=el('a','yougotrip.com');a.setAttribute('href','https://yougotrip.com/');f.append(a);return f;};
 const slots=[];
 function visual(parent){const f=el('figure','','visual'),p=el('div','Looking for a stored visual…','placeholder');f.append(p);parent.append(f);slots.push(f);}
 const cover=el('section','','cover');cover.append(brand(),el('p','YOUR TRAVEL BROCHURE','kicker'),el('h1',data.title),el('p',data.subtitle));visual(cover);
 const meta=el('div','','meta');for(const m of data.metadata||[])if(m)meta.append(el('p',m));if(meta.childElementCount)cover.append(meta);
 cover.append(el('p',data.mode==='group'?'Published programme. Not a booking confirmation; advertised rates, departures and seat availability require verification.':'Personalised illustrative itinerary. Requested services and estimated plans are not confirmed reservations.','notice'));
 if(data.notice)cover.append(el('p',data.notice,'notice'));cover.append(footer());main.append(cover);
 for(const d of data.days){const section=el('section','','day'),date=dayDate(data.start||'',d.day);section.append(brand(),el('p',`DAY ${String(d.day).padStart(2,'0')}${date?'  /  '+date:''}`,'kicker'),el('h2',d.title||dayTitle(d.description,d.day)));if(d.city)section.append(el('p',d.city,'fine'));visual(section);if(data.mode==='group')section.append(el('p',d.description||''));else{const ul=el('ul');for(const a of d.activities||[])ul.append(el('li',a));section.append(ul);}section.append(footer());main.append(section);}
 const sections=(data.sections||[]).filter(s=>s.items?.some(Boolean));if(sections.length){const terms=el('section','','terms');terms.append(brand(),el('p','TRIP DETAILS','kicker'),el('h2','Important information'));for(const s of sections){const block=el('div','','section');block.append(el('h3',s.label));const ul=el('ul');for(const item of s.items)if(item)ul.append(el('li',item));block.append(ul);terms.append(block);}terms.append(footer());main.append(terms);}
 return {slots,print,status};
}
/** @param {ExportData} data @param {string} code */
export function openItineraryPdf(data,code){
 // Open synchronously on the click to avoid popup blockers; do not retain opener.
 const win=window.open('about:blank','_blank');if(!win)return false;
 win.opener=null;
 const doc=win.document;doc.body.replaceChildren();
 const {slots,print,status}=renderExport(doc,data),descriptors=exportPages(data);
 let next=0,ready=0,missing=0;const urls=[];
 win.addEventListener('pagehide',()=>{for(const u of urls)URL.revokeObjectURL(u);},{once:true});
 print.onclick=()=>win.print();
 async function worker(){while(next<slots.length&&!win.closed){const i=next++,slot=slots[i];try{
  if(!code)throw Error('Planning session unavailable');
  const r=await fetch('/api/itinerary-image-cache',{method:'POST',headers:{'Content-Type':'application/json','x-mio-dev-code':code},body:JSON.stringify(descriptors[i]),credentials:'same-origin',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Not stored');const blob=await r.blob();if(blob.type!=='image/webp'||blob.size>8*1024*1024)throw Error('Invalid image');if(win.closed)return;
  const url=URL.createObjectURL(blob);urls.push(url);const img=doc.createElement('img');img.alt='Illustrative destination visual';img.src=url;await img.decode();const cap=doc.createElement('figcaption');cap.className='caption';cap.textContent='AI-generated illustration · not actual supplier photography';slot.replaceChildren(img,cap);ready++;
 }catch{if(win.closed)return;slot.firstElementChild.textContent='No stored illustration available for this section.';missing++;}status.textContent=`Stored images: ${ready} · Unavailable: ${missing} · ${ready+missing}/${slots.length}`;}}
 Promise.all([worker(),worker(),worker()]).then(()=>{if(!win.closed){print.disabled=false;status.textContent=`Ready · ${ready} stored images · ${missing} unavailable. Choose Save as PDF in the print dialog.`;}});
 return true;
}
