export const categoryOptions=['Package overview','Pricing','Departures','Itinerary','Accommodation','Meals','Transportation','Inclusions','Exclusions','Visa','Policies','Optional activities','Destination information','Other'];
// Keep original content, key, expiry and original title. Category prefix participates in existing embedding search.
export function applyClassification(d,result){
 const tags=[...new Set(result?.categories||[])];
 if(!tags.length||!tags.every(t=>categoryOptions.includes(t)))throw Error('Invalid category result.');
 const original=d.original_title||d.title;
 const prefix=`[${tags.join(' / ')}] `;
 // Multiple categories are retained locally even if the title cannot display every label.
 const label=prefix.length<=135?prefix:`[${tags.slice(0,3).join(' / ')}] `;
 return {...d,original_title:original,title:(label+original).slice(0,200),categories:tags,classification_flags:result.review_flags||[],approved:false};
}
export function matchesCategory(d,filter){return filter==='all'||(filter==='unclassified'?!d.categories?.length:d.categories?.includes(filter));}
export async function classifySelected(items,api,onResult=()=>{}){
 const results=[];
 for(const item of items){let result;try{const out=await api('classify',{record:item.record,confirm:true});result={index:item.index,ok:true,record:applyClassification(item.record,out)};}catch(e){result={index:item.index,ok:false,error:e.message};}results.push(result);onResult(result,results.length,items.length);}
 return results;
}
