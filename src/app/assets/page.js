import { AssetsPageClient } from "@/components/saas/AssetsPageClient";

import { workspaceRobots } from "@/lib/seo";

export const metadata = { title: "My assets – Seedance X", robots: workspaceRobots };

export default function AssetsPage() {
  return <AssetsPageClient />;
}
