// Customer communication policy, separate from the server's estimate and
// review-key validation. Unknown pricing is not a budget fit or a shortfall.
import {inr} from './assessment.mjs';

/** @param {any} assessment */
export function needsBudgetChoice(assessment) {
  return assessment?.status === 'insufficient' || assessment?.status === 'tight';
}

/** @param {any} assessment */
export function canContinueIllustrative(assessment) {
  return ['unknown','feasible','comfortable'].includes(assessment?.status);
}

/** @param {any} assessment */
export function customerBudgetMessage(assessment) {
  if (!needsBudgetChoice(assessment)) return '';
  const low = assessment.low ?? assessment.referenceLow;
  const high = assessment.high ?? assessment.referenceHigh;
  const total = assessment.budget?.total;
  const range = Number.isSafeInteger(low) && low > 0 && Number.isSafeInteger(high) && high >= low;
  const target = Number.isSafeInteger(total) && total > 0;
  const comparison = range && target ? `Your group budget is ${inr(total)}; comparable estimated costs are ${inr(low)}–${inr(high)}. ` : '';
  return (assessment.status === 'insufficient' ? 'This trip may need a higher budget. ' : 'Your budget may be a little tight for these preferences. ') +
    comparison + 'You can adjust your trip or explore an itinerary. Final prices depend on availability.';
}

/** @param {any} option */
export function customerOptionText(option) {
  const change = option.kind==='stay' ? 'Choose a different stay' : option.kind==='duration' ? 'Shorten the trip' : 'Try different travel dates';
  return `${change}: ${option.stay} · ${option.days} days · ${option.start} to ${option.end}`;
}

/** @param {any} option */
export function customerDestinationText(option) {
  const name = option.displayName || option.destination;
  return `${name}${Array.isArray(option.shared)&&option.shared.length?' · '+option.shared.join(', '):''}${option.status==='unpriced'?' (inspiration, price not confirmed)':''}`;
}
