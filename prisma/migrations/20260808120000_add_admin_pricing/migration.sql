-- AlterTable
ALTER TABLE "Creation"
ADD COLUMN "pricingModeSnapshot" TEXT,
ADD COLUMN "unitPriceSnapshot" DOUBLE PRECISION,
ADD COLUMN "unitPriceUsdSnapshot" DOUBLE PRECISION,
ADD COLUMN "profitPercentSnapshot" DOUBLE PRECISION,
ADD COLUMN "discountPercentSnapshot" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "PricingConfiguration" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "pricingMode" TEXT NOT NULL DEFAULT 'RMB',
    "rmbPerUsd" DECIMAL(12,6) NOT NULL DEFAULT 6.77,
    "updatedByEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeedanceModelPricing" (
    "modelKey" TEXT NOT NULL,
    "profitPercent" DECIMAL(8,4) NOT NULL DEFAULT 0,
    "discountPercent" DECIMAL(8,4) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeedanceModelPricing_pkey" PRIMARY KEY ("modelKey")
);

-- CreateTable
CREATE TABLE "SeedancePrice" (
    "modelKey" TEXT NOT NULL,
    "pricingMode" TEXT NOT NULL,
    "resolution" TEXT NOT NULL,
    "inputType" TEXT NOT NULL,
    "pricePerMillion" DECIMAL(18,6) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeedancePrice_pkey" PRIMARY KEY ("modelKey","pricingMode","resolution","inputType")
);

-- CreateIndex
CREATE INDEX "SeedancePrice_pricingMode_modelKey_idx" ON "SeedancePrice"("pricingMode", "modelKey");

-- AddForeignKey
ALTER TABLE "SeedancePrice" ADD CONSTRAINT "SeedancePrice_modelKey_fkey" FOREIGN KEY ("modelKey") REFERENCES "SeedanceModelPricing"("modelKey") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed the global pricing configuration and per-model adjustments.
INSERT INTO "PricingConfiguration" ("id", "pricingMode", "rmbPerUsd", "updatedAt")
VALUES ('default', 'RMB', 6.77, CURRENT_TIMESTAMP);

INSERT INTO "SeedanceModelPricing" ("modelKey", "profitPercent", "discountPercent", "updatedAt")
VALUES
  ('seedance-2.5', 0, 0, CURRENT_TIMESTAMP),
  ('seedance-2.0', 0, 0, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 0, 0, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 0, 0, CURRENT_TIMESTAMP);

-- Seed provider list prices for both supported settlement modes.
INSERT INTO "SeedancePrice" ("modelKey", "pricingMode", "resolution", "inputType", "pricePerMillion", "updatedAt")
VALUES
  ('seedance-2.5', 'RMB', '480p', 'default', 70, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'RMB', '480p', 'withVideoInput', 42, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'RMB', '720p', 'default', 70, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'RMB', '720p', 'withVideoInput', 42, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '480p', 'default', 10.339734, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '480p', 'withVideoInput', 6.203840, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '720p', 'default', 10.339734, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '720p', 'withVideoInput', 6.203840, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '480p', 'default', 46, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '480p', 'withVideoInput', 28, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '720p', 'default', 46, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '720p', 'withVideoInput', 28, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '1080p', 'default', 51, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '1080p', 'withVideoInput', 31, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '4k', 'default', 26, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'RMB', '4k', 'withVideoInput', 16, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '480p', 'default', 7, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '480p', 'withVideoInput', 4.3, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '720p', 'default', 7, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '720p', 'withVideoInput', 4.3, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '1080p', 'default', 7.7, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '1080p', 'withVideoInput', 4.7, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '4k', 'default', 4, CURRENT_TIMESTAMP),
  ('seedance-2.0', 'USD', '4k', 'withVideoInput', 2.4, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'RMB', '480p', 'default', 37, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'RMB', '480p', 'withVideoInput', 22, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'RMB', '720p', 'default', 37, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'RMB', '720p', 'withVideoInput', 22, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'USD', '480p', 'default', 5.6, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'USD', '480p', 'withVideoInput', 3.3, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'USD', '720p', 'default', 5.6, CURRENT_TIMESTAMP),
  ('seedance-2.0-fast', 'USD', '720p', 'withVideoInput', 3.3, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'RMB', '480p', 'default', 23, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'RMB', '480p', 'withVideoInput', 14, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'RMB', '720p', 'default', 23, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'RMB', '720p', 'withVideoInput', 14, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'USD', '480p', 'default', 3.5, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'USD', '480p', 'withVideoInput', 2.1, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'USD', '720p', 'default', 3.5, CURRENT_TIMESTAMP),
  ('seedance-2.0-mini', 'USD', '720p', 'withVideoInput', 2.1, CURRENT_TIMESTAMP);
