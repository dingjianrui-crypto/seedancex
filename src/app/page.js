import Generator from "@/components/saas/Generator";
import { publicMetadata } from "@/lib/seo";
import { listPublicClips } from "@/lib/server/showcase";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/", "AI Video Generator from Text and Images – Seedance X",
  "Turn a prompt or reference image into a video. Choose a Seedance model, duration, and resolution, and preview the estimated credit cost.");

export default async function Home() {
  const clips = await listPublicClips();
  return <Generator watchLinks={clips.map(({ creationId, slug, title }) => ({ creationId, slug, title }))} />;
}
