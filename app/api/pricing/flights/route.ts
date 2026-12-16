import { flightPricingHandler } from '../../../../lib/flight-pricing.mjs';
export const runtime='nodejs';
export async function POST(req: Request){return flightPricingHandler(req);}
