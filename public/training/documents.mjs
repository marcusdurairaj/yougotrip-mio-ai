// Document extraction is local to the browser. No AI calls or database writes.
export const MAX_BYTES=25*1024*1024, MAX_UNITS=100, MAX_TEXT=300000, MAX_DRAFTS=200;
const clean=s=>String(s??'').replace(/\r\n?/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
export function documentType(name,bytes){
 if(!bytes.length||bytes.length>MAX_BYTES)throw Error('Choose a non-empty document no larger than 25 MiB.');
 const ext=name.toLowerCase().split('.').pop();
 if(ext==='pdf'&&new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))return 'pdf';
 if(ext==='docx'&&bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4)return 'docx';
 if(ext==='txt'&& !bytes.includes(0))return 'txt';
 throw Error('Unsupported or invalid file. Use a text-based PDF, DOCX or UTF-8 TXT.');
}
// Redact routine contact details before chunking; keep stricter page-level
// withholding for explicit confidential, payment or identity material.
const restrictedPattern=/\b(?:bank\s*(?:account|details)|account\s*(?:no\.?|number|#)|a\s*\/\s*c\s*(?:no\.?|number)|ifsc|swift\s*(?:code|bic)|iban|upi\s*(?:id|address)|passport\s*(?:no\.?|number)|aadhaar\s*(?:no\.?|number)|customer\s*(?:phone|email|contact|list)|internal\s*(?:only|rate|margin)|confidential|testimonials?|password|api[_ -]?key|service[_ -]?role[_ -]?key|credit\s*card\s*(?:no\.?|number))\b/i;
const ifscPattern=/\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
export function redactContactDetails(text){
 let count=0;
 const redact=()=>{count++;return '[contact removed]';};
 // Restrict optional whitespace to a line so unrelated page content is not consumed.
 let sanitized=String(text).replace(/\b[\w.+-]+[ \t]*@[ \t]*[\w.-]+\.[a-z]{2,}\b/gi,redact);
 // Indian mobile numbers, including printed +91 and grouped digits. Do not
 // match substrings of longer identifiers or consume surrounding text.
 sanitized=sanitized.replace(/(?<![\w\d])(?:\+91[ \t.-]*|0091[ \t.-]*|91[ \t.-]+|0[ \t.-]?)?[6-9](?:[ \t.-]?\d){9}(?!\d|[ \t.-]+\d)/g,redact);
 return {text:sanitized,count};
}
export function reviewFlags(text){
 const restricted=restrictedPattern.test(text)||ifscPattern.test(text);
 const redacted=redactContactDetails(text);
 const identifier=/\b\d{9,}\b/.test(redacted.text);
 const timeSensitive=/(?:₹|\b(?:INR|USD|EUR|price|fare|rate|tax|GST|TCS|cancell?ation|refund|visa|availability|departure|validity|valid until|subject to change|20\d{2})\b)/i.test(text);
 return {sensitive:restricted||identifier||redacted.count>0,restricted,identifier,contact: redacted.count>0,timeSensitive};
}
export function chunks(text,max=2200){
 let left=clean(text),out=[];
 while(left.length>max){let cut=left.lastIndexOf('\n',max);if(cut<max/2)cut=left.lastIndexOf(' ',max);if(cut<max/2)cut=max;if(/[\uD800-\uDBFF]/.test(left[cut-1]))cut--;out.push(left.slice(0,cut).trim());left=left.slice(cut).trim();}
 if(left)out.push(left);return out;
}
export function makeDocumentDrafts({name,digest,units,kind}){
 if(!['pdf','docx','txt'].includes(kind)||!Array.isArray(units)||units.length>MAX_UNITS||! /^[a-f0-9]{64}$/.test(digest))throw Error('Invalid source or document exceeds 100 pages/sections.');
 const label=kind==='pdf'?'page':'section';
 const safeName=clean(name).replace(/[\n]/g,' ').slice(0,130); const drafts=[],warnings=[]; let total=0;
 for(const unit of units){
  if(!Number.isInteger(unit.number)||unit.number<1||unit.number>MAX_UNITS)throw Error('Invalid source position.');
  const text=clean(unit.text);total+=text.length;if(total>MAX_TEXT)throw Error('Document contains too much text (300,000 character limit). Split it into smaller files.');
  if(text.length<20){warnings.push(`${label} ${unit.number}: no substantial selectable text; review the original (OCR is not included).`);continue;}
  const flags=reviewFlags(text);
  if(flags.restricted||flags.identifier){warnings.push(`${label} ${unit.number}: withheld entire ${label} because it may contain ${flags.restricted?'restricted financial, identity, confidential or testimonial material':'an unresolved long numeric identifier'}. Review the original and create a sanitised record if needed.`);continue;}
  const sanitized=redactContactDetails(text);
  if(sanitized.count)warnings.push(`${label} ${unit.number}: redacted ${sanitized.count} contact detail(s); remaining text retained for review.`);
  if(sanitized.text.replace(/\[contact removed\]/g,'').trim().length<20){warnings.push(`${label} ${unit.number}: insufficient substantive text after contact redaction.`);continue;}
  const time=flags.timeSensitive;
  if(time)warnings.push(`${label} ${unit.number}: verify dates, rates, policies and any conflicting claims against the original; set expiry where appropriate.`);
  chunks(sanitized.text).forEach((part,i)=>{
   const content=`Source: ${safeName}, ${label} ${unit.number}.\n${part}`;
   drafts.push({source_key:`doc-${digest}-${label[0]}${unit.number}-${i+1}`,title:`${safeName} — ${label} ${unit.number} · part ${i+1}`,content,valid_until:null,approved:false,review_note:[sanitized.count?'Contact details were redacted. Verify no confidential or personal information remains.':'',time?'Time-sensitive material: verify dates, prices and policies; set an expiry if appropriate.':'Check exact wording against the original; extracted text order can differ from the layout.'].filter(Boolean).join(' ')});
  });
  if(drafts.length>MAX_DRAFTS)throw Error('More than 200 draft chunks. Split the document into smaller files.');
 }
 return {drafts,warnings,units:units.length};
}
export function textUnits(text){
 const normalized=clean(text);if(normalized.length>MAX_TEXT)throw Error('Text exceeds 300,000 characters.');
 return chunks(normalized,6000).map((text,i)=>({number:i+1,text}));
}
export async function extractPdf(bytes,pdfjs,progress=()=>{}){
 const base=typeof window!=='undefined'?window.location.origin+'/training/vendor/':'/training/vendor/';
 pdfjs.GlobalWorkerOptions.workerSrc=base+'pdf.worker.mjs';
 const task=pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,cMapUrl:base+'cmaps/',cMapPacked:true,standardFontDataUrl:base+'standard_fonts/',wasmUrl:base+'wasm/'});
 try{
  const pdf=await task.promise;if(pdf.numPages>MAX_UNITS)throw Error('PDF exceeds 100 pages. Split it into smaller files.');
  const units=[];let total=0;
  for(let n=1;n<=pdf.numPages;n++){
   progress(`Extracting PDF page ${n} of ${pdf.numPages}…`);
   const page=await pdf.getPage(n);const tc=await page.getTextContent();let text='',prevY=null;
   for(const item of tc.items){if(typeof item.str!=='string')continue;const y=item.transform?.[5];if(prevY!==null&&Number.isFinite(y)&&Math.abs(y-prevY)>3&&!text.endsWith('\n'))text+='\n';text+=item.str+(item.hasEOL?'\n':' ');prevY=Number.isFinite(y)?y:null;if(text.length+total>MAX_TEXT)throw Error('PDF text exceeds 300,000 characters.');}
   total+=text.length;units.push({number:n,text});page.cleanup();
  }return units;
 }finally{await task.destroy();}
}
export function docxText(xml,Parser=globalThis.DOMParser){
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error('Unsupported XML declarations in Word document.');
 const doc=new Parser().parseFromString(xml,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('Invalid Word document XML.');
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main',body=doc.getElementsByTagNameNS(ns,'body')[0];if(!body)throw Error('Word document body missing.');
 const lines=[];for(const p of body.getElementsByTagNameNS(ns,'p')){const text=[...p.getElementsByTagNameNS(ns,'t')].map(t=>t.textContent).join('');if(text.trim())lines.push(text);}
 return lines.join('\n');
}
export function extractDocx(bytes,unzip,Parser=globalThis.DOMParser){
 let found=0;const files=unzip(bytes,{filter:file=>{if(file.name!=='word/document.xml')return false;if(++found>1||file.originalSize>2*1024*1024)throw Error('Word document XML exceeds safe extraction limits.');return true;}});
 const xml=files['word/document.xml'];if(!xml||xml.length>2*1024*1024)throw Error('Invalid or oversized Word document body.');
 return textUnits(docxText(new TextDecoder('utf-8',{fatal:true}).decode(xml),Parser));
}
export async function importDocument(file,progress=()=>{}){
 if(!file||file.size>MAX_BYTES||!file.size)throw Error('Choose a non-empty file no larger than 25 MiB.');
 const bytes=new Uint8Array(await file.arrayBuffer()),kind=documentType(file.name,bytes);
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');let units;
 if(kind==='txt')units=textUnits(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 else if(kind==='pdf'){let lib;try{lib=await import('./vendor/pdf.mjs');}catch{throw Error('PDF parser not installed. Run the document setup commands in PHASE8.4-DOCUMENTS.md.');}units=await extractPdf(bytes,lib,progress);}
 else{let lib;try{lib=await import('./vendor/fflate.mjs');}catch{throw Error('Word parser not installed. Run the document setup commands in PHASE8.4-DOCUMENTS.md.');}units=extractDocx(bytes,lib.unzipSync);}
 return makeDocumentDrafts({name:file.name,digest,units,kind});
}
