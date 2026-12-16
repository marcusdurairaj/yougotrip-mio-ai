import {packageHandler} from '../../../lib/package-catalogue.mjs';
export const runtime='nodejs';
export async function POST(req: Request){return packageHandler(req);}
