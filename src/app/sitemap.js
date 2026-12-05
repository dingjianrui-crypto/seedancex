import { SITE_ORIGIN } from "@/lib/seo";
import { listPublicClips } from "@/lib/server/showcase";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const clips = await listPublicClips();
  return ["/", "/pricing", "/compare-models", ...clips.map(({ slug }) => `/showcase/${slug}`)]
    .map((path) => ({ url: new URL(path, SITE_ORIGIN).href }));
}
