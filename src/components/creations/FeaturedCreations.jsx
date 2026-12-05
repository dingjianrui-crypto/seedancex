"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { FaArrowRight, FaHeart, FaPlay, FaRegHeart } from "react-icons/fa";
import { VideoLightbox } from "./VideoLightbox";

const FILTERS = ["All", "Landscape", "Portrait", "Square"];

function getRatioValue(aspectRatio) {
  const [width, height] = String(aspectRatio || "16:9")
    .split(":")
    .map(Number);

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return 16 / 9;
  }

  return width / height;
}

function matchesFilter(creation, filter) {
  const ratio = getRatioValue(creation.aspectRatio);
  if (filter === "Landscape") return ratio > 1.08;
  if (filter === "Portrait") return ratio < 0.92;
  if (filter === "Square") return ratio >= 0.92 && ratio <= 1.08;
  return true;
}

function subscribeToMotionPreference(notify) {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  preference.addEventListener("change", notify);
  return () => preference.removeEventListener("change", notify);
}

function PreviewVideo({ src }) {
  const [playing, setPlaying] = useState(false);
  return (
    <video
      src={src} muted playsInline autoPlay loop preload="none"
      onPlaying={() => setPlaying(true)} onError={() => setPlaying(false)}
      className={`absolute inset-0 h-full w-full object-cover ${playing ? "opacity-100" : "opacity-0"}`}
    />
  );
}

function ShowcasePreview({ poster, videoUrl, autoplay }) {
  const container = useRef(null);
  const [visible, setVisible] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} aria-hidden="true" className="absolute inset-0 overflow-hidden bg-linear-to-br from-primary-600/60 via-slate-800 to-secondary-500/50">
      {poster && !posterFailed && (
        <Image src={poster} alt="" fill unoptimized loading="lazy" onError={() => setPosterFailed(true)} className="object-cover" />
      )}
      {visible && autoplay && videoUrl && <PreviewVideo key={videoUrl} src={videoUrl} />}
    </div>
  );
}

