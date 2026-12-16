// Customer-facing text only. Never translate canonical profile, catalogue or image keys.
export const languageInstructions=`Mirror the customer's preferred reply language and script throughout the customer-facing reply. For mixed/transliterated speech use the same natural register (e.g. Tanglish = Tamil in Latin script, Hinglish = Hindi in Latin script), not automatically English or native script. Respect explicit language requests; use the latest substantive message to identify a language switch. For short neutral replies, numbers, place names and UI-generated actions, retain the established reply language. The English search paraphrase and English internal profile are not the customer's preferred language. Keep internal profile values and structured itinerary fields in canonical English. Do not claim unspecified preferences such as vegetarian meals. Ask about missing details rather than assuming them.`;
/** @param {unknown} value */
export function cleanReplyLanguage(value){
 if(typeof value!=='string')return '';
 const s=value.trim();return s.length<=80&&/^[\p{L}\p{M}][\p{L}\p{M} .()/-]*$/u.test(s)?s:'';
}
/** @param {unknown} detected @param {unknown} previous */
export function chooseReplyLanguage(detected,previous){return cleanReplyLanguage(detected)||cleanReplyLanguage(previous)||'';}
/** @param {unknown} language */
export function needsLocalisation(language){const v=cleanReplyLanguage(language);return !!v&&!/^(?:en|english)(?:\s*\([^)]*\)|\s*\/\s*english)?$/i.test(v);}
export const localisationSchema={type:'object',additionalProperties:false,properties:{reply:{type:'string'},questions:{type:'array',items:{type:'object',additionalProperties:false,properties:{key:{type:'string'},text:{type:'string'}},required:['key','text']}}},required:['reply','questions']};
/** @param {string} reply @param {Record<string,string>} questions @param {string} language @param {(input:any)=>Promise<any>} translate */
export async function localiseSafely(reply,questions,language,translate){
 const fallback={reply,questions:{}};
 if(!needsLocalisation(language))return fallback;
 try{
  const out=await translate({language:cleanReplyLanguage(language),reply,questions});
  if(!out||typeof out.reply!=='string'||!out.reply.trim()||out.reply.length>16000||!Array.isArray(out.questions))return fallback;
  const map={};
  for(const item of out.questions){if(item&&typeof item.key==='string'&&Object.hasOwn(questions,item.key)&&typeof item.text==='string'&&item.text.trim()&&item.text.length<=600)map[questions[item.key]]=item.text.trim();}
  return {reply:out.reply.trim(),questions:map};
 }catch{return fallback;}
}
