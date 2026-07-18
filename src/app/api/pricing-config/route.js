import { NextResponse } from "next/server";
import {
  getCreditProfitFactor,
  getSeedancePricingMode,
} from "@/lib/server/credit-pricing";

export function GET() {
  return NextResponse.json(
    {
      creditProfitFactor: getCreditProfitFactor(),
      seedancePricingMode: getSeedancePricingMode(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
