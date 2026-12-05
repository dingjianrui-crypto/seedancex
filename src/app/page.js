import { AdvancedCapabilities } from "@/components/saas/AdvancedCapabilities";
import Generator from "@/components/saas/Generator";
import { HomeFooterLinks } from "@/components/saas/HomeFooterLinks";
import { HomeHero } from "@/components/saas/HomeHero";
import { SeedanceTechnology } from "@/components/saas/SeedanceTechnology";
import { VideoCreationCallout } from "@/components/saas/VideoCreationCallout";
import { VideoCreationSteps } from "@/components/saas/VideoCreationSteps";
import { SEEDANCE_MODEL_OPTIONS } from "@/lib/seedance-models";
import { publicMetadata } from "@/lib/seo";
import { listPublicClips } from "@/lib/server/showcase";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata("/", "AI Video Generator from Text and Images – Seedance X",
  "Turn a prompt or reference image into a video. Choose a Seedance model, duration, and resolution, and preview the estimated credit cost.");

export default async function Home({ searchParams }) {
  const [{ model }, clips] = await Promise.all([searchParams, listPublicClips()]);
  const initialModel = SEEDANCE_MODEL_OPTIONS.includes(model) ? model : SEEDANCE_MODEL_OPTIONS[0];
  return (
    <Generator
      key={initialModel}
      initialModel={initialModel}
      hero={<HomeHero />}
      technology={<SeedanceTechnology />}
      watchLinks={clips.map(({ creationId, slug, title, poster, publishedAt }) => ({ creationId, slug, title, poster, publishedAt }))}
    >
      <AdvancedCapabilities />
      <VideoCreationSteps />
      <VideoCreationCallout />
      <HomeFooterLinks />
    </Generator>
  );
}
