import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeContactPhone,validateContact} from '../public/itinerary-access/contact-validation.mjs';
import {intentRequest} from '../public/itinerary-access/intent.mjs';
const valid={name:'Test Traveller',phone:'+919000000000',email:'',location:'',contact_consent:true,marketing_consent:false};
test('default India accepts national or formatted international input',()=>{
 assert.equal(normalizeContactPhone('+91','90000 00000'),valid.phone);
 assert.equal(normalizeContactPhone('+91','+91 90000 00000'),valid.phone);
 assert.equal(normalizeContactPhone('+91','900000000'),'');
 assert.equal(normalizeContactPhone('+91','90000000000'),'');
});
test('other calling codes and invalid values',()=>{
 assert.equal(normalizeContactPhone('+1','2025550123'),'+12025550123');
 assert.equal(normalizeContactPhone('+33','612345678'),'+33612345678');
 assert.equal(normalizeContactPhone('+91','+12025550123'),'');
 assert.equal(normalizeContactPhone('91','9000000000'),'');
 assert.equal(normalizeContactPhone('+91','90000abc00'),'');
});
test('name and phone plus explicit enquiry consent are mandatory',()=>{
 for(const change of [{name:''},{name:' '},{name:'<x>'},{phone:''},{phone:'9000000000'},{phone:'+91900000000'},{contact_consent:false}])assert.ok(validateContact({...valid,...change}).error);
 assert.deepEqual(validateContact(valid).contact,valid);
});
test('optional fields and independent marketing consent',()=>{
 assert.ok(validateContact({...valid,email:'bad'}).error);
 assert.ok(validateContact({...valid,location:'<x>'}).error);
 assert.ok(validateContact({...valid,marketing_consent:'YES'}).error);
 assert.equal(validateContact({...valid,marketing_consent:true}).contact.marketing_consent,true);
});
test('capture request sends normalized contact and does not send an OTP',async()=>{
 const result=await intentRequest({code:'test',itineraryId:'test-id',contact:valid},async(url,opts)=>{
  assert.equal(url,'/api/intent-enquiries');
  const body=JSON.parse(opts.body);assert.equal(body.action,'capture');assert.deepEqual(body.contact,valid);
  return Response.json({status:'captured',itinerary_id:'test-id'});
 });
 assert.equal(result.itinerary_id,'test-id');
});
