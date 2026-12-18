// A conversation presentation changes only when the visible step or transcript
// changes. Background estimate refreshes and uncommitted answers aren't steps.
/** @param {{busy:boolean, review:boolean, question?:string, guided:boolean, group:boolean, ready:boolean, messageCount:number, assistantCount:number, editing:boolean}} state */
export function chatPresentation(state) {
  if (state.busy) return null;
  const section = state.review ? 'budget'
    : state.question ? 'question:' + state.question
    : state.guided ? state.group ? 'group' : state.ready ? 'ready' : 'next'
    : state.messageCount ? 'reply' : 'intro';
  return {
    key: JSON.stringify([section, state.messageCount, state.editing]),
    section,
    assistantCount: state.assistantCount,
    editing: state.editing,
  };
}

/** @param {ReturnType<typeof chatPresentation>} previous
 * @param {ReturnType<typeof chatPresentation>} next */
export function chatTarget(previous, next) {
  if (!next || previous?.key === next.key) return [];
  const sectionSelector = next.section === 'budget' ? '.mio-budget-review'
    : next.section.startsWith('question:') ? '.question'
    : next.section === 'intro' ? '.intro'
    : next.section === 'reply' ? '.journey-transcript[open] article:last-of-type'
    : '.mio-next-action';
  if (next.section !== 'budget' && !next.editing && next.assistantCount && next.assistantCount !== previous?.assistantCount) {
    // Prefer the standalone reply. Planning results may hide it, in which
    // case fall back to the actionable card instead of losing the transition.
    return ['.journey-latest', '.journey-transcript[open] article:last-of-type', sectionSelector];
  }
  return [sectionSelector];
}

/** Return the smallest useful scroll movement within the chat. Leave an already
 * visible card alone; a card taller than the viewport starts at its heading.
 * @param {{scrollTop:number, scrollHeight:number, clientHeight:number}} viewport
 * @param {{top:number,bottom:number}} card Relative to the viewport's inner top.
 * @param {number} [gap]
 */
export function chatScrollTop(viewport, card, gap=8) {
  const {scrollTop, scrollHeight, clientHeight} = viewport;
  const min = Math.min(gap, clientHeight/4);
  const max = clientHeight - min;
  const height = card.bottom - card.top;
  let delta = 0;
  if (height > max-min) {
    // The whole card cannot fit. Give its heading and choices most of the
    // viewport on a new presentation, without correcting trivial offsets.
    if (card.top < min || card.top > min+24) delta = card.top - min;
  } else if (card.top < min) delta = card.top - min;
  else if (card.bottom > max) delta = card.bottom - max;
  return Math.max(0, Math.min(scrollTop+delta, Math.max(0, scrollHeight-clientHeight)));
}


/** Hold a mandatory budget review until the current answer is confirmed.
 * @param {{ready:boolean, accepted:boolean, editing:boolean, question?:string, draft:string|null}} state
 */
export function shouldPresentBudgetReview(state) {
  return state.ready && !state.accepted && !state.editing &&
    state.draft !== state.question &&
    !['destination','trip_type','travellers','departure_city','dates','budget'].includes(state.question || '');
}
