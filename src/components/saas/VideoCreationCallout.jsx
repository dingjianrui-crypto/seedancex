import { FiZap } from "react-icons/fi";

export function VideoCreationCallout() {
  return (
    <section aria-labelledby="video-creation-callout-title" className="isolate relative px-4 pt-12 pb-16 text-center sm:px-8 md:pt-20 md:pb-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--primary-500)_14%,transparent),transparent_65%)]" />
      <h2 id="video-creation-callout-title" className="mx-auto max-w-3xl text-3xl leading-tight font-bold tracking-tight sm:text-4xl md:text-6xl">
        Ready to Create with{" "}
        <span className="mt-2 inline-block -rotate-2 rounded-md bg-linear-to-r from-primary-500/25 to-secondary-500/25 px-3 pb-1 text-foreground">Seedance AI?</span>
      </h2>
      <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
        Turn a text prompt or still image into a video. Choose a Seedance model and preview your clip without leaving the browser.
      </p>
      <a href="#video-generator" className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-primary-500 px-7 py-3 font-semibold text-slate-950 transition-colors hover:bg-primary-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400 sm:px-10">
        <FiZap aria-hidden="true" /> Start Creating Now
      </a>
      <p className="mt-5 text-xs leading-relaxed text-muted">
        No installation <span aria-hidden="true">·</span> One-time credit packs <span aria-hidden="true">·</span> Multiple Seedance models
      </p>
    </section>
  );
}
