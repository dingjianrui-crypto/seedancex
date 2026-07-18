const CREDITS_PER_DOLLAR = 2000;
const TOKENS_PER_MILLION = 1_000_000;
const FRAME_RATE = 24;
const RMB_PER_USD = 6.77;

export const DEFAULT_CREDIT_PROFIT_FACTOR = 1.2;
export const DEFAULT_SEEDANCE_PRICING_MODE = "RMB";
export const SEEDANCE_PRICING_MODES = ["RMB", "USD"];
export const SEEDANCE_MODEL_OPTIONS = [
  "seedance-2.0",
  "seedance-2.0-fast",
  "seedance-2.0-mini",
];
export const SEEDANCE_RESOLUTION_OPTIONS = ["480p", "720p", "1080p", "4k"];
export const SEEDANCE_HIGH_RESOLUTIONS = ["1080p", "4k"];

const OUTPUT_DIMENSIONS = {
  "480p": {
    "16:9": [864, 496],
    "4:3": [752, 560],
    "1:1": [640, 640],
    "3:4": [560, 752],
    "9:16": [496, 864],
    "21:9": [992, 432],
  },
  "720p": {
    "16:9": [1280, 720],
    "4:3": [1112, 834],
    "1:1": [960, 960],
    "3:4": [834, 1112],
    "9:16": [720, 1280],
    "21:9": [1470, 630],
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
    "4:3": [3328, 2496],
    "1:1": [2880, 2880],
    "3:4": [2496, 3328],
    "9:16": [2160, 3840],
    "21:9": [4412, 1892],
  },
};

const PRICE_PER_MILLION_TOKENS_RMB = {
  "seedance-2.0": {
    default: {
      "480p": 46,
      "720p": 46,
      "1080p": 51,
      "4k": 26,
    },
    withVideoInput: {
      "480p": 28,
      "720p": 28,
      "1080p": 31,
      "4k": 16,
    },
  },
  "seedance-2.0-fast": {
    default: {
      "480p": 37,
      "720p": 37,
    },
    withVideoInput: {
      "480p": 22,
      "720p": 22,
    },
  },
  "seedance-2.0-mini": {
    default: {
      "480p": 23,
      "720p": 23,
    },
    withVideoInput: {
      "480p": 14,
      "720p": 14,
    },
  },
};

const PRICE_PER_MILLION_TOKENS_USD = {
  "seedance-2.0": {
    default: {
      "480p": 7,
      "720p": 7,
      "1080p": 7.7,
      "4k": 4,
    },
    withVideoInput: {
      "480p": 4.3,
      "720p": 4.3,
      "1080p": 4.7,
      "4k": 2.4,
    },
  },
  "seedance-2.0-fast": {
    default: {
      "480p": 5.6,
      "720p": 5.6,
    },
    withVideoInput: {
      "480p": 3.3,
      "720p": 3.3,
    },
  },
  "seedance-2.0-mini": {
    default: {
      "480p": 3.5,
      "720p": 3.5,
    },
    withVideoInput: {
      "480p": 2.1,
      "720p": 2.1,
    },
  },
};

const PRICE_PER_MILLION_TOKENS_BY_MODE = {
  RMB: PRICE_PER_MILLION_TOKENS_RMB,
  USD: PRICE_PER_MILLION_TOKENS_USD,
};

export function normalizeSeedancePricingMode(pricingMode) {
  const normalized = String(pricingMode || DEFAULT_SEEDANCE_PRICING_MODE)
    .trim()
    .toUpperCase();

  return SEEDANCE_PRICING_MODES.includes(normalized)
    ? normalized
    : DEFAULT_SEEDANCE_PRICING_MODE;
}

function getPricePerMillionTokensUsd({
  model,
  resolution,
  hasVideoInput,
  pricingMode,
}) {
  const normalizedPricingMode = normalizeSeedancePricingMode(pricingMode);
  const pricing =
    PRICE_PER_MILLION_TOKENS_BY_MODE[normalizedPricingMode]?.[model];
  const pricePerMillionTokens =
    pricing?.[hasVideoInput ? "withVideoInput" : "default"]?.[resolution];

  if (pricePerMillionTokens === undefined) {
    throw new Error("Unsupported Seedance pricing configuration");
  }

  return normalizedPricingMode === "RMB"
    ? pricePerMillionTokens / RMB_PER_USD
    : pricePerMillionTokens;
}

export function isSeedanceResolutionSupported({
  model,
  resolution,
  pricingMode = DEFAULT_SEEDANCE_PRICING_MODE,
}) {
  const normalizedPricingMode = normalizeSeedancePricingMode(pricingMode);
  const pricing = PRICE_PER_MILLION_TOKENS_BY_MODE[normalizedPricingMode];

  return pricing?.[model]?.default?.[resolution] !== undefined;
}

export function getEstimatedVideoTokens({ duration, resolution, aspectRatio }) {
  const dimensions = OUTPUT_DIMENSIONS[resolution]?.[aspectRatio];

  if (!dimensions) {
    throw new Error("Unsupported resolution or aspect ratio");
  }

  const [width, height] = dimensions;
  return Math.ceil((duration * width * height * FRAME_RATE) / 1024);
}

export function getSeedanceCreditCost({
  totalTokens,
  model,
  resolution,
  hasVideoInput,
  profitFactor = DEFAULT_CREDIT_PROFIT_FACTOR,
  pricingMode = DEFAULT_SEEDANCE_PRICING_MODE,
}) {
  if (!Number.isFinite(profitFactor) || profitFactor <= 0) {
    throw new Error("Credit profit factor must be a positive number");
  }

  const pricePerMillionTokensUsd = getPricePerMillionTokensUsd({
    model,
    resolution,
    hasVideoInput,
    pricingMode,
  });

  return Math.ceil(
    (totalTokens *
      pricePerMillionTokensUsd *
      CREDITS_PER_DOLLAR *
      profitFactor) /
      TOKENS_PER_MILLION,
  );
}

export function getEstimatedSeedanceCreditCost({
  duration,
  resolution,
  aspectRatio,
  model,
  hasVideoInput,
  profitFactor = DEFAULT_CREDIT_PROFIT_FACTOR,
  pricingMode = DEFAULT_SEEDANCE_PRICING_MODE,
}) {
  const totalTokens = getEstimatedVideoTokens({
    duration,
    resolution,
    aspectRatio,
  });

  return getSeedanceCreditCost({
    totalTokens,
    model,
    resolution,
    hasVideoInput,
    profitFactor,
    pricingMode,
  });
}
