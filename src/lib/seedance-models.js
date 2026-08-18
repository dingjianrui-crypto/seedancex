export const SEEDANCE_MODEL_CAPABILITIES = {
  "seedance-2.5": {
    label: "Seedance 2.5",
    duration: { min: 4, max: 30 },
    referenceLimits: { image: 30, video: 10, audio: 10 },
    supportsAudioOnly: true,
    supportsVideoEdit: true,
    resolutions: ["480p", "720p", "1080p"],
    aspectRatios: ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9", "3:2", "2:3"],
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

export function getSeedanceDurationOptions(model) {
  const capabilities = getSeedanceModelCapabilities(model);
  if (!capabilities) return [];

  return Array.from(
    { length: capabilities.duration.max - capabilities.duration.min + 1 },
    (_, index) => capabilities.duration.min + index,
  );
}
