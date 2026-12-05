import { FiBox, FiFilm, FiImage, FiVideo, FiZap } from "react-icons/fi";
import { LuFlaskConical } from "react-icons/lu";

const capabilities = [
  {
    icon: LuFlaskConical,
    title: "Deep Semantic Understanding",
    description: "Describe who moves, what happens next, and how the camera follows. A prompt can distinguish a slow pan across a scene from a close-up that tracks a single subject.",
  },
  {
    icon: FiImage,
    title: "Multi-Modal Generation",
    description: "Start with a written scene or bring a still image to life. Add reference images, video, or audio to show the generator the composition, motion, or sound you have in mind.",
  },
  {
    icon: FiBox,
    title: "Creative Style Control",
    description: "Try the same scene as a sunlit film still, a hand-painted animation, or a neon city at night. Use lighting, texture, and color in your prompt to shape the look.",
  },
  {
    icon: FiVideo,
    title: "1080p Video Output",
    description: "Choose 1080p on Seedance 2.5 when fine details matter, from the folds in a costume to lettering on a storefront. Select the output resolution before you generate.",
  },
  {
    icon: FiFilm,
    title: "Multi-Shot Consistency",
    description: "Carry a character or setting from a wide shot into a close-up. Reuse reference images and lighting cues to help separate shots feel like parts of the same sequence.",
  },
  {
    icon: FiZap,
    title: "Faster Iteration",
    description: "Try Seedance 2.0 Fast to explore a camera move or compare two prompts. Preview the takes before committing to a higher-resolution render on a supported model.",
  },
];

export function AdvancedCapabilities() {
  return (
    <section aria-labelledby="advanced-capabilities-title" className="mt-12 px-4 py-12 sm:px-7 md:mt-16 md:py-16">
      <header className="mx-auto max-w-3xl text-center">
        <h2 id="advanced-capabilities-title" className="text-3xl font-semibold tracking-tight md:text-5xl">Seedance AI: Advanced Capabilities</h2>
        <p className="mt-5 text-base leading-relaxed text-muted md:mt-8">Explore how Seedance turns a scene description into motion, from directing the first camera move to keeping a visual style consistent across shots.</p>
      </header>
      <ul className="mx-auto mt-10 grid max-w-6xl gap-5 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3 lg:gap-8">
        {capabilities.map(({ icon: Icon, title, description }) => (
          <li key={title} className="rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground lg:p-8">
            <span className="mb-6 inline-flex size-12 items-center justify-center rounded-xl border border-primary-500/20 bg-primary-500/10 text-primary-400" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-3 text-base leading-relaxed text-muted">{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
