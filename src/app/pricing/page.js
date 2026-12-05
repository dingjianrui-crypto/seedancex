import Pricing from "@/components/saas/Pricing";
import { publicMetadata } from "@/lib/seo";
import { getSeedancePricingConfiguration } from "@/lib/server/credit-pricing";
import { getEstimatedSeedanceCreditCost } from "@/lib/seedance-pricing";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/pricing", "AI Video Credit Packs and Pricing – Seedance X",
  "Compare Basic, Standard, and Premium one-time credit packs. See what each pack includes and how to estimate the cost of a video.");

export default async function PricingPage() {
  const estimatedCredits = getEstimatedSeedanceCreditCost({
    model: "seedance-2.5", duration: 5, resolution: "720p", aspectRatio: "16:9",
    hasVideoInput: false, pricingConfig: await getSeedancePricingConfiguration(),
  });
  return <Pricing estimatedCredits={estimatedCredits} />;
}
