import "server-only";

import { prisma } from "@/lib/prisma";
import {
  SEEDANCE_PRICING_MODES,
  createDefaultSeedancePricingConfig,
  normalizeSeedancePricingMode,
} from "@/lib/seedance-pricing";
import {
  SEEDANCE_MODEL_OPTIONS,
  getSeedanceModelCapabilities,
} from "@/lib/seedance-models";

const INPUT_TYPES = ["default", "withVideoInput"];
const MAX_PRICE_PER_MILLION = 1_000_000;
const MAX_PROFIT_PERCENT = 1_000;

function toNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function mergeDatabaseConfig(configuration, modelSettings) {
  const result = createDefaultSeedancePricingConfig();

  if (configuration) {
    result.pricingMode = normalizeSeedancePricingMode(
      configuration.pricingMode,
    );
    result.rmbPerUsd = toNumber(configuration.rmbPerUsd, result.rmbPerUsd);
    result.updatedAt = configuration.updatedAt?.toISOString?.() || null;
    result.updatedByEmail = configuration.updatedByEmail || null;
  }

  modelSettings.forEach((setting) => {
    if (!result.models[setting.modelKey]) return;

    result.models[setting.modelKey].profitPercent = toNumber(
      setting.profitPercent,
    );
    result.models[setting.modelKey].discountPercent = toNumber(
      setting.discountPercent,
    );

    setting.prices.forEach((price) => {
      const mode = normalizeSeedancePricingMode(price.pricingMode);
      const inputType = INPUT_TYPES.includes(price.inputType)
        ? price.inputType
        : null;

      if (!inputType) return;
      result.models[setting.modelKey].prices[mode][inputType][
        price.resolution
      ] = toNumber(price.pricePerMillion);
    });
  });

  return result;
}

export async function getSeedancePricingConfiguration({
  allowFallback = true,
} = {}) {
  try {
    const [configuration, modelSettings] = await Promise.all([
      prisma.pricingConfiguration.findUnique({ where: { id: "default" } }),
      prisma.seedanceModelPricing.findMany({ include: { prices: true } }),
    ]);

    return mergeDatabaseConfig(configuration, modelSettings);
  } catch (error) {
    if (!allowFallback) throw error;
    console.error(
      "[PRICING_CONFIG_FALLBACK] Database pricing is unavailable; using built-in defaults.",
      error,
    );
    return createDefaultSeedancePricingConfig();
  }
}

function requireNumber(value, label, { min, max }) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw new Error(`${label} must be between ${min} and ${max}.`);
  }
  return number;
}

export function normalizePricingUpdate(input) {
  const pricingMode = String(input?.pricingMode || "").toUpperCase();
  if (!SEEDANCE_PRICING_MODES.includes(pricingMode)) {
    throw new Error("Pricing mode must be RMB or USD.");
  }

  const normalized = createDefaultSeedancePricingConfig();
  normalized.pricingMode = pricingMode;
  normalized.rmbPerUsd = requireNumber(
    input?.rmbPerUsd,
    "USD to RMB rate",
    { min: 0.000001, max: 1_000_000 },
  );

  SEEDANCE_MODEL_OPTIONS.forEach((modelKey) => {
    const submittedModel = input?.models?.[modelKey];
    if (!submittedModel) {
      throw new Error(`Missing pricing configuration for ${modelKey}.`);
    }

    normalized.models[modelKey].profitPercent = requireNumber(
      submittedModel.profitPercent,
      `${modelKey} profit percentage`,
      { min: 0, max: MAX_PROFIT_PERCENT },
    );
    normalized.models[modelKey].discountPercent = requireNumber(
      submittedModel.discountPercent,
      `${modelKey} discount percentage`,
      { min: 0, max: 100 },
    );

    const capabilities = getSeedanceModelCapabilities(modelKey);
    SEEDANCE_PRICING_MODES.forEach((mode) => {
      INPUT_TYPES.forEach((inputType) => {
        capabilities.resolutions.forEach((resolution) => {
          normalized.models[modelKey].prices[mode][inputType][resolution] =
            requireNumber(
              submittedModel.prices?.[mode]?.[inputType]?.[resolution],
              `${modelKey} ${mode} ${resolution} ${inputType} price`,
              { min: 0.000001, max: MAX_PRICE_PER_MILLION },
            );
        });
      });
    });
  });

  return normalized;
}

export async function updateSeedancePricingConfiguration(input, adminEmail) {
  const normalized = normalizePricingUpdate(input);

  await prisma.$transaction(async (tx) => {
    await tx.pricingConfiguration.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        pricingMode: normalized.pricingMode,
        rmbPerUsd: normalized.rmbPerUsd,
        updatedByEmail: adminEmail,
      },
      update: {
        pricingMode: normalized.pricingMode,
        rmbPerUsd: normalized.rmbPerUsd,
        updatedByEmail: adminEmail,
      },
    });

    for (const modelKey of SEEDANCE_MODEL_OPTIONS) {
      const model = normalized.models[modelKey];
      await tx.seedanceModelPricing.upsert({
        where: { modelKey },
        create: {
          modelKey,
          profitPercent: model.profitPercent,
          discountPercent: model.discountPercent,
        },
        update: {
          profitPercent: model.profitPercent,
          discountPercent: model.discountPercent,
        },
      });

      const capabilities = getSeedanceModelCapabilities(modelKey);
      for (const pricingMode of SEEDANCE_PRICING_MODES) {
        for (const inputType of INPUT_TYPES) {
          for (const resolution of capabilities.resolutions) {
            const pricePerMillion =
              model.prices[pricingMode][inputType][resolution];
            await tx.seedancePrice.upsert({
              where: {
                modelKey_pricingMode_resolution_inputType: {
                  modelKey,
                  pricingMode,
                  resolution,
                  inputType,
                },
              },
              create: {
                modelKey,
                pricingMode,
                resolution,
                inputType,
                pricePerMillion,
              },
              update: { pricePerMillion },
            });
          }
        }
      }
    }
  });

  return getSeedancePricingConfiguration({ allowFallback: false });
}
