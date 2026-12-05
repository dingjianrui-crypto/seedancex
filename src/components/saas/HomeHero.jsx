import { FiArrowRight, FiPlay, FiZap } from "react-icons/fi";
import { SEEDANCE_MODEL_OPTIONS } from "@/lib/seedance-models";

export function HomeHero() {
  return (
    <section aria-labelledby="home-hero-title" className="px-4 pt-6 pb-10 text-center sm:px-8 md:pt-9 md:pb-14">
      <a href="#community-showcase-title" className="inline-flex max-w-full items-center gap-2 rounded-full border border-glass-border bg-glass-bg pr-3 text-xs text-foreground hover:bg-glass-hover">
        <span className="rounded-l-full bg-primary-500/20 px-3 py-1 font-semibold tracking-wide text-foreground">AI VIDEO</span>
        Community Showcase <FiArrowRight aria-hidden="true" />
      </a>

      <h1 id="home-hero-title" className="mx-auto mt-7 max-w-4xl text-[clamp(2rem,7vw,4.75rem)] leading-[1.04] font-bold tracking-tight">
        Seedance AI turns your ideas into{" "}
        <span className="mt-3 inline-block -rotate-2 rounded-md bg-linear-to-r from-primary-500/25 to-secondary-500/25 px-2 pb-1 text-foreground sm:px-4">cinematic video.</span>
      </h1>
      <p className="mx-auto mt-7 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
        Describe a scene or start from a reference image. Choose a Seedance model, set the framing, and turn your idea into a video.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3 sm:gap-4">
        <a href="#video-generator" className="inline-flex min-h-12 min-w-44 items-center justify-center gap-2 rounded-lg bg-primary-500 px-5 font-semibold text-slate-950 transition-colors hover:bg-primary-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400">
          <FiZap aria-hidden="true" /> Start Creating
        </a>
        <a href="#community-showcase-title" className="inline-flex min-h-12 min-w-44 items-center justify-center gap-2 rounded-lg border border-white/15 px-5 font-semibold text-foreground hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400">
          <FiPlay aria-hidden="true" /> View Showcase
        </a>
      </div>
      <p className="mt-7 text-xs leading-relaxed text-muted">
        {SEEDANCE_MODEL_OPTIONS.length} Seedance models <span aria-hidden="true">·</span> Up to 4K on supported models <span aria-hidden="true">·</span> Runs in your browser
      </p>
    </section>
  );
}
