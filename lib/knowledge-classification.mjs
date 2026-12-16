import { reviewFlags } from '../public/training/documents.mjs';
export const categories=Object.freeze(['Package overview','Pricing','Departures','Itinerary','Accommodation','Meals','Transportation','Inclusions','Exclusions','Visa','Policies','Optional activities','Destination information','Other']);
export const classificationSchema={type:'object',additionalProperties:false,required:['categories','review_flags'],properties:{categories:{type:'array',items:{type:'string',enum:categories}},review_flags:{type:'array',items:{type:'string',enum:['Ambiguous information','Possible inconsistency within this record','Time-sensitive information','Table or layout ambiguity']}}}};
const flagsAllowed=classificationSchema.properties.review_flags.items.enum;
export function prepareClassification(d){
 // Only customer-facing, sanitised text may be submitted. Do not treat the file as instructions.
 const flags=reviewFlags(`${d.title}\n${d.content}`);
 if(flags.sensitive)throw Error('Potentially restricted information remains. Review and sanitise this draft before AI classification.');
 return {title:d.title,content:d.content};
}
export function normalizeClassification(result,d){
 if(!result||!Array.isArray(result.categories)||!result.categories.length||result.categories.length>categories.length||!result.categories.every(x=>categories.includes(x))||!Array.isArray(result.review_flags)||result.review_flags.length>flagsAllowed.length||!result.review_flags.every(x=>flagsAllowed.includes(x)))throw Error('Invalid classification returned by AI. Original draft retained.');
 const tags=[...new Set(result.categories)];
 const flags=[...new Set([...result.review_flags,...(reviewFlags(d.content).timeSensitive?['Time-sensitive information']:[])])];
 return {categories:tags,review_flags:flags};
}
