import { notFound } from "next/navigation";
import { AdminPricingClient } from "@/components/admin/AdminPricingClient";
import { getAdminUser } from "@/lib/server/admin";
import { getSeedancePricingConfiguration } from "@/lib/server/credit-pricing";

import { workspaceRobots } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = {
  robots: workspaceRobots,
  title: "Administration - Seedance X",
};

export default async function AdminPage() {
  const admin = await getAdminUser();
  if (!admin) notFound();

  const pricingConfig = await getSeedancePricingConfiguration({
    allowFallback: false,
  });

  return (
    <AdminPricingClient
      initialConfig={pricingConfig}
      administrator={{ name: admin.name, email: admin.email }}
    />
  );
}
