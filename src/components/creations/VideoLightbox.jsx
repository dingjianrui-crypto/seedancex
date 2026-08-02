"use client";

/* Dynamic user-hosted references intentionally bypass the Next image proxy. */
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  FaExpandAlt,
  FaGlobe,
  FaHeart,
  FaLock,
  FaMusic,
  FaRegHeart,
  FaTimes,
} from "react-icons/fa";
import { FiDownload } from "react-icons/fi";
import { downloadMedia } from "@/lib/utils";

export function VideoLightbox({
  creation,
  session,
  onClose,
  onChange,
  canPublish = false,
  showAuthor = true,
  showDownload = true,
  showReferenceImages = true,
}) {
  const [pendingAction, setPendingAction] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!creation) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [creation, onClose]);

  if (!creation) return null;

  const isPublished = Boolean(creation.publishedAt);
  const isCompleted = creation.status === "completed";

  const updateCreation = async (action) => {
    if ((action === "like" || action === "unlike") && !session) {
      signIn();
      return;
    }

    try {
      setPendingAction(action);
      setError(null);
      const response = await fetch("/api/creations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: creation.id, action }),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Could not update this creation.");
      onChange?.({ ...creation, ...data });
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setPendingAction(null);
    }
  };

  const handleDownload = async () => {
    if (!creation.videoUrl || downloading) return;

    try {
      setDownloading(true);
      await downloadMedia(creation.videoUrl, `seedance-${creation.id}.mp4`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md md:p-8"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Video details"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 8 }}
          className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#071006] shadow-2xl lg:h-[82vh] lg:flex-row"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="relative flex min-h-[280px] flex-1 items-center justify-center bg-black lg:min-h-0 lg:w-[62%]">
            {isCompleted && creation.videoUrl ? (
              <video
                src={creation.videoUrl}
                className="max-h-[55vh] w-full object-contain lg:max-h-full lg:h-full"
                controls
                autoPlay
                loop
                playsInline
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-sm text-slate-400">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500/30 border-t-primary-500" />
                {creation.status === "failed" ? "Generation failed" : "Generation in progress"}
              </div>
            )}

            {isPublished && showAuthor && (
              <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3 py-2 text-xs text-white backdrop-blur-xl">
                {creation.author?.image && (
                  <img src={creation.author.image} alt="" className="h-6 w-6 rounded-full" />
                )}
                <span>{creation.author?.name || "Published creation"}</span>
              </div>
            )}
          </div>

          <aside className="flex max-h-[42vh] w-full flex-col overflow-y-auto border-t border-white/10 bg-[linear-gradient(160deg,rgba(14,29,12,0.98),rgba(4,10,5,0.98))] p-5 custom-scrollbar lg:max-h-none lg:w-[38%] lg:border-l lg:border-t-0 lg:p-7">
            <div className="pr-10">
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.24em] text-primary-400">
                {isPublished ? "Community creation" : "Private creation"}
              </div>
              <p className="text-base leading-7 text-white">{creation.prompt}</p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 border-y border-white/10 py-5 text-xs">
              <Detail label="Ratio" value={creation.aspectRatio || "Auto"} />
              <Detail label="Resolution" value={creation.resolution || "—"} />
              <Detail label="Duration" value={creation.duration ? `${creation.duration}s` : "—"} />
              <Detail label="Model" value={creation.quality || "Seedance"} />
            </div>

            {((showReferenceImages && creation.inputImages?.length > 0) ||
              creation.videoFiles?.length > 0 ||
              creation.audioFiles?.length > 0) && (
              <div className="mt-5 space-y-4">
                {showReferenceImages && creation.inputImages?.length > 0 && (
                  <ReferenceGrid label="Image references" items={creation.inputImages} type="image" />
                )}
                {creation.videoFiles?.length > 0 && (
                  <ReferenceGrid label="Video references" items={creation.videoFiles} type="video" />
                )}
                {creation.audioFiles?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">Audio references</div>
                    {creation.audioFiles.map((audio, index) => (
                      <div key={`${audio}-${index}`} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 p-2 text-[10px] text-slate-300">
                        <FaMusic className="text-primary-400" />
                        <span className="truncate">{audio.split("/").pop()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-xs text-red-300">{error}</p>
            )}

            <div className="mt-auto grid gap-2 pt-6">
              {isPublished && (
                <button
                  onClick={() => updateCreation(creation.likedByViewer ? "unlike" : "like")}
                  disabled={pendingAction === "like" || pendingAction === "unlike"}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold transition-all disabled:opacity-50 ${
                    creation.likedByViewer
                      ? "border-pink-400/40 bg-pink-500/15 text-pink-300"
                      : "border-white/10 bg-white/5 text-white hover:bg-white/10"
                  }`}
                >
                  {creation.likedByViewer ? <FaHeart /> : <FaRegHeart />}
                  {creation.likeCount || 0} {creation.likeCount === 1 ? "Love" : "Loves"}
                </button>
              )}

              {canPublish && isCompleted && (
                <button
                  onClick={() => updateCreation(isPublished ? "unpublish" : "publish")}
                  disabled={pendingAction === "publish" || pendingAction === "unpublish"}
                  className="flex items-center justify-center gap-2 rounded-xl border border-primary-400/30 bg-primary-500/15 px-4 py-3 text-xs font-semibold text-primary-200 transition-all hover:bg-primary-500/25 disabled:opacity-50"
                >
                  {isPublished ? <FaLock /> : <FaGlobe />}
                  {isPublished ? "Remove from community" : "Publish to community"}
                </button>
              )}

              {showDownload && (
                <button
                  onClick={handleDownload}
                  disabled={!isCompleted || downloading}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[linear-gradient(135deg,var(--secondary-500),var(--primary-500))] px-4 py-3 text-xs font-semibold text-slate-950 transition-all hover:brightness-110 disabled:opacity-50"
                >
                  {downloading ? (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-950/30 border-t-slate-950" />
                  ) : (
                    <FiDownload />
                  )}
                  {downloading ? "Preparing download" : "Download video"}
                </button>
              )}
            </div>
          </aside>

          <button
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/55 text-white backdrop-blur-xl transition-colors hover:bg-black/80"
            aria-label="Close video details"
          >
            <FaTimes />
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function Detail({ label, value }) {
  return (
    <div className="rounded-lg bg-white/5 p-3">
      <div className="text-[9px] uppercase tracking-widest text-slate-500">{label}</div>
      <div className="mt-1 font-medium text-slate-200">{value}</div>
    </div>
  );
}

function ReferenceGrid({ label, items, type }) {
  return (
    <div className="space-y-2">
      <div className="text-[9px] font-semibold uppercase tracking-widest text-slate-400">{label}</div>
      <div className="grid grid-cols-4 gap-2">
        {items.map((item, index) => (
          <a
            key={`${item}-${index}`}
            href={item}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative aspect-square overflow-hidden rounded-lg border border-white/10 bg-white/5"
          >
            {type === "video" ? (
              <video src={item} className="h-full w-full object-cover" />
            ) : (
              <img src={item} alt="" className="h-full w-full object-cover" />
            )}
            <span className="absolute right-1 top-1 rounded bg-black/60 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <FaExpandAlt className="text-[8px]" />
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
