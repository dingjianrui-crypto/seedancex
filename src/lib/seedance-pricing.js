import {
  SEEDANCE_HIGH_RESOLUTIONS,
  SEEDANCE_MODEL_OPTIONS,
  SEEDANCE_RESOLUTION_OPTIONS,
  getSeedanceModelCapabilities,
} from "@/lib/seedance-models";

const CREDITS_PER_DOLLAR = 2000;
const TOKENS_PER_MILLION = 1_000_000;
const FRAME_RATE = 24;
const MINIMUM_VIDEO_INPUT_SECONDS = 4;

export const DEFAULT_RMB_PER_USD = 6.77;
export const DEFAULT_SEEDANCE_PRICING_MODE = "RMB";
export const SEEDANCE_PRICING_MODES = ["RMB", "USD"];
export { SEEDANCE_HIGH_RESOLUTIONS, SEEDANCE_MODEL_OPTIONS, SEEDANCE_RESOLUTION_OPTIONS };

const OUTPUT_DIMENSIONS = {
  "480p": {
    "16:9": [864, 496],
    "4:3": [752, 560],
    "1:1": [640, 640],
    "3:4": [560, 752],
    "9:16": [496, 864],
    "21:9": [992, 432],
    "3:2": [784, 520],
    "2:3": [520, 784],
  },
  "720p": {
    "16:9": [1280, 720],
    "4:3": [1112, 834],
    "1:1": [960, 960],
    "3:4": [834, 1112],
    "9:16": [720, 1280],
    "21:9": [1470, 630],
    "3:2": [1176, 784],
    "2:3": [784, 1176],
  },
  "1080p": {
    "16:9": [1920, 1080],
    "4:3": [1664, 1248],
    "1:1": [1440, 1440],
    "3:4": [1248, 1664],
    "9:16": [1080, 1920],
    "21:9": [2206, 946],
  },
  "4k": {
    "16:9": [3840, 2160],
    "4:3": [3326, 2494],
    "1:1": [2880, 2880],
    "3:4": [2494, 3326],
    "9:16": [2160, 3840],
    "21:9": [4398, 1886],
  },
};

const SEEDANCE_2_5_480P_DIMENSIONS = {
  "16:9": [854, 480],
  "9:16": [480, 854],
};

// BytePlus rates per million tokens. RMB defaults for new options use the seeded FX rate.
const DEFAULT_PRICES = {
  "seedance-2.5": {
    RMB: {
      default: { "480p": 70, "720p": 70, "1080p": 77, "4k": 31.819 },
      withVideoInput: { "480p": 42, "720p": 42, "1080p": 46, "4k": 19.633 },
    },
    USD: {
      default: { "480p": 10.339734, "720p": 10.339734, "1080p": 11.373708, "4k": 4.7 },
      withVideoInput: { "480p": 6.20384, "720p": 6.20384, "1080p": 6.794682, "4k": 2.9 },
    },
  },
  "seedance-2.5-flash": {
    RMB: {
      default: { "480p": 47.39, "720p": 47.39 },
      withVideoInput: { "480p": 29.111, "720p": 29.111 },
    },
    USD: {
      default: { "480p": 7, "720p": 7 },
      withVideoInput: { "480p": 4.3, "720p": 4.3 },
    },
  },
  "seedance-2.0": {
    RMB: {
      default: { "480p": 46, "720p": 46, "1080p": 51, "4k": 26 },
      withVideoInput: { "480p": 28, "720p": 28, "1080p": 31, "4k": 16 },
    },
    USD: {
      default: { "480p": 7, "720p": 7, "1080p": 7.7, "4k": 4 },
      withVideoInput: { "480p": 4.3, "720p": 4.3, "1080p": 4.7, "4k": 2.4 },
    },
  },
  "seedance-2.0-fast": {
    RMB: {
      default: { "480p": 37, "720p": 37 },
      withVideoInput: { "480p": 22, "720p": 22 },
    },
    USD: {
      default: { "480p": 5.6, "720p": 5.6 },
      withVideoInput: { "480p": 3.3, "720p": 3.3 },
    },
  },
  "seedance-2.0-mini": {
    RMB: {
      default: { "480p": 23, "720p": 23 },
      withVideoInput: { "480p": 14, "720p": 14 },
    },
    USD: {
      default: { "480p": 3.5, "720p": 3.5 },
      withVideoInput: { "480p": 2.1, "720p": 2.1 },
    },
  },
};

function cloneDefaultModels() {
  return Object.fromEntries(
    SEEDANCE_MODEL_OPTIONS.map((model) => [
      model,
      {
        profitPercent: 0,
        discountPercent: 0,
        prices: structuredClone(DEFAULT_PRICES[model]),
      },
    ]),
  );
}

export function createDefaultSeedancePricingConfig() {
  return {
    pricingMode: DEFAULT_SEEDANCE_PRICING_MODE,
    rmbPerUsd: DEFAULT_RMB_PER_USD,
    updatedAt: null,
    updatedByEmail: null,
    models: cloneDefaultModels(),
  };
}

