import { FiArrowRight } from "react-icons/fi";
import { getSeedanceModelCapabilities } from "@/lib/seedance-models";

const referenceLimits = getSeedanceModelCapabilities("seedance-2.5").referenceLimits;

const technologies = [
  {
    label: "Unified generation",
    title: "Seamless Scene Synthesis",
    description: "When a story needs more than one shot, carry the same visual references between clips. Reuse character details, textures, and lighting cues to help the cuts feel like part of the same scene.",
  },
  {
    label: "Professional output",
    title: "4K Video Clarity",
    description: "Generate in 4K with Seedance 2.5 on any tier, or with Seedance 2.0 on Standard and Premium. Choose 4K when fine details matter, from fabric textures in a close-up to the edges of a city skyline.",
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
        <span className="inline-block rounded border border-glass-border bg-glass-hover px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Scene continuity</span>
        <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">Generate the Missing Part of a Story</h3>
        <p className="mt-5 text-base leading-relaxed text-muted">
          Seedance 2.5 can generate up to <strong className="text-foreground">30 seconds in one pass</strong>, extend a clip <em>backward</em>, or fill a gap <em>between</em> two clips. If one shot shows someone outside a café and the next shows them seated inside, ask for the missing walk through the door instead of remaking either shot.
        </p>
        <a href="#video-generator" className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-full border border-glass-border bg-glass-bg px-6 text-sm font-medium hover:bg-glass-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-400">
          Start Generating Now <FiArrowRight aria-hidden="true" />
        </a>
      </article>

      <div className="mx-auto mt-5 grid max-w-3xl gap-5 md:mt-8">
        <article className="rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground sm:p-10">
          <span className="inline-block rounded border border-glass-border bg-glass-hover px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Multimodal references</span>
          <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">Choreograph a Scene with Images, Video, and Sound</h3>
          <p className="mt-5 text-base leading-relaxed text-muted">
            In Reference mode, Seedance 2.5 accepts up to <strong className="text-foreground">{referenceLimits.image} images, {referenceLimits.video} video clips, and {referenceLimits.audio} audio clips</strong> in one generation. The runway demo uses 32 references to stage six models in a single continuous shot, timing a new entrance and an outfit change to the beat.
          </p>
        </article>

        <article className="rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground sm:p-10">
          <span className="inline-block rounded border border-glass-border bg-glass-hover px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Video editing</span>
          <h3 className="mt-5 text-2xl font-semibold tracking-tight md:text-3xl">Change Three Seconds Without Redoing the Scene</h3>
          <p className="mt-5 text-base leading-relaxed text-muted">
            In Edit mode, name the time range, describe what to replace, and say what to preserve. For example, change the setting while keeping the actor’s movement and timing.
          </p>
          <blockquote className="mt-5 border-s-2 border-primary-500/40 ps-4 text-base leading-relaxed text-foreground">
            “From 0:02 to 0:05, replace the setting with a medieval castle terrace; keep the actor’s movement and timing.”
          </blockquote>
        </article>
      </div>
    </section>
  );
}
