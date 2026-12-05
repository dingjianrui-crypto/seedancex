import Link from "next/link";
import { notFound } from "next/navigation";
import { publicMetadata } from "@/lib/seo";
import { getPublicClip } from "@/lib/server/showcase";

export const dynamic = "force-dynamic";

async function requireClip(params) {
  const { slug } = await params;
  const clip = await getPublicClip(slug);
  if (!clip) notFound();
  return clip;
}

export async function generateMetadata({ params }) {
  const clip = await requireClip(params);
  return publicMetadata(`/showcase/${clip.slug}`, `${clip.title} – Seedance X`, clip.description);
}

export default async function WatchPage({ params }) {
  const clip = await requireClip(params);
  const video = {
    "@context": "https://schema.org", "@type": "VideoObject",
    name: clip.title, description: clip.description, thumbnailUrl: clip.poster,
    uploadDate: clip.publishedAt, contentUrl: clip.contentUrl,
  };
  return (
    <main className="flex-1 overflow-y-auto p-5 md:p-10">
      <article className="mx-auto max-w-4xl space-y-5">
        <h1 className="text-3xl font-semibold">{clip.title}</h1>
        <video controls playsInline preload="metadata" poster={clip.poster} src={clip.contentUrl}
          className="aspect-video max-h-[65vh] w-full rounded-xl bg-black object-contain" />
        <p>{clip.description}</p>
        <Link href="/" className="text-primary-400 underline">Make a video with Seedance X</Link>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(video).replace(/</g, "\\u003c") }} />
      </article>
    </main>
  );
}