export const DEFAULT_SEEDANCE_PRICING_CONFIG = createDefaultSeedancePricingConfig();

export function normalizeSeedancePricingMode(pricingMode) {
  const normalized = String(pricingMode || DEFAULT_SEEDANCE_PRICING_MODE)
    .trim()
    .toUpperCase();

  return SEEDANCE_PRICING_MODES.includes(normalized)
    ? normalized
    : DEFAULT_SEEDANCE_PRICING_MODE;
}

export function getSeedancePriceQuote({
  model,
  resolution,
  hasVideoInput,
  pricingConfig = DEFAULT_SEEDANCE_PRICING_CONFIG,
}) {
  const pricingMode = normalizeSeedancePricingMode(pricingConfig.pricingMode);
  const modelPricing = pricingConfig.models?.[model];
  const inputType = hasVideoInput ? "withVideoInput" : "default";
  const unitPrice = Number(
    modelPricing?.prices?.[pricingMode]?.[inputType]?.[resolution],
  );
  const rmbPerUsd = Number(pricingConfig.rmbPerUsd);
  const profitPercent = Number(modelPricing?.profitPercent || 0);
  const discountPercent = Number(modelPricing?.discountPercent || 0);

  if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
    throw new Error("Unsupported Seedance pricing configuration");
  }
  if (pricingMode === "RMB" && (!Number.isFinite(rmbPerUsd) || rmbPerUsd <= 0)) {
    throw new Error("Invalid RMB to USD exchange rate");
  }

  const unitPriceUsd = pricingMode === "RMB" ? unitPrice / rmbPerUsd : unitPrice;
  const effectiveUnitPriceUsd =
    unitPriceUsd *
    (1 - discountPercent / 100) *
    (1 + profitPercent / 100);

  return {
    pricingMode,
    unitPrice,
    unitPriceUsd,
    effectiveUnitPriceUsd,
    profitPercent,
    discountPercent,
  };
}

export function isSeedanceResolutionSupported({
  model,
  resolution,
  pricingMode,
  pricingConfig = DEFAULT_SEEDANCE_PRICING_CONFIG,
}) {
  const capabilities = getSeedanceModelCapabilities(model);
  const normalizedMode = normalizeSeedancePricingMode(
    pricingMode || pricingConfig.pricingMode,
  );

  return Boolean(
    capabilities?.resolutions.includes(resolution) &&
      pricingConfig.models?.[model]?.prices?.[normalizedMode]?.default?.[
        resolution
      ] > 0,
  );
}

export function isSeedanceResolutionTierRestricted({ model, resolution }) {
  return (
    SEEDANCE_HIGH_RESOLUTIONS.includes(resolution) &&
    model !== "seedance-2.5"
  );
}

export function getEstimatedVideoTokens({
  model,
  duration,
  resolution,
  aspectRatio,
  hasVideoInput = false,
  inputVideoDuration = 0,
}) {
  const seriesDimensions = resolution === "480p" && getSeedanceModelCapabilities(model)?.supportsOmniTaskType
    ? SEEDANCE_2_5_480P_DIMENSIONS[aspectRatio]
    : null;
  const dimensions = seriesDimensions || OUTPUT_DIMENSIONS[resolution]?.[aspectRatio];

  if (!dimensions) {
    throw new Error("Unsupported resolution or aspect ratio");
  }

  const [width, height] = dimensions;
  const inputSeconds = hasVideoInput
    ? Math.max(Number(inputVideoDuration) || 0, MINIMUM_VIDEO_INPUT_SECONDS)
    : 0;
  return Math.ceil(
    ((Number(duration) + inputSeconds) * width * height * FRAME_RATE) / 1024,
  );
}

export function getSeedanceCreditCost({
  totalTokens,
  effectiveUnitPriceUsd,
}) {
  if (!Number.isFinite(totalTokens) || totalTokens < 0) {
    throw new Error("Seedance token usage must be a non-negative number");
  }
  if (!Number.isFinite(effectiveUnitPriceUsd) || effectiveUnitPriceUsd < 0) {
    throw new Error("Seedance USD price must be a non-negative number");
  }

  return Math.ceil(
    (totalTokens * effectiveUnitPriceUsd * CREDITS_PER_DOLLAR) /
      TOKENS_PER_MILLION,
  );
}

export function getEstimatedSeedanceCreditCost({
  duration,
  resolution,
  aspectRatio,
  model,
  hasVideoInput,
  inputVideoDuration = 0,
  pricingConfig = DEFAULT_SEEDANCE_PRICING_CONFIG,
}) {
  const totalTokens = getEstimatedVideoTokens({
    model,
    duration,
    resolution,
    aspectRatio,
    hasVideoInput,
    inputVideoDuration,
  });
  const quote = getSeedancePriceQuote({
    model,
    resolution,
    hasVideoInput,
    pricingConfig,
  });

  return getSeedanceCreditCost({
    totalTokens,
    effectiveUnitPriceUsd: quote.effectiveUnitPriceUsd,
  });
}
