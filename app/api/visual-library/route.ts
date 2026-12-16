import {makeVisualLibraryHandler} from '../../../lib/visual-library.mjs';
export const runtime='nodejs';
const handle=makeVisualLibraryHandler();
export async function POST(req:Request){return handle(req);}
