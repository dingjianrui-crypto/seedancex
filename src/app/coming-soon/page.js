import Link from "next/link";
import { workspaceRobots } from "@/lib/seo";

export const metadata = {
  title: "Coming Soon – SeedanceX",
  robots: workspaceRobots,
};

export default function ComingSoonPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-12 text-center">
      <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Coming Soon</h1>
      <p className="mt-4 text-muted">This page isn’t available yet. You can return to the video generator or contact support.</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
        <Link href="/" className="rounded-lg bg-primary-500 px-5 py-3 font-semibold text-slate-950 transition-colors hover:bg-primary-600">Back to SeedanceX</Link>
        <a href="mailto:support@seedancex.app" className="text-sm text-foreground underline">Contact support</a>
      </div>
    </main>
  );
}
