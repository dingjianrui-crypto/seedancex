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
export function getSeedanceEditMediaDurationLimits(model, type) {
  const capabilities = getSeedanceModelCapabilities(model);
  const max = capabilities.duration.max;
  const min = type === "video" ? capabilities.editVideoMinSeconds ?? 2 : 2;
  return { min, max, total: max };
}

export function getSeedanceEditMediaDurationError(model, type, durations) {
  const { min, max, total } = getSeedanceEditMediaDurationLimits(model, type);
  const knownDurations = durations.filter(Number.isFinite);
  const label = type === "video" ? "video" : "audio clip";
  if (knownDurations.some((seconds) => seconds < min || seconds > max)) {
    return `Each edit ${label} must be ${min}–${max} seconds long.`;
  }
  if (knownDurations.reduce((sum, seconds) => sum + seconds, 0) > total) {
    return `Edit ${label}s must total ${total} seconds or less.`;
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
