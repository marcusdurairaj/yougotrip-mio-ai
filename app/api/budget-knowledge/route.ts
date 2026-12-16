import {makeBudgetKnowledgeHandler} from '../../../lib/budget-knowledge.mjs';
export const runtime='nodejs';
const handle=makeBudgetKnowledgeHandler();
export async function POST(req:Request){return handle(req);}
