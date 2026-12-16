import test from 'node:test';
import assert from 'node:assert/strict';
import {
  senderConfig, sendWhatsAppOtp, reserveAndSend, otpMac
} from '../lib/whatsapp-unlock.mjs';

// Synthetic fixtures only. No live keys, phone lookups or HTTP calls.
const env = {
  MIO_WHATSAPP_PROVIDER: 'whatchimp',
  MIO_WHATCHIMP_API_KEY: 'wc_live_testOnly',
  MIO_WHATCHIMP_PHONE_ID: 'ch_testOnly',
  MIO_WHATSAPP_TEMPLATE: 'mio_itinerary_otp',
  MIO_WHATSAPP_LANGUAGE: 'en_US',
  MIO_OTP_SECRET: 'ab'.repeat(32),
};
const phone = '+15550100123', otp = '000123';
const plan = '11111111-1111-4111-8111-111111111111';
const session = '22222222-2222-4222-8222-222222222222';

test('WhatChimp configuration requires its own credentials, not Meta credentials', () => {
  const cfg = senderConfig(env);
  assert.equal(cfg.provider, 'whatchimp');
  assert.equal(cfg.version, undefined);
  assert.equal(cfg.phoneId, env.MIO_WHATCHIMP_PHONE_ID);
  for (const k of Object.keys(env).filter(k => k !== 'MIO_WHATSAPP_PROVIDER')) {
    assert.throws(() => senderConfig({...env, [k]: ''}), undefined, k);
  }
  for (const overrides of [
    {MIO_WHATCHIMP_PHONE_ID: '123456789'},
    {MIO_WHATCHIMP_API_KEY: 'tpl_test'},
    {MIO_OTP_SECRET: '1234'},
    {MIO_WHATSAPP_PROVIDER: 'unknown'}
  ]) assert.throws(() => senderConfig({...env, ...overrides}));
});

test('WhatChimp v1 POST uses one recipient, preserves leading zeros and keeps credentials out of URL and body', async () => {
  const cfg = senderConfig(env);
  const keys = [];
  const fetcher = async (url, o) => {
    assert.equal(url, 'https://api.whatchimp.com/v1/messages');
    assert.equal(o.method, 'POST');
    assert.equal(o.redirect, 'error');
    assert.equal(o.headers.Authorization, 'Bearer ' + env.MIO_WHATCHIMP_API_KEY);
    assert.equal(o.headers['Content-Type'], 'application/json');
    assert.match(o.headers['Idempotency-Key'], /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    keys.push(o.headers['Idempotency-Key']);
    assert.deepEqual(JSON.parse(o.body), {
      to: phone,
      from: env.MIO_WHATCHIMP_PHONE_ID,
      template: {name: 'mio_itinerary_otp', language: 'en_US', values: {code: otp}}
    });
    assert.ok(!o.body.includes(env.MIO_WHATCHIMP_API_KEY));
    // Simulated accepted response matching Phase 8.12.1, not a live API observation.
    return Response.json({id: 'msg_test', status: 'queued'}, {status: 202});
  };
  await sendWhatsAppOtp(phone, otp, cfg, fetcher);
  await sendWhatsAppOtp(phone, otp, cfg, fetcher);
  assert.notEqual(keys[0], keys[1]);
});

test('HTTP success alone does not prove provider acceptance', async () => {
  const cfg = senderConfig(env);
  for (const j of [
    {status:'0', wa_message_id:'fake'},
    {status:'1'},
    {status:'1', wa_message_id:''},
    {id:'msg_test', status:'failed'},
    {id:'msg_test', success:false},
    {id:'msg_test', error:'test'},
    {id:'   ', status:'queued'},
    {}, null
  ]) {
    await assert.rejects(sendWhatsAppOtp(phone, otp, cfg, async () => Response.json(j)));
  }
});

test('HTTP error and invalid JSON fail closed', async () => {
  const cfg = senderConfig(env);
  await assert.rejects(sendWhatsAppOtp(phone, otp, cfg, async () => Response.json({error:'test'}, {status:401})));
  await assert.rejects(sendWhatsAppOtp(phone, otp, cfg, async () => new Response('not JSON', {status:200})));
  await assert.rejects(sendWhatsAppOtp(phone, otp, cfg, async () => {throw Error('network failure');}));
});

test('invalid inputs never reach provider', async () => {
  const cfg = senderConfig(env);
  let called = false;
  for (const [p,c] of [['15550100123', otp], [phone, '1234'], [phone, 'abcdef']]) {
    await assert.rejects(sendWhatsAppOtp(p, c, cfg, async () => {called = true;}));
  }
  assert.equal(called, false);
});

test('WhatChimp rejection marks OTP failed and does not retry via Meta', async () => {
  const cfg = senderConfig(env);
  const paths = [];
  let count = 0;
  const r = await reserveAndSend(async (path,o) => {
    paths.push([path, JSON.parse(o.body)]);
    return path.startsWith('rpc/') ? 'reserved' : null;
  }, cfg, plan, session, phone, (p,c,config) => sendWhatsAppOtp(p,c,config,async (url) => {
    count++;
    assert.equal(url, 'https://api.whatchimp.com/v1/messages');
    return Response.json({status:'failed', error:'test'});
  }));
  assert.equal(count, 1);
  assert.deepEqual(r, {status:'failed'});
  assert.equal(paths.length, 2);
  assert.deepEqual(paths[1][1], {status:'failed'});
});

test('accepted send marks challenge sent and stores the matching HMAC, not plaintext OTP', async () => {
  const cfg = senderConfig(env);
  const writes = [];
  let generated;
  const r = await reserveAndSend(async (path,o) => {
    writes.push([path, JSON.parse(o.body)]);
    return path.startsWith('rpc/') ? 'reserved' : null;
  }, cfg, plan, session, phone, (p,c,config) => sendWhatsAppOtp(p,c,config,async (url,o) => {
    assert.equal(url, 'https://api.whatchimp.com/v1/messages');
    generated = JSON.parse(o.body).template.values.code;
    assert.match(generated, /^\d{6}$/);
    return Response.json({id:'msg_test',status:'queued'},{status:202});
  }));
  assert.equal(r.status, 'sent');
  assert.equal(writes.length, 2);
  const reserved = writes[0][1];
  assert.deepEqual(reserved, {
    p_id: r.challenge_id, p_plan: plan, p_session: session, p_phone: phone,
    p_mac: otpMac(cfg.secret, r.challenge_id, plan, session, generated)
  });
  assert.deepEqual(writes[1][1], {status:'sent'});
});
