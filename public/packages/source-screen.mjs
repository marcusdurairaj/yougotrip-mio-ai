import {reviewFlags} from '../training/documents.mjs';
// Only these exact, standalone safety reminders are exempt. No general
// banking/identity keyword exemption, and all remaining text is screened.
export function screenCatalogueSource(value){
 const text=String(value??'').replace(/(^|[.!?]\s+|\n)(?:Do not provide bank account details or accept payments in chat|Never request or expose bank details in chat)\.(?=\s|$)/gi,'$1');
 const flags=reviewFlags(text);
 const reasons=[flags.restricted?'restricted financial, identity or confidential wording':'',flags.identifier?'long numeric identifier':'',flags.contact?'unredacted contact information':''].filter(Boolean);
 return {text,blocked:flags.sensitive,reasons};
}
