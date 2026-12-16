import {makeIssueHandler} from '../../../lib/issue-inspector.mjs';
export const runtime='nodejs';
const handle=makeIssueHandler();
export async function POST(req:Request){return handle(req);}
