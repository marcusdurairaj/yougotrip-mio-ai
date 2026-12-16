import { trainingHandler } from '../../../lib/training.mjs';
export const runtime='nodejs';
export async function POST(req: Request){return trainingHandler(req);}
