import { FiDownload, FiLayers, FiZap } from "react-icons/fi";

const steps = [
  {
    icon: FiZap,
    title: "Open the Seedance AI Video Generator",
    description: "Open the generator and choose a model, duration, and output resolution. Sign in when you’re ready to generate; there’s nothing to install.",
  },
  {
    icon: FiLayers,
    title: "Write a Prompt or Upload a Reference",
    description: "Describe your subject, setting, and camera movement in Text mode, or switch to Image mode and upload a still to use as the first frame.",
  },
  {
    icon: FiDownload,
    title: "Generate & Download Your Video",
    description: "Review the credit estimate, then select Generate. Once the clip is ready, watch it in the preview and download it when you’re happy with the result.",
  },
];

export function VideoCreationSteps() {
  return (
    <section aria-labelledby="video-creation-steps-title" className="px-4 pb-12 text-center sm:px-7 md:pb-16">
      <header className="mx-auto max-w-4xl">
        <h2 id="video-creation-steps-title" className="text-3xl font-semibold tracking-tight md:text-5xl">How to Create Videos with Seedance AI</h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted md:mt-7">
          Turn a text prompt or a reference image into a video in three steps, from choosing the first frame to downloading the finished clip.
        </p>
      </header>

      <ol className="mx-auto mt-10 grid max-w-6xl gap-6 md:mt-14 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, description }, index) => (
          <li key={title} className="relative flex flex-col items-center gap-4 md:gap-6">
            {index < steps.length - 1 && (
              <span aria-hidden="true" className="absolute top-7 left-[calc(50%+2rem)] hidden h-px w-[calc(100%+1.5rem-4rem)] bg-linear-to-r from-primary-500/50 to-secondary-500/30 md:block" />
            )}
            <span className="inline-flex size-14 items-center justify-center rounded-full border border-primary-500/30 bg-primary-500/10 text-lg font-semibold text-foreground">
              <span className="sr-only">Step </span>{String(index + 1).padStart(2, "0")}
            </span>
            <div className="w-full flex-1 rounded-xl border border-glass-border bg-glass-bg p-6 text-foreground lg:p-8">
              <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl border border-primary-500/20 bg-primary-500/10 text-primary-400" aria-hidden="true">
                <Icon size={22} />
              </span>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
