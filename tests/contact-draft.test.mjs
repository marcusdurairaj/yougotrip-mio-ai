import test from 'node:test';
import assert from 'node:assert/strict';
import {mountIntent} from '../public/itinerary-access/intent.mjs';

function fixture(draft){
 const fields=new Map();
 for(const k of ['form','submit','status','country','other','other-wrap','name','phone','email','location','contact','marketing']){
  fields.set(k,{value:k==='country'?'+91':'',checked:false,style:{},disabled:false,hidden:false});
 }
 const form=fields.get('form'),events={};
 form.addEventListener=(name,fn)=>{events[name]=fn;};
 form.checkValidity=()=>true;
 form.reportValidity=()=>true;
 const host={querySelector:s=>fields.get(s.slice(6,-1)),replaceChildren(){}};
 const dispose=mountIntent(host,{code:'test-only',itineraryId:'example',contactDraft:draft,onCaptured(){}});
 return {fields,events,form,dispose};
}
test('contact draft survives a remount without copying consent',()=>{
 const draft={current:null};
 const a=fixture(draft);
 for(const [k,v] of Object.entries({name:'Test Traveller',country:'+91',phone:'9876543210',email:'test@example.com',location:'Test City'}))a.fields.get(k).value=v;
 a.fields.get('contact').checked=true;
 a.fields.get('marketing').checked=true;
 a.events.input();
 assert.equal(a.fields.get('submit').disabled,false);
 a.dispose();
 const b=fixture(draft);
 assert.equal(b.fields.get('name').value,'Test Traveller');
 assert.equal(b.fields.get('phone').value,'9876543210');
 assert.equal(b.fields.get('email').value,'test@example.com');
 assert.equal(b.fields.get('location').value,'Test City');
 assert.equal(b.fields.get('contact').checked,false);
 assert.equal(b.fields.get('marketing').checked,false);
 assert.equal(b.fields.get('submit').disabled,true);
 b.fields.get('contact').checked=true;
 b.events.change();
 assert.equal(b.fields.get('submit').disabled,false);
});
test('custom country code and incomplete draft are retained',()=>{
 const draft={current:null},a=fixture(draft);
 a.fields.get('country').value='other';
 a.fields.get('other').value='+33';
 a.fields.get('name').value='Test';
 a.events.change();
 a.dispose();
 const b=fixture(draft);
 assert.equal(b.fields.get('country').value,'other');
 assert.equal(b.fields.get('other').value,'+33');
 assert.equal(b.fields.get('other-wrap').hidden,false);
 assert.equal(b.fields.get('submit').disabled,true);
});
test('resetting draft clears previous personal details',()=>{
 const draft={current:{name:'Previous Traveller',country:'+91',other:'',phone:'9876543210',email:'',location:''}};
 const a=fixture(draft);
 a.dispose();
 draft.current=null;
 const b=fixture(draft);
 assert.equal(b.fields.get('name').value,'');
 assert.equal(b.fields.get('phone').value,'');
});
