import { FatalError, RetryableError } from "workflow";
import { prisma } from "@/lib/prisma";
import { StorageService } from "@/lib/storage";

export async function persistGeneratedVideoWorkflow(creationId) {
  "use workflow";

  const persistedVideo = await transferGeneratedVideoToBlob(creationId);
  return finalizeGeneratedVideoUrl(creationId, persistedVideo);
}

async function transferGeneratedVideoToBlob(creationId) {
  "use step";

  const creation = await prisma.creation.findUnique({
    where: { id: creationId },
    select: {
      id: true,
      userId: true,
      status: true,
      videoUrl: true,
      savedUrl: true,
    },
  });

  if (!creation) {
    throw new FatalError(`Creation ${creationId} no longer exists.`);
  }

  if (creation.savedUrl && creation.videoUrl === creation.savedUrl) {
    return {
      blobUrl: creation.savedUrl,
      contentType: "video/mp4",
      reused: true,
    };
  }

  if (creation.status !== "completed" || !creation.videoUrl) {
    throw new FatalError(
      `Creation ${creationId} is not ready for video persistence.`,
    );
  }

  let sourceUrl;
  try {
    sourceUrl = new URL(creation.videoUrl);
  } catch {
    throw new FatalError(
      `Creation ${creationId} has an invalid source video URL.`,
    );
  }

  if (sourceUrl.protocol !== "https:") {
    throw new FatalError("Generated videos must be downloaded over HTTPS.");
  }

  let response;
  try {
    response = await fetch(sourceUrl, {
      redirect: "follow",
      headers: { Accept: "video/*,application/octet-stream" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "network error";
    throw new RetryableError(
      `Could not download the generated video: ${message}`,
      { retryAfter: "30s" },
    );
  }

  if (!response.url.startsWith("https://")) {
    throw new FatalError(
      "The generated video download redirected to a non-HTTPS URL.",
    );
  }

  if (response.status === 429) {
    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfterSeconds = Number(retryAfterHeader);
    const retryAfter = Number.isFinite(retryAfterSeconds)
      ? Math.max(0, retryAfterSeconds) * 1000
      : retryAfterHeader
        ? new Date(retryAfterHeader)
        : "1m";

    throw new RetryableError("The video host rate-limited the download.", {
      retryAfter:
        retryAfter instanceof Date && Number.isNaN(retryAfter.getTime())
          ? "1m"
          : retryAfter,
    });
  }

  if (response.status >= 500) {
    throw new RetryableError(
      `The video host returned ${response.status}.`,
      { retryAfter: "30s" },
    );
  }

  if (!response.ok || !response.body) {
    throw new FatalError(
      `The generated video could not be downloaded (${response.status}).`,
    );
  }

  const contentType =
    response.headers.get("content-type")?.split(";", 1)[0]?.trim() ||
    "video/mp4";

  if (contentType.startsWith("text/")) {
    throw new FatalError(
      `The generated video host returned ${contentType} instead of media.`,
    );
  }

  const blob = await StorageService.uploadGeneratedVideo({
    userId: creation.userId,
    creationId,
    body: response.body,
    contentType,
  });

  return {
    blobUrl: blob.url,
    contentType,
    size: Number(response.headers.get("content-length")) || null,
    reused: false,
  };
}

transferGeneratedVideoToBlob.maxRetries = 8;

async function finalizeGeneratedVideoUrl(creationId, persistedVideo) {
  "use step";

  const result = await prisma.creation.updateMany({
    where: {
      id: creationId,
      status: "completed",
    },
    data: {
      savedUrl: persistedVideo.blobUrl,
      videoUrl: persistedVideo.blobUrl,
      error: null,
    },
  });

  if (result.count === 0) {
    throw new FatalError(
      `Creation ${creationId} could not be finalized after persistence.`,
    );
  }

  return {
    creationId,
    videoUrl: persistedVideo.blobUrl,
    contentType: persistedVideo.contentType,
    size: persistedVideo.size || null,
    reused: persistedVideo.reused,
  };
}

finalizeGeneratedVideoUrl.maxRetries = 8;
