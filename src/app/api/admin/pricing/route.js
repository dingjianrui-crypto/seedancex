import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/server/admin";
import {
  getSeedancePricingConfiguration,
  updateSeedancePricingConfiguration,
} from "@/lib/server/credit-pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorize() {
  return getAdminUser();
}

export async function GET() {
  const admin = await authorize();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pricingConfig = await getSeedancePricingConfiguration({
    allowFallback: false,
  });
  return NextResponse.json(pricingConfig, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(request) {
  const admin = await authorize();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const input = await request.json();
    const pricingConfig = await updateSeedancePricingConfiguration(
      input,
      admin.email,
    );
    return NextResponse.json(pricingConfig, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[ADMIN_PRICING_UPDATE_ERROR]", error);
    const validationError =
      error instanceof SyntaxError ||
      error.message?.includes("must be") ||
      error.message?.startsWith("Missing pricing");
    return NextResponse.json(
      { error: error.message || "Unable to update pricing." },
      { status: validationError ? 400 : 500 },
    );
  }
}
