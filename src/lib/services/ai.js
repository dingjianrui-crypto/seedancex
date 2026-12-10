import config from "@/lib/config";
import { UserService } from "./user";
import { prisma } from "@/lib/prisma";
import { AssetService } from "./assets";
import {
  DEFAULT_CREDIT_TIER_ID,
  getCreditTier,
} from "@/lib/server/billing-tiers";
import {
  getEstimatedSeedanceCreditCost,
  getSeedancePriceQuote,
  isSeedanceResolutionTierRestricted,
  isSeedanceResolutionSupported,
} from "@/lib/seedance-pricing";
import { getSeedancePricingConfiguration } from "@/lib/server/credit-pricing";
import {
  getSeedanceAspectRatioOptions,
  getSeedanceModelCapabilities,
  getSeedanceRequestAspectRatio,
} from "@/lib/seedance-models";

function summarizeSeedanceContent(content) {
  const counts = {};
  return content.map(({ type, role, [type]: media }, index) => {
    const kind = type.replace(/_url$/, "");
    const summary = { index, type };
    if (role) summary.role = role;
    if (media?.url) {
      counts[kind] = (counts[kind] || 0) + 1;
      summary.reference = `@${kind}${counts[kind]}`;
      summary.source = media.url.startsWith("asset://") ? "managed_asset" : "url";
    }
    return summary;
  });
}

function providerLogField(value) {
  return typeof value === "string" && /^[\w.:[\]-]{1,160}$/.test(value) ? value : undefined;
}

function getProviderErrorFields(text) {
  try {
    const { error } = JSON.parse(text);
    return {
      providerErrorCode: providerLogField(error?.code),
      providerErrorParam: providerLogField(error?.param),
    };
  } catch {
    return {};
  }
}

/**
 * Service to manage AI generations and interactions.
 */