export function FeaturedCreations({ watchLinks }) {
  const { data: session } = useSession();
  const [creations, setCreations] = useState([]);
  const [selectedCreation, setSelectedCreation] = useState(null);
  const [activeFilter, setActiveFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ratingId, setRatingId] = useState(null);
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
  const [previewOverride, setPreviewOverride] = useState(null);
  const previewsEnabled = previewOverride ?? !reducedMotion;

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/featured-creations", { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load the community showcase.");
        return data;
      })
      .then((data) => {
        setCreations(data.map((creation) => {
          const watch = watchLinks.find(({ creationId, publishedAt }) => creationId === creation.id && publishedAt === creation.publishedAt);
          const caption = [creation.duration && `${creation.duration}-second`, creation.resolution, "community video"].filter(Boolean).join(" ");
          return { ...creation, prompt: watch?.title || caption, watchSlug: watch?.slug, poster: watch?.poster };
        }));
        setError(null);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message);
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [watchLinks]);

  const filteredCreations = useMemo(
    () => creations.filter((creation) => matchesFilter(creation, activeFilter)),
    [activeFilter, creations],
  );

  const replaceCreation = (updatedCreation) => {
    if (!updatedCreation.publishedAt) {
      setCreations((items) => items.filter((item) => item.id !== updatedCreation.id));
      setSelectedCreation(null);
      return;
    }

    setCreations((items) =>
      items.map((item) => (item.id === updatedCreation.id ? updatedCreation : item)),
    );
    setSelectedCreation(updatedCreation);
  };

  const rateCreation = async (event, creation) => {
    event.stopPropagation();
    if (!session) {
      signIn();
      return;
    }

    try {
      setRatingId(creation.id);
      const response = await fetch("/api/creations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: creation.id,
          action: creation.likedByViewer ? "unlike" : "like",
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not rate this video.");
      replaceCreation({ ...creation, ...data });
    } catch (ratingError) {
      setError(ratingError.message);
    } finally {
      setRatingId(null);
    }
  };

  return (
    <section className="mt-8 border-t border-glass-border pt-10 md:mt-12 md:pt-14" aria-labelledby="community-showcase-title">
      <div className="mb-7 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.32em] text-secondary-500">Made with Seedance X</div>
          <h2 id="community-showcase-title" className="text-3xl font-semibold text-foreground md:text-5xl">Community showcase</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted">Explore videos published by creators, across cinematic, square, and vertical formats.</p>
        </div>

        <a href="/creations" className="inline-flex items-center gap-2 self-start rounded-full border border-glass-border bg-glass-bg px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-glass-hover md:self-auto">
          Publish yours
          <FaArrowRight className="text-[10px]" />
        </a>
      </div>

      {watchLinks.length > 0 && (
        <nav aria-label="Featured watch pages" className="mb-5 flex flex-wrap gap-4">
          {watchLinks.map(({ slug, title }) => (
            <Link key={slug} href={`/showcase/${slug}`} className="text-sm text-primary-400 underline">Watch {title}</Link>
          ))}
        </nav>
      )}

      <div className="mb-5 flex gap-2 overflow-x-auto pb-1 custom-scrollbar" aria-label="Filter community videos">
        {FILTERS.map((filter) => (
          <button
            key={filter}
            onClick={() => setActiveFilter(filter)}
            className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-semibold uppercase tracking-wider transition-all ${
              activeFilter === filter
                ? "bg-primary-500 text-slate-950"
                : "border border-glass-border bg-glass-bg text-muted hover:text-foreground"
            }`}
          >
            {filter}
          </button>
        ))}
        {creations.length > 0 && (
          <button type="button" onClick={() => setPreviewOverride(!previewsEnabled)} className="ml-auto shrink-0 rounded-full border border-glass-border px-4 py-2 text-xs text-foreground hover:bg-glass-hover">
            {previewsEnabled ? "Pause previews" : "Play previews"}
          </button>
        )}
      </div>

      {error && <p className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-xs text-red-300">{error}</p>}

      {loading ? (
        <div className="columns-1 gap-3 sm:columns-2 lg:columns-4">
          {[1, 1.4, 0.75, 1.75, 0.8, 1.2, 1.6, 0.7].map((ratio, index) => (
            <div key={`${ratio}-${index}`} className="mb-3 break-inside-avoid animate-pulse rounded-xl border border-glass-border bg-glass-bg" style={{ aspectRatio: ratio }} />
          ))}
        </div>
      ) : filteredCreations.length > 0 ? (
        <div className="columns-1 gap-3 sm:columns-2 lg:columns-4">
          {filteredCreations.map((creation) => {
            const ratio = getRatioValue(creation.aspectRatio);
            return (
              <article
                key={creation.id}
                className="group relative mb-3 break-inside-avoid overflow-hidden rounded-xl border border-white/10 bg-black shadow-lg shadow-black/20"
                style={{ aspectRatio: ratio }}
              >
                <ShowcasePreview key={creation.poster} poster={creation.poster} videoUrl={creation.videoUrl} autoplay={previewsEnabled && !selectedCreation} />
                <button
                  type="button"
                  onClick={() => setSelectedCreation(creation)}
                  className="group/play absolute inset-0 z-10 flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-400"
                  aria-label={`Play video: ${creation.prompt}`}
                >
                  <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border border-white/20 bg-black/60 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible/play:opacity-100 motion-reduce:transition-none">
                    <FaPlay className="text-sm" />
                  </span>
                </button>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/10" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 p-3">
                  <div className="min-w-0">
                    {creation.watchSlug ? (
                      <Link href={`/showcase/${creation.watchSlug}`} className="pointer-events-auto text-xs font-medium text-white underline">Watch {creation.prompt}</Link>
                    ) : <p className="line-clamp-2 text-xs font-medium leading-5 text-white">{creation.prompt}</p>}
                    <p className="mt-1 text-[9px] uppercase tracking-widest text-white/60">{creation.aspectRatio || "Auto"}</p>
                  </div>
                  <button
                    onClick={(event) => rateCreation(event, creation)}
                    disabled={ratingId === creation.id}
                    className={`pointer-events-auto relative z-30 flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-semibold backdrop-blur-xl transition-all disabled:opacity-50 ${
                      creation.likedByViewer
                        ? "border-pink-300/30 bg-pink-500/30 text-pink-100"
                        : "border-white/15 bg-black/45 text-white hover:bg-black/70"
                    }`}
                    aria-label={creation.likedByViewer ? "Remove love" : "Love this video"}
                  >
                    {creation.likedByViewer ? <FaHeart /> : <FaRegHeart />}
                    {creation.likeCount || 0}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-glass-border bg-glass-bg px-6 text-center">
          <FaRegHeart className="text-2xl text-primary-400" />
          <h3 className="mt-4 text-lg font-semibold text-foreground">{creations.length ? `No ${activeFilter.toLowerCase()} videos yet` : "The showcase is ready for its first creation"}</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted">Open a completed video in My creations and choose “Publish to community.”</p>
        </div>
      )}

      <VideoLightbox
        creation={selectedCreation}
        session={session}
        onClose={() => setSelectedCreation(null)}
        onChange={replaceCreation}
        showAuthor={false}
        showDownload={false}
        showReferenceImages={false}
      />
    </section>
  );
}
