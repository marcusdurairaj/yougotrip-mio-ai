import {makeRateImportHandler} from '../../../../lib/rate-import.mjs';
import {db} from '../../../../lib/service.mjs';
export const runtime='nodejs';
const handle=makeRateImportHandler({db},process.env);
export async function POST(req:Request){return handle(req);}
