import {makeBudgetKnowledgeHandler} from '../../../lib/budget-knowledge.mjs';
import {validateMultiCityRateSheet} from '../../../lib/multi-city-cost.mjs';
import {db} from '../../../lib/service.mjs';
export const runtime='nodejs';
const handle=makeBudgetKnowledgeHandler({db},process.env,{table:'mio_budget_multi_city_rates',validate:validateMultiCityRateSheet,enabledKey:'MIO_MULTI_CITY_COST_ENABLED'});
export async function POST(req:Request){return handle(req);}
