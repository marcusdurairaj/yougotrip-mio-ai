import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chatPresentation, chatTarget, chatScrollTop, shouldPresentBudgetReview} from '../lib/chat-scroll.mjs';
const view = (overrides={}) => chatPresentation({
  busy:false, review:false, question:'interests', guided:true, group:false,
  ready:false, messageCount:12, assistantCount:0, editing:false, ...overrides
});
test('choosing and unchoosing experiences or background estimate refresh does not re-present a question', () => {
  const first = view();
  for (const ignored of [{interests:['Nature']},{interests:['Culture','Nature']},{budgetLoading:true},{budgetLoading:false}]) {
    assert.deepEqual(chatTarget(first,view(ignored)),[]);
  }
});
test('new question after Continue presents once and an unchanged question does not scroll again', () => {
  const prev=view();
  const next=view({question:'pace',messageCount:14});
  assert.deepEqual(chatTarget(prev,next),['.question']);
  assert.deepEqual(chatTarget(next,view({question:'pace',messageCount:14})),[]);
});
test('required budget review can still be presented and returning to the question works', () => {
  const first=view();
  const review=view({review:true});
  assert.deepEqual(chatTarget(first,review),['.mio-budget-review']);
  assert.deepEqual(chatTarget(review,review),[]);
  assert.deepEqual(chatTarget(review,first),['.question']);
});
test('a new assistant reply is presented once, with a fallback when the reply is hidden', () => {
  const prev=view(), next=view({messageCount:14,assistantCount:14});
  assert.deepEqual(chatTarget(prev,next),['.journey-latest','.journey-transcript[open] article:last-of-type','.question']);
  assert.deepEqual(chatTarget(next,next),[]);
  assert.deepEqual(chatTarget(prev,view({messageCount:14,assistantCount:14,question:undefined,ready:true})).at(-1),'.mio-next-action');
});
test('explicit editing of the same question is a new presentation', () => {
  assert.deepEqual(chatTarget(view(),view({editing:true})),['.question']);
});
test('loading without a new reply does not cause a second scroll', () => {
  const first=view();
  assert.equal(view({busy:true}),null);
  assert.deepEqual(chatTarget(first,view({busy:true})),[]);
  assert.deepEqual(chatTarget(first,view()),[]);
});
test('visible cards keep exactly the current scroll position', () => {
  assert.equal(chatScrollTop({scrollTop:180,scrollHeight:950,clientHeight:300},{top:20,bottom:250}),180);
});
test('partially hidden next card scrolls only enough to become visible', () => {
  const viewport={scrollTop:180,scrollHeight:950,clientHeight:300};
  assert.equal(chatScrollTop(viewport,{top:220,bottom:410}),298);
  assert.equal(chatScrollTop(viewport,{top:-35,bottom:120}),137);
});
test('long content reveals the heading when necessary and a visible heading is not moved', () => {
  const viewport={scrollTop:180,scrollHeight:950,clientHeight:300};
  assert.equal(chatScrollTop(viewport,{top:10,bottom:600}),180);
  assert.equal(chatScrollTop(viewport,{top:350,bottom:900}),522);
});
test('scroll target stays inside the chat scroll range', () => {
  const viewport={scrollTop:10,scrollHeight:340,clientHeight:300};
  assert.equal(chatScrollTop(viewport,{top:-30,bottom:120}),0);
  assert.equal(chatScrollTop(viewport,{top:250,bottom:330}),40);
});
test('integration defers background budget checks during an active draft and keeps them outside the conversation', () => {
  const page=readFileSync('app/page.tsx','utf8');
  const css=readFileSync('app/editorial-escape.css','utf8');
  assert.match(page,/budgetCheckEnabled=!!\(code&&guided&&privateTrip\(profile\)&&!busy&&!edit&&!draftQuestionKey/);
  assert.doesNotMatch(page,/mio-budget-inline|mio-budget-summary|mio-budget-review/);
  assert.match(page,/review:false,question:current\?\.key/);
  assert.match(page,/function change<K extends keyof Profile>[^\n]+if\(current\)setDraftQuestionKey\(current\.key\)/);
  assert.match(page,/onFocusCapture=\{\(\)=>setDraftQuestionKey\(current\.key\)\}/);
  assert.match(page,/function advance[^\n]+setDraftQuestionKey\(null\)/);
  assert.match(page,/if\(panelOpen\|\|!presentation\)return/);
  assert.match(page,/\},\[presentationKey,panelOpen\]\)/);
  assert.match(css,/overflow-anchor:none;\s*scroll-behavior:auto/);
});


test('a refreshed budget review waits while someone is answering the current question, then remains mandatory', () => {
  const state = {ready:true,accepted:false,editing:false,question:'interests',draft:'interests'};
  assert.equal(shouldPresentBudgetReview(state),false);
  assert.equal(shouldPresentBudgetReview({...state,question:'pace',draft:null}),true);
  assert.equal(shouldPresentBudgetReview({...state,question:undefined,draft:null}),true);
  assert.equal(shouldPresentBudgetReview({...state,draft:null,accepted:true}),false);
  assert.equal(shouldPresentBudgetReview({...state,draft:null,ready:false}),false);
  assert.equal(shouldPresentBudgetReview({...state,draft:null,editing:true}),false);
  assert.equal(shouldPresentBudgetReview({...state,draft:null,question:'budget'}),false);
});