export const AIService = {
  generationModes: new Set([
    "text-to-video",
    "image-to-video",
    "reference-to-video",
    "edit-video",
  ]),

  buildContent({
    prompt,
    mode,
    images_list = [],
    video_files = [],
    audio_files = [],
  }) {
    const content = [];

    if (prompt) {
      content.push({
        type: "text",
        text: prompt,
      });
    }

    images_list.forEach((url, index) => {
      content.push({
        type: "image_url",
        image_url: { url },
        role:
          mode === "image-to-video"
            ? index === 0
              ? "first_frame"
              : "last_frame"
            : "reference_image",
      });
    });

    video_files.forEach((url) => {
      content.push({
        type: "video_url",
        video_url: { url },
        role: "reference_video",
      });
    });

    audio_files.forEach((url) => {
      content.push({
        type: "audio_url",
        audio_url: { url },
        role: "reference_audio",
      });
    });

    return content;
  },

  async generate(
    userId,
    {
      mode,
      prompt,
      aspect_ratio = "16:9",
      resolution = "720p",
      duration = 5,
      model,
      seed = -1,
      camera_fixed = false,
      generate_audio = true,
      images_list = [],
      video_files = [],
      audio_files = [],
    },
  ) {
    const durationSeconds = parseInt(duration);
    const seedValue =
      typeof seed === "string" && seed.trim() === "" ? NaN : Number(seed);
    const modelKey = model || "seedance-2.5";
    const generationMode = mode || "reference-to-video";
    const requestedImages = Array.isArray(images_list) ? images_list : [];
    const requestedVideos = Array.isArray(video_files) ? video_files : [];
    const requestedAudio = Array.isArray(audio_files) ? audio_files : [];
    const capabilities = getSeedanceModelCapabilities(modelKey);
    const normalizedPrompt = String(prompt || "").trim();
    const isVideoEditMode = generationMode === "edit-video";
    const acceptsOmniReferences = isVideoEditMode || generationMode === "reference-to-video";
    const requestAspectRatio = getSeedanceRequestAspectRatio(
      modelKey,
      generationMode,
      aspect_ratio,
    );
    const requestDurationSeconds = isVideoEditMode ? -1 : durationSeconds;
    // Adaptive output dimensions are unknown until generation completes.
    // Use the same estimate as video editing; actual usage is reconciled later.
    const billingAspectRatio =
      requestAspectRatio === "adaptive" ? "16:9" : requestAspectRatio;
    const billingDurationSeconds = isVideoEditMode
      ? capabilities?.duration.max
      : durationSeconds;

    if (!this.generationModes.has(generationMode)) {
      throw new Error("Unsupported generation mode");
    }
    if (!capabilities || !config.ai.seedance.models[modelKey]) {
      throw new Error("Unsupported Seedance model");
    }
    if (isVideoEditMode && !capabilities.supportsVideoEdit) {
      throw new Error(`${modelKey} does not support video editing`);
    }
    if (
      !getSeedanceAspectRatioOptions(modelKey, generationMode).includes(
        requestAspectRatio,
      )
    ) {
      throw new Error(`${aspect_ratio} is not supported by ${modelKey}`);
    }
    if (!capabilities.resolutions.includes(resolution)) {
      throw new Error(`${resolution} is not supported by ${modelKey}`);
    }
    if (!Number.isInteger(seedValue)) {
      throw new Error("Seed must be an integer");
    }
    if (typeof camera_fixed !== "boolean") {
      throw new Error("Camera fixed must be a boolean");
    }
    if (typeof generate_audio !== "boolean") {
      throw new Error("Generate audio must be a boolean");
    }
    if (
      generationMode === "image-to-video" &&
      (requestedImages.length < 1 || requestedImages.length > 2)
    ) {
      throw new Error("Image to Video requires one or two images");
    }
    if (generationMode === "text-to-video" && !normalizedPrompt) {
      throw new Error("Prompt is required for Text to Video");
    }
    if (isVideoEditMode) {
      if (!normalizedPrompt) {
        throw new Error("Prompt is required for Edit Video");
      }
      if (requestedVideos.length === 0) {
        throw new Error("Edit Video requires at least one video");
      }
    }
    if (acceptsOmniReferences) {
      const { referenceLimits } = capabilities;
      if (
        requestedImages.length > referenceLimits.image ||
        requestedVideos.length > referenceLimits.video ||
        requestedAudio.length > referenceLimits.audio
      ) {
        throw new Error(
          `${modelKey} supports up to ${referenceLimits.image} images, ${referenceLimits.video} videos, and ${referenceLimits.audio} audio files`,
        );
      }
      if (
        requestedImages.length +
          requestedVideos.length +
          requestedAudio.length ===
        0
      ) {
        throw new Error("Reference to Video requires at least one reference");
      }
      if (
        !capabilities.supportsAudioOnly &&
        requestedAudio.length > 0 &&
        requestedImages.length === 0 &&
        requestedVideos.length === 0
      ) {
        throw new Error(`${modelKey} does not support audio-only references`);
      }
    }
    if (
      !isVideoEditMode &&
      (!Number.isInteger(durationSeconds) ||
        durationSeconds < capabilities.duration.min ||
        durationSeconds > capabilities.duration.max)
    ) {
      throw new Error(
        `Duration must be between ${capabilities.duration.min} and ${capabilities.duration.max} seconds for ${modelKey}`,
      );
    }
    const pricingConfig = await getSeedancePricingConfiguration();
    if (
      !isSeedanceResolutionSupported({
        model: modelKey,
        resolution,
        pricingConfig,
      })
    ) {
      throw new Error(`${resolution} is not supported by ${modelKey}`);
    }
    const userCreditTier = await UserService.getCreditTier(userId);
    const creditTier =
      getCreditTier(userCreditTier) || getCreditTier(DEFAULT_CREDIT_TIER_ID);
    if (
      isSeedanceResolutionTierRestricted({ model: modelKey, resolution }) &&
      !creditTier.supports1080p
    ) {
      throw new Error(
        `${resolution} requires a standard or premium credit tier`,
      );
    }

    const apiKey = config.ai.seedance.apiKey;
    if (!apiKey) throw new Error("SEEDANCE_V2_API_KEY is not configured");
    const endpoint = config.ai.seedance.endpoint;
    if (!endpoint) throw new Error("SEEDANCE_ENDPOINT is not configured");
    const seedanceModel = config.ai.seedance.models[modelKey];
    const selectedImages = generationMode === "text-to-video" ? [] : requestedImages;
    const selectedVideos = acceptsOmniReferences ? requestedVideos : [];
    const selectedAudio = acceptsOmniReferences ? requestedAudio : [];
    const priceQuote = getSeedancePriceQuote({
      model: modelKey,
      resolution,
      hasVideoInput: selectedVideos.length > 0,
      pricingConfig,
    });
    const estimatedCredit = getEstimatedSeedanceCreditCost({
      duration: billingDurationSeconds,
      resolution,
      aspectRatio: billingAspectRatio,
      model: modelKey,
      hasVideoInput: selectedVideos.length > 0,
      pricingConfig,
    });
    const [images, videos, audio] = await Promise.all([
      AssetService.resolveGenerationReferences({
        userId,
        references: selectedImages,
        expectedType: "Image",
      }),
      AssetService.resolveGenerationReferences({
        userId,
        references: selectedVideos,
        expectedType: "Video",
      }),
      AssetService.resolveGenerationReferences({
        userId,
        references: selectedAudio,
        expectedType: "Audio",
      }),
    ]);

    const webhookUrl = `${config.auth.webhook_url}/api/webhook/seedance`;
    const submitUrl = new URL(endpoint);

    await UserService.deductCredits(userId, estimatedCredit);
    const priority = creditTier.priority;
    const usesOmniTaskType = capabilities.supportsOmniTaskType;
    // The 2.5 series takes camera direction in the prompt, not camera_fixed.
    const generationPrompt = usesOmniTaskType && camera_fixed
      ? [normalizedPrompt, "Keep the camera fixed."].filter(Boolean).join("\n")
      : normalizedPrompt;

    const payload = {
      model: seedanceModel,
      content: this.buildContent({
        prompt: generationPrompt,
        mode: generationMode,
        images_list: images.map((reference) => reference.generationUrl),
        video_files: videos.map((reference) => reference.generationUrl),
        audio_files: audio.map((reference) => reference.generationUrl),
      }),
      resolution,
      generate_audio,
      ratio: requestAspectRatio,
      duration: requestDurationSeconds,
      seed: seedValue,
      watermark: false,
      ...(!usesOmniTaskType ? { camera_fixed } : {}),
      ...(usesOmniTaskType && (isVideoEditMode || generationMode === "reference-to-video")
        ? { omni_reference_task_type: isVideoEditMode ? "edit" : "reference" }
        : {}),
      priority,
      callback_url: webhookUrl,
    };

    const requestBody = JSON.stringify(payload);
    const logRequests = process.env.SEEDANCE_LOG_REQUESTS === "true";
    const correlationId = logRequests ? crypto.randomUUID() : null;
    const startedAt = Date.now();
    function logOutcome(outcome, fields = {}) {
      if (!logRequests) return;
      console.info("[SEEDANCE_HTTP_RESPONSE]", JSON.stringify({
        correlationId, outcome, elapsedMs: Date.now() - startedAt, ...fields,
      }));
    }

    if (logRequests) {
      const { content, callback_url, ...parameters } = payload;
      console.info("[SEEDANCE_HTTP_REQUEST]", JSON.stringify({
        correlationId,
        method: "POST",
        endpoint: `${submitUrl.origin}${submitUrl.pathname}`,
        mode: generationMode,
        modelKey,
        ...parameters,
        omni_reference_task_type: payload.omni_reference_task_type ?? null,
        hasCallback: Boolean(callback_url),
        content: summarizeSeedanceContent(content),
        ...(process.env.SEEDANCE_LOG_REQUEST_CONTENT === "true" ? { requestBody } : {}),
      }));
    }

    let request_id;
    let httpStatus;
    let outcome = "network_error";
    let errorFields;
    try {
      const submitRes = await fetch(submitUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: requestBody,
      });

      httpStatus = submitRes.status;
      if (!submitRes.ok) {
        outcome = "rejected";
        const errorText = await submitRes.text();
        if (logRequests) errorFields = getProviderErrorFields(errorText);
        throw new Error(`API Submission Failed: ${submitRes.status} ${errorText}`);
      }

      outcome = "invalid_response";
      const submitData = await submitRes.json();
      request_id = submitData.id || submitData.request_id;
      if (!request_id) throw new Error("No task id received from API");
      outcome = "accepted";
      logOutcome(outcome, { httpStatus, providerTaskId: providerLogField(request_id) });
    } catch (error) {
      if (logRequests) {
        logOutcome(outcome, { httpStatus, ...errorFields });
      } else {
        console.error("[SEEDANCE_SUBMISSION_ERROR]", JSON.stringify({ outcome, httpStatus }));
      }
      await UserService.addCredits(userId, estimatedCredit);
      const submissionError = new Error(error.message);
      submissionError.seedanceSubmission = true;
      throw submissionError;
    }

    const creationModel = prisma.creation || prisma.Creation;
    try {
      if (creationModel) {
        await creationModel.create({
          data: {
            userId,
            prompt: normalizedPrompt,
            aspectRatio: requestAspectRatio,
            resolution,
            duration: requestDurationSeconds,
            quality: modelKey,
            videoFiles: videos.map((reference) => reference.previewUrl),
            audioFiles: audio.map((reference) => reference.previewUrl),
            inputImages: images.map((reference) => reference.previewUrl),
            requestId: request_id,
            status: "processing",
            estimatedCredit,
            creditTierSnapshot: creditTier.id,
            prioritySnapshot: priority,
            pricingModeSnapshot: priceQuote.pricingMode,
            unitPriceSnapshot: priceQuote.unitPrice,
            unitPriceUsdSnapshot: priceQuote.effectiveUnitPriceUsd,
            profitPercentSnapshot: priceQuote.profitPercent,
            discountPercentSnapshot: priceQuote.discountPercent,
          },
        });
      }
    } catch (error) {
      await UserService.addCredits(userId, estimatedCredit);
      throw error;
    }

    return { request_id, aspect_ratio: requestAspectRatio };
  },

  async edit(userId, params) {
    return this.generate(userId, params);
  },

  /**
   * Check status of a request and save to DB on completion
   */
  async checkStatus(requestId, userId, metadata) {
    const creationModel = prisma.creation || prisma.Creation;
    if (!creationModel) return { status: "processing" };

    const creation = await creationModel.findUnique({
      where: { requestId },
    });

    if (!creation) {
      return { status: "processing" };
    }

    if (creation.status === "completed") {
      return { status: "completed", videoUrl: creation.videoUrl };
    }

    if (creation.status === "failed") {
      return {
        status: "failed",
        error: creation.error || "Generation failed.",
      };
    }

    return { status: "processing" };
  },
};
