import Link from "next/link";
import { SEEDANCE_MODEL_OPTIONS, getSeedanceModelCapabilities } from "@/lib/seedance-models";
import { getEstimatedSeedanceCreditCost, isSeedanceResolutionTierRestricted } from "@/lib/seedance-pricing";
import { publicMetadata } from "@/lib/seo";
import { getSeedancePricingConfiguration } from "@/lib/server/credit-pricing";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/compare-models",
  "Compare Seedance Models: 2.5, Flash, and 2.0 – Seedance X",
  "Compare Seedance models by output resolution, clip length, reference limits, and estimated credits. Choose a model and open it in the video generator.",
);

const modelGuidance = {
  "seedance-2.5": "Choose this for 1080p or 4K output on any tier, or when a scene needs more than 10 reference images.",
  "seedance-2.5-flash": "Choose Flash for 480p or 720p drafts when you still need clips up to 30 seconds or audio-only references.",
  "seedance-2.0": "Choose this for a Seedance 2.0 workflow that needs 1080p or 4K. Those resolutions require Standard or Premium.",
  "seedance-2.0-fast": "Try Fast for short 480p or 720p drafts, such as testing a prompt or camera direction before a higher-resolution render.",
  "seedance-2.0-mini": "Try Mini for simple 480p or 720p tests with a small set of references. Compare the estimated credits before choosing a model.",
};

export default async function CompareModelsPage() {
  const pricingConfig = await getSeedancePricingConfiguration();

  return (
    <main className="flex-1 overflow-y-auto px-4 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl">
        <header className="mx-auto max-w-3xl space-y-4 text-center">
          <h1 className="text-3xl font-semibold tracking-tight md:text-5xl">Which Seedance model should you use?</h1>
          <p className="text-base leading-relaxed text-muted">
            Pick Seedance 2.5 for 4K or larger reference sets. Pick 2.5 Flash if 720p is enough and you still need a clip longer than 15 seconds. Compare all five models below before you generate.
          </p>
          <p id="model-credit-example" className="text-sm text-muted">
            Credit estimates use the same settings for every model: 5 seconds, 720p, 16:9, and no video input. Actual usage may differ.{" "}
            <Link href="/pricing" className="text-primary-400 underline">Compare credit packs</Link>.
          </p>
        </header>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {SEEDANCE_MODEL_OPTIONS.map((model) => {
            const { label, resolutions, duration, referenceLimits, supportsAudioOnly } = getSeedanceModelCapabilities(model);
            const estimatedCredits = getEstimatedSeedanceCreditCost({
              model, duration: 5, resolution: "720p", aspectRatio: "16:9", hasVideoInput: false, pricingConfig,
            });
            return (
              <article key={model} id={model} className="flex scroll-mt-5 flex-col rounded-xl border border-glass-border bg-glass-bg p-6 target:border-primary-500 sm:p-8" aria-labelledby={`${model}-title`}>
                <h2 id={`${model}-title`} className="text-2xl font-semibold">{label}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{modelGuidance[model]}</p>
                <dl className="mt-5 grid gap-3 border-t border-glass-border pt-5 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold">Output resolutions</dt>
                    <dd className="text-muted">{resolutions.map((resolution) => {
                      const text = resolution === "4k" ? "4K" : resolution;
                      return isSeedanceResolutionTierRestricted({ model, resolution }) ? `${text} (Standard/Premium)` : text;
                    }).join(", ")}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Clip length</dt>
                    <dd className="text-muted">{duration.min}–{duration.max} seconds</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Reference mode limits</dt>
                    <dd className="text-muted">{referenceLimits.image} images, {referenceLimits.video} video clips, {referenceLimits.audio} audio clips</dd>
                    <dd className="text-muted">{supportsAudioOnly ? "Audio-only references supported" : "Audio requires an image or video reference"}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Example credit estimate</dt>
                    <dd className="text-muted" aria-describedby="model-credit-example">{estimatedCredits.toLocaleString("en-US")} credits</dd>
                  </div>
                </dl>
                <div className="mt-auto pt-6">
                  <Link prefetch={false} href={`/?model=${model}#video-generator`} className="inline-flex rounded-lg bg-primary-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-primary-600">
                    Use {label} in the generator
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
