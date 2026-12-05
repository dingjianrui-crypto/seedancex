# Pricing Management

Generation pricing is stored in PostgreSQL and managed from the protected `/admin` page. Only the authenticated account whose email is `dingjianrui@gmail.com` can open the page or call its administration API.

## Pricing model

The database stores:

- One active pricing mode: `RMB` or `USD`.
- RMB and USD prices per model, resolution, and input type.
- A profit percentage and discount percentage per model.
- An administrator-managed USD-to-RMB conversion rate used for settlement.

Both profit and discount default to zero. The effective price is:

```text
base USD price × (1 - discount / 100) × (1 + profit / 100)
```

The Admin Pricing tab displays the full RMB and USD expressions beside the active pricing controls, including the configured exchange rate and the final conversion from token usage to application credits.

When RMB mode is active, the configured RMB price is divided by the configured USD-to-RMB rate before applying discount and profit. USD mode uses the configured USD price directly. The resulting USD amount is converted to application credits at 2,000 credits per US dollar. The rate is editable in the Pricing tab and must be positive.

## Models and default list prices

The migration seeds these models:

- `seedance-2.5`
- `seedance-2.5-flash`
- `seedance-2.0`
- `seedance-2.0-fast`
- `seedance-2.0-mini`

Seedance 2.5 supports 480p, 720p, 1080p, and 4K. Seedance 2.5 4K is available on all tiers. Seedance 2.0 4K still requires Standard or Premium. Seedance 2.5 Flash supports 480p and 720p on all tiers.

The [BytePlus video pricing table](https://docs.byteplus.com/docs/en/modelark/model-pricing.md) lists the following per-million-token rates. The RMB defaults for these new options are converted at the initial ¥6.77/USD rate; admins can edit them independently. Existing rates and overrides are preserved.

| Model and resolution | USD without / with video | RMB without / with video |
| --- | --- | --- |
| Seedance 2.5, 4K | $4.70 / $2.90 | ¥31.819 / ¥19.633 |
| Seedance 2.5 Flash, 480p or 720p | $7.00 / $4.30 | ¥47.39 / ¥29.111 |

Flash uses the documented BytePlus model ID by default. Set `SEEDANCE_2_5_FLASH_MODEL` to the model or endpoint ID provisioned in your ModelArk account if different. On release, run `npx prisma migrate deploy` to seed the new rates; this does not replace the rates already stored. 4K output uses HEVC; browser playback depends on codec support.

## Estimates and final reconciliation

Token estimates use:

```text
(input video duration + output video duration)
× output width × output height × 24 / 1024
```

For video-input estimates where the exact input duration is unavailable, the app applies the provider's four-second minimum input component. The displayed amount remains an estimate.

At request submission, the app snapshots the selected mode, list price, effective USD price, profit, and discount on the `Creation`. The webhook uses that immutable effective-price snapshot with `usage.completion_tokens`, so later Admin changes cannot alter an in-flight generation. Older callbacks that only return `usage.total_tokens` remain supported as a compatibility fallback.

## Administration API

`GET /api/admin/pricing` returns the editable pricing configuration and `PUT /api/admin/pricing` validates and saves the complete configuration. Both endpoints repeat the server-side email authorization check and return `403` for every other account.

Validation rules include:

- Pricing mode must be RMB or USD.
- The USD-to-RMB rate must be positive.
- Every supported model/resolution/input combination must have a positive price.
- Discount must be between 0% and 100%.
- Profit must be between 0% and 1,000%.

The public `GET /api/pricing-config` endpoint returns the effective configuration required for client-side generation estimates. It never permits mutations.

## Adding models or resolutions

1. Add the model capability definition to `src/lib/seedance-models.js`.
2. Register its provider model ID in `src/lib/config.js`.
3. Add built-in fallback prices to `src/lib/seedance-pricing.js`.
4. Add matching seed rows in a new Prisma migration.
5. Generate and commit the Prisma migration, then run `npx prisma migrate deploy` during release.
