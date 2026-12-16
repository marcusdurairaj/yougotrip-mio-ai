// Shared browser/server rules. No credentials, browser globals or network access.
const clean=(v,n)=>typeof v==='string'&&v.length<=n&&!/[\x00-\x1f\x7f<>\[\]]/.test(v)?v.trim():'';
export function normalizeContactPhone(country,number){
 const code=typeof country==='string'?country.trim():'';
 const raw=typeof number==='string'?number.trim().replace(/[\s()-]/g,''):'';
 if(!/^\+[1-9]\d{0,2}$/.test(code)||!/^\+?\d+$/.test(raw))return '';
 const phone=raw.startsWith('+')?raw:code+raw;
 if(!phone.startsWith(code)||!/^\+[1-9]\d{7,14}$/.test(phone))return '';
 if(code==='+91'&&!/^\+91\d{10}$/.test(phone))return '';
 return phone;
}
export function validateContact(raw){
 const name=clean(raw?.name,120);
 const phone=typeof raw?.phone==='string'?raw.phone.trim().replace(/[\s()-]/g,''):'';
 const email=clean(raw?.email,254),location=clean(raw?.location,120);
 if(name.length<2)return {error:'Enter your full name (at least 2 characters).'};
 if(!/^\+[1-9]\d{7,14}$/.test(phone)||(phone.startsWith('+91')&&!/^\+91\d{10}$/.test(phone)))return {error:'Enter a valid mobile number with its country code.'};
 if(raw?.email&&(!email||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)))return {error:'Enter a valid email address or leave it blank.'};
 if(raw?.location&&!location)return {error:'Enter a valid city or leave it blank.'};
 if(raw?.contact_consent!==true)return {error:'Agree to enquiry processing to continue.'};
 if(typeof raw?.marketing_consent!=='boolean')return {error:'Invalid marketing consent.'};
 return {contact:{name,phone,email,location,contact_consent:true,marketing_consent:raw.marketing_consent}};
}
