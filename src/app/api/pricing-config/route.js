import { NextResponse } from "next/server";
import { getSeedancePricingConfiguration } from "@/lib/server/credit-pricing";

export async function GET() {
  const pricingConfig = await getSeedancePricingConfiguration();
  const { updatedByEmail: _updatedByEmail, ...publicPricingConfig } =
    pricingConfig;
  return NextResponse.json(
    publicPricingConfig,
    { headers: { "Cache-Control": "no-store" } },
  );
}
