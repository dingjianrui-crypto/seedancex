# Pricing Management

This project manages generation credits in `src/lib/seedance-pricing.js`.

## Where Pricing Lives

`src/lib/seedance-pricing.js` contains four important values:

- `CREDITS_PER_DOLLAR`: how many app credits represent one US dollar.
- `TOKENS_PER_MILLION`: the billing unit used by the provider price table.
- `OUTPUT_DIMENSIONS`: the generated video dimensions for each resolution and aspect ratio.
- `PRICE_PER_MILLION_TOKENS_RMB` and `PRICE_PER_MILLION_TOKENS_USD`: provider price tables by app model key, input type, and resolution.

`src/lib/server/credit-pricing.js` reads `SEEDANCE_PRICING_MODE` and `CREDIT_PROFIT_FACTOR` from the environment. If `SEEDANCE_PRICING_MODE` is missing or invalid, the app uses `RMB`. If `CREDIT_PROFIT_FACTOR` is missing or invalid, the app uses `DEFAULT_CREDIT_PROFIT_FACTOR` from `src/lib/seedance-pricing.js`.

## How Credits Are Calculated

The estimate before generation uses:

```text
estimated tokens = ceil(duration * width * height * frame rate / 1024)
```

Then the credit cost is:

```text
credits = ceil(total tokens * price per million tokens * credits per dollar * profit factor / 1,000,000)
```

When `SEEDANCE_PRICING_MODE=RMB`, RMB prices are converted to USD using the fixed `RMB_PER_USD` rate in `src/lib/seedance-pricing.js`. When `SEEDANCE_PRICING_MODE=USD`, the USD price table is used directly and no RMB/USD conversion is applied.

The app uses the same pricing function in two places:

- Before request submission, `src/lib/services/ai.js` estimates credits and deducts them from the user.
- When the Seedance webhook returns actual `total_tokens`, `src/app/api/webhook/seedance/route.js` calculates the final credit cost and reconciles the difference.

## Current Model Pricing

The app currently uses these model keys:

- `seedance-2.0`
- `seedance-2.0-fast`
- `seedance-2.0-mini`

Each model has two price groups:

- `default`: used for text, image, and reference generations without video input.
- `withVideoInput`: used when reference generation includes video input.

Example:

```js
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
};
```

## Change Price For An Existing Model And Resolution

Edit the matching pricing table in `src/lib/seedance-pricing.js`: `PRICE_PER_MILLION_TOKENS_RMB` for RMB mode or `PRICE_PER_MILLION_TOKENS_USD` for USD mode.

For example, to change the `seedance-2.0` `720p` default price:

```js
"seedance-2.0": {
  default: {
    "720p": 8,
  },
}
```

If the model can also run with video input, update the matching `withVideoInput` price:

```js
"seedance-2.0": {
  withVideoInput: {
    "720p": 5,
  },
}
```

## Add A New Resolution For An Existing Model

1. Add the resolution dimensions to `OUTPUT_DIMENSIONS`.
2. Add that resolution to the model's `default` price table.
3. Add that resolution to the model's `withVideoInput` price table if video input is supported.
4. Update UI/API resolution validation if the new resolution should be selectable.

Resolution validation currently appears in:

- `src/app/page.js`
- `src/lib/services/ai.js`

## Configure Pricing For A New Model

1. Add the provider model id to `config.ai.seedance.models` in `src/lib/config.js`.
2. Add the display option to `MODELS` in `src/app/page.js`.
3. Add a new model key to both pricing tables in `src/lib/seedance-pricing.js`.
4. Add `default` prices for every supported resolution.
5. Add `withVideoInput` prices for every supported resolution if video input is supported.
6. Update any model-specific resolution rules in `src/app/page.js` and `src/lib/services/ai.js`.

Example:

```js
// src/lib/config.js
models: {
  "seedance-2.0": process.env.SEEDANCE_2_0_MODEL || "doubao-seedance-2-0-260128",
  "my-new-model": process.env.SEEDANCE_MY_NEW_MODEL || "provider-model-id",
}
```

```js
// src/lib/seedance-pricing.js
const PRICE_PER_MILLION_TOKENS_USD = {
  "my-new-model": {
    default: {
      "480p": 6,
      "720p": 7,
    },
    withVideoInput: {
      "480p": 4,
      "720p": 5,
    },
  },
};
```

## Important Notes

- The app model key must match across `src/lib/config.js`, `src/app/page.js`, and `src/lib/seedance-pricing.js`.
- Missing prices throw `Unsupported Seedance pricing configuration`.
- `seedance-2.0-fast` and `seedance-2.0-mini` currently block `1080p` and `4k` in both the UI and server validation.
- Basic credit tier users cannot generate high-resolution outputs (`1080p` or `4k`); standard and premium users can when the selected model supports them.
