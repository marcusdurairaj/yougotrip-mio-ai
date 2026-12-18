import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleChatComposerKeyDown} from '../lib/chat-composer.mjs';

function check(overrides = {}, canSend = true) {
  let prevented = 0, submitted = 0;
  handleChatComposerKeyDown({
    key: 'Enter',
    nativeEvent: {},
    preventDefault: () => { prevented++; },
    currentTarget: {form: {requestSubmit: () => { submitted++; }}},
    ...overrides
  }, canSend);
  return {prevented, submitted};
}

test('Enter submits the chat form through the normal Send path', () => {
  assert.deepEqual(check(), {prevented: 1, submitted: 1});
});
test('Shift+Enter preserves normal multiline text editing', () => {
  assert.deepEqual(check({shiftKey: true}), {prevented: 0, submitted: 0});
});
test('non-Enter keys and other modified Enter shortcuts are untouched', () => {
  for (const e of [{key:'a'}, {ctrlKey:true}, {metaKey:true}, {altKey:true}]) {
    assert.deepEqual(check(e), {prevented: 0, submitted: 0});
  }
});
test('IME composition and commit are not intercepted', () => {
  for (const nativeEvent of [{isComposing:true}, {keyCode:229}]) {
    assert.deepEqual(check({nativeEvent}), {prevented: 0, submitted: 0});
  }
});
test('busy, empty, unavailable or repeated Enter cannot trigger a send', () => {
  assert.deepEqual(check({}, false), {prevented: 1, submitted: 0});
  assert.deepEqual(check({repeat:true}), {prevented: 1, submitted: 0});
});
test('shortcut is attached only to the main chat composer with the same readiness conditions as Send', () => {
  const page = readFileSync('app/page.tsx','utf8');
  assert.ok(page.includes('<form onSubmit={e=>{e.preventDefault();void request(message);}}><textarea value={message} maxLength={2000} onChange={e=>setMessage(e.target.value)} onKeyDown={e=>handleChatComposerKeyDown(e,!busy&&!!code&&!!message.trim())}'));
  assert.match(page, /<button disabled=\{busy\|\|!code\|\|!message\.trim\(\)\}/);
  assert.match(page, /if\(lock\.current\|\|!code\|\|!question\.trim\(\)\)return/);
});
