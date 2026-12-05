import { FiArrowRight } from "react-icons/fi";

const technologies = [
  {
    label: "Unified generation",
    title: "Seamless Scene Synthesis",
    description: "When a story needs more than one shot, carry the same visual references between clips. Reuse character details, textures, and lighting cues to help the cuts feel like part of the same scene.",
  },
  {
    label: "Professional output",
    title: "4K Video Clarity",
    description: "Generate in 4K with Seedance 2.0 on the Standard or Premium tier. Choose 4K when fine details matter, from fabric textures in a close-up to the edges of a city skyline.",
  },
  {
    label: "Multi-modal creation",
    title: "Text & Image to Video",
    description: "Start with a written prompt, or upload an image to set the first frame. Then describe how the subject or camera should move to turn that starting point into a video.",
  },
];

export function SeedanceTechnology() {
  return (
    <section aria-labelledby="seedance-technology-title" className="mt-8 px-2 py-8 sm:px-4 md:mt-12 md:py-12">
      <header className="mx-auto max-w-3xl text-center">
        <h2 id="seedance-technology-title" className="text-3xl font-semibold tracking-tight md:text-5xl">The Technology Behind Seedance AI</h2>
        <p className="mt-5 text-base leading-relaxed text-muted md:mt-7">
          Seedance brings text prompts, reference images, and motion direction into one video workspace. Choose an output resolution and describe how the scene should unfold.
        </p>
      </header>

      <ul className="mx-auto mt-10 grid max-w-6xl gap-5 md:mt-14 md:grid-cols-3 lg:gap-8">
        {technologies.map(({ label, title, description }) => (
          <li key={title} className="rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground lg:p-8">
            <span className="inline-block rounded border border-primary-500/20 bg-primary-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-400">{label}</span>
            <h3 className="mt-4 font-semibold">{title}</h3>
            <p className="mt-3 text-base leading-relaxed text-muted">{description}</p>
          </li>
        ))}
      </ul>

      <article className="mx-auto mt-8 max-w-3xl rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground sm:p-10 md:mt-12">
        <span className="inline-block rounded border border-glass-border bg-glass-hover px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Motion dynamics</span>
        <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">Physically Grounded Movement</h3>
        <p className="mt-5 text-base leading-relaxed text-muted">
          Describe the small movements that make a scene feel natural: a glance before someone turns, fabric settling after a step, or the foreground shifting during a slow camera move. Specify what moves, how quickly, and what stays still.
        </p>
        <a href="#video-generator" className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-full border border-glass-border bg-glass-bg px-6 text-sm font-medium hover:bg-glass-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400">
          Start Generating Now <FiArrowRight aria-hidden="true" />
        </a>
      </article>
    </section>
  );
}
