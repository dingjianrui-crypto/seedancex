import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const modelsSource = await readFile(new URL("../src/lib/seedance-models.js", import.meta.url), "utf8");
const pricingSource = await readFile(new URL("../src/lib/seedance-pricing.js", import.meta.url), "utf8");
const serviceSource = await readFile(new URL("../src/lib/services/ai.js", import.meta.url), "utf8");
const configSource = await readFile(new URL("../src/lib/config.js", import.meta.url), "utf8");
const modelKeys = ["seedance-2.5", "seedance-2.5-flash", "seedance-2.0", "seedance-2.0-fast", "seedance-2.0-mini"];

// Run the real service and pricing code with only external dependencies mocked.
// Capture the serialized provider request without submitting a paid task.
async function setup({ tier = "premium", env = {} } = {}) {
  const requests = [];
  const creations = [];
  const deductions = [];
  const context = createContext({
    URL,
    structuredClone,
    window: {},
    process: { env: { ARK_API_KEY: "test-key", SEEDANCE_ENDPOINT: "https://example.com/tasks", ...env } },
    fetch: async (_url, options) => {
      requests.push(JSON.parse(options.body));
      return { ok: true, json: async () => ({ id: "task-test" }) };
    },
  });
  const models = new SourceTextModule(modelsSource, { context });
  const pricing = new SourceTextModule(pricingSource, { context });
  const service = new SourceTextModule(serviceSource, { context });
  const config = new SourceTextModule(configSource, { context });
  const mock = (exports) => new SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
  const dependencies = {
    "@/lib/seedance-models": models,
    "@/lib/seedance-pricing": pricing,
    "@/lib/config": config,
    "./user": mock({ UserService: {
      getCreditTier: async () => tier,
      deductCredits: async (_user, amount) => deductions.push(amount),
      addCredits: async () => {},
    } }),
    "@/lib/prisma": mock({ prisma: { creation: {
      create: async ({ data }) => creations.push(data),
    } } }),
    "./assets": mock({ AssetService: {
      resolveGenerationReferences: async ({ references }) => references.map((reference) =>
        typeof reference === "string"
          ? { generationUrl: reference, previewUrl: reference }
          : { generationUrl: `asset://${reference.assetId}`, previewUrl: `https://example.com/${reference.assetId}` },
      ),
    } }),
    "@/lib/server/billing-tiers": mock({
      DEFAULT_CREDIT_TIER_ID: "premium",
      getCreditTier: (id) => ({ id, supports1080p: id !== "basic", priority: 0 }),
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
  return { service: service.namespace.AIService, models: models.namespace, pricing: pricing.namespace, requests, creations, deductions };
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
        const expected = model.startsWith("seedance-2.5") ? "adaptive" : ratio;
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
        if (model.startsWith("seedance-2.5")) {
          assert.equal(requests[0].omni_reference_task_type, { "reference-to-video": "reference", "edit-video": "edit" }[mode]);
          assert.ok(!Object.hasOwn(requests[0], "camera_fixed"));
        }
        if (mode === "edit-video") assert.equal(requests[0].duration, -1);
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
  for (const model of modelKeys.slice(0, 2)) {
    assert.deepEqual(Array.from(models.getSeedanceAspectRatioOptions(model, "image-to-video")), ["adaptive"]);
  }
  for (const model of modelKeys.slice(2)) {
    assert.ok(models.getSeedanceAspectRatioOptions(model, "image-to-video").includes("9:16"));
    assert.ok(models.getSeedanceAspectRatioOptions(model, "image-to-video").includes("adaptive"));
  }
});

const generation = { mode: "text-to-video", prompt: "Animate the scene" };

test("Seedance 2.5 shows and submits 4K on every tier", async () => {
  for (const tier of ["basic", "standard", "premium"]) {
    const { service, requests, creations, pricing } = await setup({ tier });
    const option = { model: "seedance-2.5", resolution: "4k" };
    assert.equal(pricing.isSeedanceResolutionSupported(option), true);
    assert.equal(pricing.isSeedanceResolutionTierRestricted(option), false);
    await service.generate("user-test", { ...generation, model: "seedance-2.5", resolution: "4k" });
    assert.equal(requests[0].resolution, "4k");
    assert.equal(requests[0].model, "doubao-seedance-2-5-260628");
    assert.equal(creations[0].resolution, "4k");
    assert.equal(creations[0].unitPriceSnapshot, 31.819);
  }
});

test("Seedance 2.0 still requires Standard or Premium for 4K", async () => {
  const { service, requests, deductions } = await setup({ tier: "basic" });
  await assert.rejects(service.generate("user-test", { ...generation, model: "seedance-2.0", resolution: "4k" }), /requires a standard or premium/);
  assert.equal(requests.length, 0);
  assert.equal(deductions.length, 0);
  await service.generate("user-test", { ...generation, model: "seedance-2.5", resolution: "1080p" });
  assert.equal(requests[0].resolution, "1080p");
});

test("Flash accepts only 480p and 720p and uses the configurable provider ID", async () => {
  const model = "seedance-2.5-flash";
  const { service, requests, deductions } = await setup({ tier: "basic" });
  for (const resolution of ["1080p", "4k"]) {
    await assert.rejects(service.generate("user-test", { ...generation, model, resolution }), /is not supported/);
  }
  assert.equal(requests.length, 0);
  assert.equal(deductions.length, 0);
  for (const resolution of ["480p", "720p"]) {
    await service.generate("user-test", { ...generation, model, resolution });
    assert.equal(requests.at(-1).resolution, resolution);
    assert.equal(requests.at(-1).model, "dreamina-seedance-2-5-flash-261115");
  }
  const custom = await setup({ env: { SEEDANCE_2_5_FLASH_MODEL: "ep-test-flash" } });
  await custom.service.generate("user-test", { ...generation, model, camera_fixed: true });
  assert.equal(custom.requests[0].model, "ep-test-flash");
  assert.match(custom.requests[0].content[0].text, /Keep the camera fixed\./);
});

test("Flash applies its own reference limits and accepts audio-only reference input", async () => {
  const { service, requests } = await setup();
  const input = { model: "seedance-2.5-flash", mode: "reference-to-video", duration: 30 };
  for (const [field, max] of [["images_list", 10], ["video_files", 5], ["audio_files", 5]]) {
    await assert.rejects(service.generate("user-test", { ...input, [field]: Array(max + 1).fill("https://example.com/input") }), /up to 10 images, 5 videos, and 5 audio/);
  }
  await service.generate("user-test", { ...input, audio_files: ["https://example.com/audio.mp3"] });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].content[0].role, "reference_audio");
  assert.equal(requests[0].duration, 30);
});

