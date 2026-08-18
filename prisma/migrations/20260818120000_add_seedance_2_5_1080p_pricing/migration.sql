INSERT INTO "SeedancePrice" ("modelKey", "pricingMode", "resolution", "inputType", "pricePerMillion", "updatedAt")
VALUES
  ('seedance-2.5', 'RMB', '1080p', 'default', 77, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'RMB', '1080p', 'withVideoInput', 46, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '1080p', 'default', 11.373708, CURRENT_TIMESTAMP),
  ('seedance-2.5', 'USD', '1080p', 'withVideoInput', 6.794682, CURRENT_TIMESTAMP)
ON CONFLICT ("modelKey", "pricingMode", "resolution", "inputType") DO NOTHING;
