import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { approvedClips } from "@/lib/showcase";
import pilot from "./showcase-pilot.json";

// React cache deduplicates metadata and page reads within the request, not across viewers.
export const listPublicClips = cache(() => approvedClips(pilot, prisma.creation));
export const getPublicClip = cache(async (slug) => {
  const entry = pilot.find((clip) => clip.slug === slug);
  if (!entry) return null;
  const [clip] = await approvedClips([entry], prisma.creation);
  return clip || null;
});
