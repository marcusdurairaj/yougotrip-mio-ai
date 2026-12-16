import {makeConversationHandler} from '../../../lib/conversation-training.mjs';
export const runtime='nodejs';
const handle=makeConversationHandler();
export async function POST(req:Request){return handle(req);}
