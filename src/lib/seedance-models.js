const SEEDANCE_2_5_SERIES = {
  duration: { min: 4, max: 30 },
  supportsAudioOnly: true,
  supportsVideoEdit: true,
  supportsOmniTaskType: true,
  editVideoMinSeconds: 4,
  requiresAdaptiveImageRatio: true,
  aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9"],
};

export const SEEDANCE_MODEL_CAPABILITIES = {
  "seedance-2.5": {
    ...SEEDANCE_2_5_SERIES,
    label: "Seedance 2.5",
    referenceLimits: { image: 30, video: 10, audio: 10 },
    resolutions: ["480p", "720p", "1080p", "4k"],
  },
  "seedance-2.5-flash": {
    ...SEEDANCE_2_5_SERIES,
    label: "Seedance 2.5 Flash",
    referenceLimits: { image: 10, video: 5, audio: 5 },
    resolutions: ["480p", "720p"],
  },
  "seedance-2.0": {
    label: "Seedance 2.0",
    duration: { min: 4, max: 15 },
    referenceLimits: { image: 9, video: 3, audio: 3 },
    supportsAudioOnly: false,
    supportsVideoEdit: true,
    resolutions: ["480p", "720p", "1080p", "4k"],
    aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9"],
  },
  "seedance-2.0-fast": {
    label: "Seedance 2.0 Fast",
    duration: { min: 4, max: 15 },
    referenceLimits: { image: 9, video: 3, audio: 3 },
    supportsAudioOnly: false,
    supportsVideoEdit: true,
    resolutions: ["480p", "720p"],
    aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9"],
  },
  "seedance-2.0-mini": {
    label: "Seedance 2.0 Mini",
    duration: { min: 4, max: 15 },
    referenceLimits: { image: 9, video: 3, audio: 3 },
    supportsAudioOnly: false,
    supportsVideoEdit: true,
    resolutions: ["480p", "720p"],
    aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9"],
  },
};

export const SEEDANCE_MODEL_OPTIONS = Object.keys(SEEDANCE_MODEL_CAPABILITIES);
export const SEEDANCE_RESOLUTION_OPTIONS = ["480p", "720p", "1080p", "4k"];
export const SEEDANCE_HIGH_RESOLUTIONS = ["1080p", "4k"];

export function getSeedanceModelCapabilities(model) {
  return SEEDANCE_MODEL_CAPABILITIES[model] || null;
}

// Volcengine documents separate combined limits for video and audio references.
export function getSeedanceReferenceDurationLimits(model, mode, type) {
  const capabilities = getSeedanceModelCapabilities(model);
  const max = capabilities.duration.max;
  const min = mode === "edit-video" && type === "video"
    ? capabilities.editVideoMinSeconds ?? 2
    : 2;
  return { min, max, total: max };
}

export function getSeedanceReferenceDurationError(model, mode, type, durations) {
  const { min, max, total } = getSeedanceReferenceDurationLimits(model, mode, type);
  const invalidIndex = durations.findIndex((seconds) =>
    Number.isFinite(seconds) && (seconds < min || seconds > max),
  );
  if (invalidIndex !== -1) {
    return `@${type}${invalidIndex + 1} is ${durations[invalidIndex].toFixed(2)} seconds. Reference clips must be ${min}–${max} seconds long. Trim or replace this clip.`;
  }
  const label = type === "video" ? "videos" : "audio clips";
  if (durations.filter(Number.isFinite).reduce((sum, seconds) => sum + seconds, 0) > total) {
    return `Reference ${label} must total ${total} seconds or less. Trim or remove a clip.`;
  }
  return null;
}

// BytePlus Create Video Generation Task API: 2.5 first-frame tasks must
// preserve the first image's ratio. The 2.0 series also allows fixed ratios.
export function requiresSeedanceAdaptiveRatio(model, mode) {
  return (
    mode === "edit-video" ||
    (mode === "image-to-video" &&
      getSeedanceModelCapabilities(model)?.requiresAdaptiveImageRatio === true)
  );
}

export function getSeedanceRequestAspectRatio(model, mode, aspectRatio = "16:9") {
  return requiresSeedanceAdaptiveRatio(model, mode) ? "adaptive" : aspectRatio;
}

export function getSeedanceAspectRatioOptions(model, mode) {
  const capabilities = getSeedanceModelCapabilities(model);
  if (!capabilities) return [];
  return requiresSeedanceAdaptiveRatio(model, mode)
    ? ["adaptive"]
    : [...capabilities.aspectRatios, "adaptive"];
}

export function getSeedanceDurationOptions(model) {
  const capabilities = getSeedanceModelCapabilities(model);
  if (!capabilities) return [];

  return Array.from(
    { length: capabilities.duration.max - capabilities.duration.min + 1 },
    (_, index) => capabilities.duration.min + index,
  );
}
