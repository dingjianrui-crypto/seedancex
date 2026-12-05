INSERT INTO "SeedanceModelPricing" ("modelKey", "profitPercent", "discountPercent", "updatedAt")
VALUES ('seedance-2.5-flash', 0, 0, CURRENT_TIMESTAMP)
ON CONFLICT ("modelKey") DO NOTHING;

INSERT INTO "SeedancePrice" ("modelKey", "pricingMode", "resolution", "inputType", "pricePerMillion", "updatedAt")
VALUES
  ('seedance-2.5', 'RMB', '4k', 'default', 31.819, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'RMB', '4k', 'withVideoInput', 19.633, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '4k', 'default', 4.7, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '4k', 'withVideoInput', 2.9, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'RMB', '480p', 'default', 47.39, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'RMB', '480p', 'withVideoInput', 29.111, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'RMB', '720p', 'default', 47.39, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'RMB', '720p', 'withVideoInput', 29.111, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'USD', '480p', 'default', 7, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'USD', '480p', 'withVideoInput', 4.3, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'USD', '720p', 'default', 7, CURRENT_TIMESTAMP),
  ('seedance-2.5-flash', 'USD', '720p', 'withVideoInput', 4.3, CURRENT_TIMESTAMP)
ON CONFLICT ("modelKey", "pricingMode", "resolution", "inputType") DO NOTHING;
