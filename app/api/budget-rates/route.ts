import {makeBudgetKnowledgeHandler} from '../../../lib/budget-knowledge.mjs';
import {validateRateSheet} from '../../../lib/dynamic-cost.mjs';
import {db} from '../../../lib/service.mjs';
export const runtime='nodejs';
const handle=makeBudgetKnowledgeHandler({db},process.env,{table:'mio_budget_rate_sheets',validate:validateRateSheet,enabledKey:'MIO_DYNAMIC_COST_ENABLED'});
export async function POST(req:Request){return handle(req);}
