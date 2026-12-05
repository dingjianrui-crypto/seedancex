import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const modelsSource = await readFile(new URL("../src/lib/seedance-models.js", import.meta.url), "utf8");
const pricingSource = await readFile(new URL("../src/lib/seedance-pricing.js", import.meta.url), "utf8");
const serviceSource = await readFile(new URL("../src/lib/services/ai.js", import.meta.url), "utf8");
const modelKeys = ["seedance-2.5", "seedance-2.0", "seedance-2.0-fast", "seedance-2.0-mini"];

// Run the real service and pricing code with only external dependencies mocked.
// Capture the serialized provider request without submitting a paid task.
async function setup() {
  const requests = [];
  const creations = [];
  const deductions = [];
  const context = createContext({
    URL,
    structuredClone,
    fetch: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ id: "task-test" }) };
    },
  });
  const models = new SourceTextModule(modelsSource, { context });
  const pricing = new SourceTextModule(pricingSource, { context });
  const service = new SourceTextModule(serviceSource, { context });
  const mock = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const dependencies = {
    "@/lib/seedance-models": models,
    "@/lib/seedance-pricing": pricing,
    "@/lib/config": mock({ default: {
      ai: { seedance: {
        apiKey: "test-key",
        endpoint: "https://example.com/tasks",
        models: Object.fromEntries(modelKeys.map((model) => [model, model])),
      } },
      auth: { webhook_url: "https://example.com" },
    } }),
    "./user": mock({ UserService: {
      getCreditTier: async () => "premium",
      deductCredits: async (_user, amount) => deductions.push(amount),
      addCredits: async () => {},
    } }),
    "@/lib/prisma": mock({ prisma: { creation: {
      create: async ({ data }) => creations.push(data),
    } } }),
    "./assets": mock({ AssetService: {
      resolveGenerationReferences: async ({ references }) => references.map((url) => ({
        generationUrl: url, previewUrl: url,
      })),
    } }),
    "@/lib/server/billing-tiers": mock({
      DEFAULT_CREDIT_TIER_ID: "premium",
      getCreditTier: () => ({ id: "premium", supports1080p: true, priority: 0 }),
    }),
    "@/lib/server/credit-pricing": mock({
      getSeedancePricingConfiguration: async () => pricing.namespace.DEFAULT_SEEDANCE_PRICING_CONFIG,
    }),
  };
  await service.link((specifier) => {
    assert.ok(dependencies[specifier], `Unexpected dependency: ${specifier}`);
    return dependencies[specifier];
  });
  await service.evaluate();
  return { service: service.namespace.AIService, models: models.namespace, requests, creations, deductions };
}

for (const model of modelKeys) {
  for (const imageCount of [1, 2]) {
    for (const ratio of ["9:16", "adaptive"]) {
      test(`${model}: ${imageCount} frame(s), requested ${ratio}`, async () => {
        const { service, requests, creations, deductions } = await setup();
        const result = await service.generate("user-test", {
          model, mode: "image-to-video", aspect_ratio: ratio,
          images_list: Array.from({ length: imageCount }, (_, i) => `https://example.com/${i}.png`),
        });
        const expected = model === "seedance-2.5" ? "adaptive" : ratio;
        assert.equal(requests[0].ratio, expected);
        assert.deepEqual(requests[0].content.map((item) => item.role),
          imageCount === 1 ? ["first_frame"] : ["first_frame", "last_frame"]);
        assert.equal(creations[0].aspectRatio, expected);
        assert.equal(result.aspect_ratio, expected);
        assert.ok(Number.isFinite(deductions[0]) && deductions[0] > 0);
      });
    }
  }
  for (const mode of ["text-to-video", "reference-to-video", "edit-video"]) {
    for (const ratio of ["4:3", "adaptive"]) {
      test(`${model}: ${mode}, requested ${ratio}`, async () => {
        const { service, requests, models } = await setup();
        await service.generate("user-test", {
          model, mode, prompt: "Animate the scene", aspect_ratio: ratio,
          images_list: mode === "reference-to-video" ? ["https://example.com/image.png"] : [],
          video_files: mode === "edit-video" ? ["https://example.com/video.mp4"] : [],
        });
        assert.equal(requests[0].ratio, mode === "edit-video" ? "adaptive" : ratio);
        assert.ok(models.getSeedanceAspectRatioOptions(model, mode).includes(requests[0].ratio));
        if (mode === "reference-to-video") assert.equal(requests[0].content[1].role, "reference_image");
      });
    }
  }
  test(`${model}: rejects unsupported fixed ratios before submission`, async () => {
    const { service, requests } = await setup();
    for (const ratio of ["3:2", "2:3", "invalid"]) {
      await assert.rejects(service.generate("user-test", {
        model, mode: "text-to-video", prompt: "Animate", aspect_ratio: ratio,
      }), /is not supported by/);
    }
    assert.equal(requests.length, 0);
  });
}

test("model options expose the mandatory 2.5 frame constraint", async () => {
  const { models } = await setup();
  assert.deepEqual(Array.from(models.getSeedanceAspectRatioOptions("seedance-2.5", "image-to-video")), ["adaptive"]);
  for (const model of modelKeys.slice(1)) {
    assert.ok(models.getSeedanceAspectRatioOptions(model, "image-to-video").includes("9:16"));
    assert.ok(models.getSeedanceAspectRatioOptions(model, "image-to-video").includes("adaptive"));
  }
});
