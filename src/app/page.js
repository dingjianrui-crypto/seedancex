import { AdvancedCapabilities } from "@/components/saas/AdvancedCapabilities";
import Generator from "@/components/saas/Generator";
import { HomeFooterLinks } from "@/components/saas/HomeFooterLinks";
import { HomeHero } from "@/components/saas/HomeHero";
import { SeedanceTechnology } from "@/components/saas/SeedanceTechnology";
import { VideoCreationCallout } from "@/components/saas/VideoCreationCallout";
import { VideoCreationSteps } from "@/components/saas/VideoCreationSteps";
import { publicMetadata } from "@/lib/seo";
import { listPublicClips } from "@/lib/server/showcase";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/", "AI Video Generator from Text and Images – Seedance X",
  "Turn a prompt or reference image into a video. Choose a Seedance model, duration, and resolution, and preview the estimated credit cost.");

export default async function Home() {
  const clips = await listPublicClips();
  return (
    <Generator
      hero={<HomeHero />}
      technology={<SeedanceTechnology />}
      watchLinks={clips.map(({ creationId, slug, title }) => ({ creationId, slug, title }))}
    >
      <AdvancedCapabilities />
      <VideoCreationSteps />
      <VideoCreationCallout />
      <HomeFooterLinks />
    </Generator>
  );
}
