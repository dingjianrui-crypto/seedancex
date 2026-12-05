import Link from "next/link";
import { FaMagic } from "react-icons/fa";
import { getSeedanceModelCapabilities } from "@/lib/seedance-models";

const productModels = ["seedance-2.0", "seedance-2.0-fast", "seedance-2.0-mini", "seedance-2.5", "seedance-2.5-flash"];

const linkGroups = [
  {
    title: "Product",
    links: [
      { label: "Compare Seedance models", href: "/compare-models" },
      ...productModels.map((model) => ({
        label: getSeedanceModelCapabilities(model).label,
        href: `/compare-models#${model}`,
      })),
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Explore",
    links: [
      { label: "About" },
      { label: "Blog" },
      { label: "Contact", href: "mailto:support@seedancex.app" },
    ],
  },
  {
    title: "Resources",
    links: [{ label: "Help Center" }, { label: "Status" }],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy" },
      { label: "Terms of Service" },
      { label: "Cookie Policy" },
      { label: "Acceptable Use" },
    ],
  },
];

const linkClass = "text-muted transition-colors hover:text-foreground hover:underline focus-visible:text-foreground";

export function HomeFooterLinks() {
  return (
    <section aria-label="About and site links" className="border-t border-glass-border px-2 pt-10 pb-8 sm:px-4 md:pt-12">
      <div className="grid gap-8 lg:grid-cols-[minmax(14rem,1fr)_2fr] lg:gap-12">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold text-foreground">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary-500 text-slate-950" aria-hidden="true"><FaMagic className="size-3.5" /></span>
            SeedanceX
            <span className="rounded border border-primary-500/30 bg-primary-500/10 px-1.5 py-0.5 text-[10px] leading-none tracking-wider">AI</span>
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            An independent AI video platform for creating clips from text, images, and reference media. Choose a Seedance model, preview your result, and download it from your browser.
          </p>
        </div>
        <nav aria-label="Homepage footer links" className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 sm:gap-x-6">
          {linkGroups.map(({ title, links }) => (
            <div key={title}>
              <h2 className="text-xs font-semibold uppercase tracking-widest text-foreground">{title}</h2>
              <ul className="mt-4 space-y-3 text-sm">
                {links.map(({ label, href = "/coming-soon" }) => (
                  <li key={label}>
                    {href.startsWith("/") ? (
                      <Link href={href} className={linkClass}>{label}</Link>
                    ) : (
                      <a href={href} className={linkClass}>{label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </section>
  );
}