for (const [model, limits] of [["seedance-2.5", [30, 10, 10]], ["seedance-2.5-flash", [10, 5, 5]]]) {
  test(`${model}: Edit sends mixed uploads and managed assets with their reference roles`, async () => {
    const { service, requests, creations } = await setup();
    const input = {
      model, mode: "edit-video", prompt: "Use @image1 to edit @video2 with @audio1",
      images_list: [{ assetId: "image-1" }],
      video_files: ["https://example.com/video.mp4", { assetId: "video-2" }],
      audio_files: ["https://example.com/audio.wav"],
    };
    await service.generate("user-test", input);
    const [payload] = requests;
    assert.equal(payload.omni_reference_task_type, "edit");
    assert.equal(payload.ratio, "adaptive");
    assert.equal(payload.duration, -1);
    assert.deepEqual(payload.content, [
      { type: "text", text: input.prompt },
      { type: "image_url", image_url: { url: "asset://image-1" }, role: "reference_image" },
      { type: "video_url", video_url: { url: "https://example.com/video.mp4" }, role: "reference_video" },
      { type: "video_url", video_url: { url: "asset://video-2" }, role: "reference_video" },
      { type: "audio_url", audio_url: { url: "https://example.com/audio.wav" }, role: "reference_audio" },
    ]);
    assert.equal(creations[0].inputImages.length, 1);
    assert.equal(creations[0].videoFiles.length, 2);
    assert.equal(creations[0].audioFiles.length, 1);
  });

  test(`${model}: Edit requires a video and enforces model-specific media counts`, async () => {
    const { service, requests, deductions } = await setup();
    const input = { model, mode: "edit-video", prompt: "Edit the scene" };
    await assert.rejects(service.generate("user-test", { ...input, images_list: ["image"] }), /requires at least one video/);
    for (const [index, field] of ["images_list", "video_files", "audio_files"].entries()) {
      await assert.rejects(service.generate("user-test", {
        ...input, video_files: ["video"], [field]: Array(limits[index] + 1).fill("media"),
      }), /supports up to/);
    }
    assert.equal(requests.length, 0);
    assert.equal(deductions.length, 0);
  });
}

for (const model of modelKeys.slice(2)) {
  test(`${model}: Edit continues to allow only one source video`, async () => {
    const { service, requests } = await setup();
    const input = { model, mode: "edit-video", prompt: "Edit the scene", video_files: ["video"] };
    for (const additional of [{ video_files: ["video", "video2"] }, { images_list: ["image"] }, { audio_files: ["audio"] }]) {
      await assert.rejects(service.generate("user-test", { ...input, ...additional }), /only accepts one video input/);
    }
    assert.equal(requests.length, 0);
    await service.generate("user-test", input);
    assert.ok(!Object.hasOwn(requests[0], "omni_reference_task_type"));
  });
}

test("Edit duration validation checks per-clip and combined limits for known media", async () => {
  const { models } = await setup();
  const validate = models.getSeedanceEditMediaDurationError;
  assert.equal(validate("video", [4, 26]), null);
  assert.equal(validate("audio", [2, 28]), null);
  assert.equal(validate("video", [null, 10]), null);
  assert.match(validate("video", [3.9]), /4–30 seconds/);
  assert.match(validate("video", [16, 15]), /total 30 seconds/);
  assert.match(validate("audio", [1.9]), /2–30 seconds/);
  assert.match(validate("audio", [16, 15]), /total 30 seconds/);
});

test("new resolution prices match the migration and use documented token dimensions", async () => {
  const { pricing } = await setup();
  const sql = await readFile(new URL("../prisma/migrations/20261205120000_add_seedance_2_5_4k_and_flash/migration.sql", import.meta.url), "utf8");
  for (const [model, resolutions] of [["seedance-2.5", ["4k"]], ["seedance-2.5-flash", ["480p", "720p"]]]) {
    for (const resolution of resolutions) {
      for (const pricingMode of ["RMB", "USD"]) {
        const pricingConfig = pricing.createDefaultSeedancePricingConfig();
        pricingConfig.pricingMode = pricingMode;
        assert.equal(pricing.isSeedanceResolutionSupported({ model, resolution, pricingConfig }), true);
        for (const hasVideoInput of [false, true]) {
          const { unitPrice } = pricing.getSeedancePriceQuote({ model, resolution, hasVideoInput, pricingConfig });
          const inputType = hasVideoInput ? "withVideoInput" : "default";
          assert.ok(sql.includes(`('${model}', '${pricingMode}', '${resolution}', '${inputType}', ${unitPrice},`));
        }
      }
    }
  }
  assert.equal(pricing.getEstimatedVideoTokens({ model: "seedance-2.5-flash", duration: 5, resolution: "480p", aspectRatio: "16:9" }), Math.ceil(854 * 480 * 5 * 24 / 1024));
  assert.equal(pricing.getEstimatedVideoTokens({ model: "seedance-2.5", duration: 5, resolution: "4k", aspectRatio: "21:9" }), Math.ceil(4398 * 1886 * 5 * 24 / 1024));
});
