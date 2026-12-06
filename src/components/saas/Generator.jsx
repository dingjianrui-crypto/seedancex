"use client";

import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { upload } from "@vercel/blob/client";
import {
  FaBolt,
  FaMagic,
  FaChevronDown,
  FaTrash,
  FaSyncAlt,
  FaVideo,
  FaMusic,
  FaFolderOpen,
} from "react-icons/fa";
import { IoImageOutline } from "react-icons/io5";
import { FiDownload } from "react-icons/fi";
import { motion, AnimatePresence } from "framer-motion";
import { downloadMedia } from "@/lib/utils";
import { ManagedAssetPicker } from "@/components/saas/ManagedAssetPicker";
import { FeaturedCreations } from "@/components/creations/FeaturedCreations";
import {
  DEFAULT_SEEDANCE_PRICING_CONFIG,
  SEEDANCE_MODEL_OPTIONS,
  SEEDANCE_RESOLUTION_OPTIONS,
  getEstimatedSeedanceCreditCost,
  isSeedanceResolutionTierRestricted,
  isSeedanceResolutionSupported,
} from "@/lib/seedance-pricing";
import {
  getSeedanceDurationOptions,
  getSeedanceAspectRatioOptions,
  getSeedanceEditMediaDurationError,
  getSeedanceEditReferenceLimits,
  getSeedanceModelCapabilities,
  getSeedanceRequestAspectRatio,
  requiresSeedanceAdaptiveRatio,
} from "@/lib/seedance-models";
import { hasPremiumAssetsAccess } from "@/lib/premium-assets";
import {
  buildUserAssetPath,
  getReferenceUploadType,
  REFERENCE_UPLOAD_MAX_BYTES,
} from "@/lib/assets/upload-rules";

const ASPECT_RATIOS = [
  { label: "1:1", value: "1:1" },
  { label: "4:3", value: "4:3" },
  { label: "3:4", value: "3:4" },
  { label: "16:9", value: "16:9" },
  { label: "9:16", value: "9:16" },
  { label: "21:9", value: "21:9" },
  { label: "Adaptive", value: "adaptive" },
];

const RESOLUTIONS = SEEDANCE_RESOLUTION_OPTIONS.map((resolution) => ({
  value: resolution,
  label: resolution === "4k" ? "4K" : resolution,
}));

const MODELS = SEEDANCE_MODEL_OPTIONS.map((model) => ({
  value: model,
  label: getSeedanceModelCapabilities(model).label,
}));
const IMAGE_TO_VIDEO_MAX_IMAGES = 2;
const REFERENCE_MEDIA_ACCEPT = ".png,.jpg,.jpeg,.mp4,.mov,.mp3,.wav";

function formatUploadSize(bytes) {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

function readMediaDuration(type, source) {
  return new Promise((resolve) => {
    const media = document.createElement(type);
    const objectUrl = typeof source === "string" ? null : URL.createObjectURL(source);
    const finish = (duration) => {
      clearTimeout(timeout);
      media.onloadedmetadata = null;
      media.onerror = null;
      media.removeAttribute("src");
      media.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(Number.isFinite(duration) ? duration : null);
    };
    const timeout = setTimeout(() => finish(null), 5000);

    media.preload = "metadata";
    media.onloadedmetadata = () => finish(media.duration);
    media.onerror = () => finish(null);
    media.src = objectUrl || source;
  });
}

function canSelectResolutionForTier(model, resolution, creditTier) {
  return (
    !isSeedanceResolutionTierRestricted({ model, resolution }) ||
    creditTier !== "basic"
  );
}

function getAvailableResolutionOptions(model, creditTier, pricingConfig) {
  return RESOLUTIONS.filter(
    (option) =>
      isSeedanceResolutionSupported({
        model,
        resolution: option.value,
        pricingConfig,
      }) && canSelectResolutionForTier(model, option.value, creditTier),
  );
}

function CustomSelect({ label, value, options, onChange, icon: Icon, disabled }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target))
        setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectedOption = options.find((o) => o.value === value) || options[0];

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <label className="text-[10px] font-medium text-muted uppercase tracking-wider">
        {label}
      </label>
      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          disabled={disabled}
          className="w-full flex items-center justify-between px-3 py-2 bg-glass-bg border border-glass-border rounded-md text-xs font-medium text-foreground hover:bg-glass-hover transition-colors outline-none disabled:opacity-50"
        >
          <div className="flex items-center gap-2">
            {Icon && <Icon className="text-primary-500 text-[10px]" />}
            {selectedOption.label}
          </div>
          <FaChevronDown
            className={`text-[10px] text-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className="absolute bottom-10 left-0 right-0 bg-glass-bg border border-glass-border rounded-md shadow-xl z-[100] overflow-hidden backdrop-blur-xl"
            >
              {options.map((option) => (
                <button
                  key={option.value}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 text-xs transition-colors ${
                    value === option.value
                      ? "bg-primary-500 text-white"
                      : "text-muted hover:bg-glass-hover hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function Generator({ initialModel, watchLinks, hero, technology, children }) {
  const { data: session } = useSession();

  // Mode State
  const [mode, setMode] = useState("text-to-video");

  // Form State
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [resolution, setResolution] = useState(RESOLUTIONS[1].value); // 720p default
  const [duration, setDuration] = useState(5);
  const [model, setModel] = useState(initialModel);
  const [seed, setSeed] = useState("-1");
  const [cameraFixed, setCameraFixed] = useState(false);
  const [generateAudio, setGenerateAudio] = useState(true);
  const [pricingConfig, setPricingConfig] = useState(
    DEFAULT_SEEDANCE_PRICING_CONFIG,
  );
  const modelCapabilities = getSeedanceModelCapabilities(model);
  const isEditVideoMode = mode === "edit-video";
  const isMixedMediaEdit = isEditVideoMode && modelCapabilities.supportsOmniTaskType;
  const usesReferencePrompt = mode === "reference-to-video" || isMixedMediaEdit;
  const referenceLimits = isEditVideoMode
    ? getSeedanceEditReferenceLimits(model)
    : modelCapabilities.referenceLimits;
  const durationOptions = getSeedanceDurationOptions(model).map((value) => ({
    value,
    label: `${value} Seconds`,
  }));
  const aspectRatioOptions = ASPECT_RATIOS.filter((option) =>
    getSeedanceAspectRatioOptions(model, mode).includes(option.value),
  );
  const requiresAdaptiveRatio = requiresSeedanceAdaptiveRatio(model, mode);
  const requestAspectRatio = getSeedanceRequestAspectRatio(
    model,
    mode,
    aspectRatio,
  );
  const creditTier = session?.user?.creditTier || "basic";
  const hasAssetsAccess = hasPremiumAssetsAccess(creditTier);
  const availableResolutions = getAvailableResolutionOptions(
    model,
    creditTier,
    pricingConfig,
  );
  const selectedResolutionAvailable = availableResolutions.some(
    (option) => option.value === resolution,
  );
  const effectiveResolution = selectedResolutionAvailable
    ? resolution
    : availableResolutions[0]?.value || "720p";
  const [imagesList, setImagesList] = useState([]);
  const [videoFiles, setVideoFiles] = useState([]);
  const [audioFiles, setAudioFiles] = useState([]);
  const [referenceItems, setReferenceItems] = useState([]);
  const [assetPickerType, setAssetPickerType] = useState(null);

  // UI State
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingReference, setIsUploadingReference] = useState(false);
  const fileInputRef = useRef(null);
  const referenceInputRef = useRef(null);
  const promptInputRef = useRef(null);
  const referenceOrderRef = useRef(0);
  const [referencePickerOpen, setReferencePickerOpen] = useState(false);
  const [referenceTriggerIndex, setReferenceTriggerIndex] = useState(null);
  const [advancedSettingsOpen, setAdvancedSettingsOpen] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState("");
  const [latestTask, setLatestTask] = useState(null);
  const [taskResult, setTaskResult] = useState(null);
  const [error, setError] = useState(null);
  const latestResult = taskResult?.requestId === latestTask?.requestId ? taskResult : null;
  const resultUrl = latestResult?.videoUrl;
  const previewError = latestResult?.error;
  const previewPending = latestTask ? !latestResult : Boolean(submissionStatus);
  const statusMessage = latestTask ? "Processing..." : submissionStatus;

  useEffect(() => {
    const controller = new AbortController();

    async function fetchPricingConfig() {
      try {
        const response = await fetch("/api/pricing-config", {
          signal: controller.signal,
        });
        const data = await response.json();

        if (response.ok && data.models && data.pricingMode) {
          setPricingConfig(data);
        }
      } catch (pricingConfigError) {
        if (pricingConfigError.name !== "AbortError") {
          console.error("[PRICING_CONFIG_ERROR]", pricingConfigError);
        }
      }
    }

    fetchPricingConfig();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!latestTask) return;

    const controller = new AbortController();
    const { requestId, metadata } = latestTask;
    let timer;

    async function pollStatus() {
      try {
        const response = await fetch("/api/seedance/check-status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ requestId, metadata }),
          signal: controller.signal,
        });
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) throw new Error(data.error || "Status check failed.");

        if (data.status === "completed") {
          if (!data.videoUrl) throw new Error("No preview video was returned.");
          setTaskResult({ requestId, videoUrl: data.videoUrl });
        } else if (data.status === "failed") {
          setTaskResult({ requestId, error: data.error || "Generation failed." });
        } else {
          timer = setTimeout(pollStatus, 10000);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setTaskResult({ requestId, error: err.message || "Status check failed." });
        }
      }
    }

    pollStatus();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [latestTask]);

  const MODES = [
    {
      id: "text-to-video",
      label: "Text",
      fullLabel: "Text to Video",
      icon: FaBolt,
    },
    {
      id: "image-to-video",
      label: "Image",
      fullLabel: "Image to Video",
      icon: IoImageOutline,
    },
    {
      id: "reference-to-video",
      label: "Reference",
      fullLabel: "Reference to Video",
      icon: FaSyncAlt,
    },
    {
      id: "edit-video",
      label: "Edit",
      fullLabel: "Edit Video",
      icon: FaVideo,
    },
  ];

  const getReferencePreviewUrl = (reference) =>
    typeof reference === "string" ? reference : reference.previewUrl;

  const getReferenceDisplayName = (reference) =>
    typeof reference === "string" ? getDisplayName(reference) : reference.name;

  const getGenerationReference = (reference) =>
    typeof reference === "string" ? reference : { assetId: reference.assetId };

  const isManagedReference = (reference) =>
    typeof reference !== "string" && Boolean(reference.assetId);

  const getReferencesBySource = (references, source) =>
    references
      .map((reference, index) => ({ reference, index }))
      .filter(({ reference }) =>
        source === "managed"
          ? isManagedReference(reference)
          : !isManagedReference(reference),
      );

  const createReferenceItem = (type, reference) => ({
    id: `${type}-${Date.now()}-${referenceOrderRef.current}`,
    order: referenceOrderRef.current++,
    type,
    reference,
  });

  const removeReferenceItem = (type, index) => {
    setReferenceItems((items) => {
      let seen = 0;
      return items.filter((item) => {
        if (item.type !== type) return true;
        if (seen === index) {
          seen += 1;
          return false;
        }
        seen += 1;
        return true;
      });
    });
  };

  const getOrderedReferenceUrls = (type, fallback) => {
    const ordered = referenceItems
      .filter((item) => item.type === type)
      .sort((a, b) => a.order - b.order)
      .map((item) => item.reference);

    return ordered.length === fallback.length ? ordered : fallback;
  };

  const getDisplayName = (url) => {
    const cleanUrl = url.split(/[?#]/)[0];
    return decodeURIComponent(cleanUrl.split("/").pop() || url);
  };

  const referenceOptions = (() => {
    const counts = { image: 0, video: 0, audio: 0 };

    return referenceItems
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((item) => {
        counts[item.type] += 1;
        const label = `${item.type}${counts[item.type]}`;

        return {
          ...item,
          label,
          token: `@${label}`,
        };
      });
  })();

  const addManagedAsset = (asset) => {
    const type = asset.type.toLowerCase();
    const reference = {
      assetId: asset.id,
      previewUrl: asset.previewUrl,
      name: asset.name,
    };
    const imageLimit =
      mode === "image-to-video"
        ? IMAGE_TO_VIDEO_MAX_IMAGES
        : referenceLimits.image;

    if (type === "image" && imagesList.length < imageLimit) {
      setImagesList((items) => [...items, reference]);
    } else if (type === "video" && videoFiles.length < referenceLimits.video) {
      setVideoFiles((items) => [...items, reference]);
    } else if (
      type === "audio" &&
      audioFiles.length < referenceLimits.audio
    ) {
      setAudioFiles((items) => [...items, reference]);
    } else {
      setError(`The ${type} reference limit has been reached.`);
      setAssetPickerType(null);
      return;
    }

    setReferenceItems((items) => [
      ...items,
      createReferenceItem(type, reference),
    ]);
    setAssetPickerType(null);
  };

  const addUploadedReference = (type, url) => {
    const setReferences = { image: setImagesList, video: setVideoFiles, audio: setAudioFiles }[type];
    const item = createReferenceItem(type, url);
    setReferences((items) => [...items, url]);
    setReferenceItems((items) => [...items, item]);
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);

    setReferencePickerOpen(false);
    setReferenceTriggerIndex(null);

    if (nextMode === "image-to-video") {
      setImagesList((items) => items.slice(0, IMAGE_TO_VIDEO_MAX_IMAGES));
      setReferenceItems((items) => {
        let imageCount = 0;

        return items.filter((item) => {
          if (item.type !== "image") return true;
          imageCount += 1;
          return imageCount <= IMAGE_TO_VIDEO_MAX_IMAGES;
        });
      });
    }
  };

  const handlePromptChange = (event) => {
    const nextPrompt = event.target.value;
    const cursorPosition = event.target.selectionStart ?? nextPrompt.length;

    setPrompt(nextPrompt);

    if (
      usesReferencePrompt &&
      nextPrompt[cursorPosition - 1] === "@"
    ) {
      setReferenceTriggerIndex(cursorPosition - 1);
      setReferencePickerOpen(true);
      return;
    }

    if (
      referenceTriggerIndex !== null &&
      nextPrompt[referenceTriggerIndex] !== "@"
    ) {
      setReferencePickerOpen(false);
      setReferenceTriggerIndex(null);
    }
  };

  const insertReferenceToken = (option) => {
    const startIndex =
      referenceTriggerIndex ??
      promptInputRef.current?.selectionStart ??
      prompt.length;
    const before = prompt.slice(0, startIndex);
    const after = prompt.slice(startIndex + 1);
    const spacer = after && !after.startsWith(" ") ? " " : "";
    const nextPrompt = `${before}${option.token}${spacer}${after}`;
    const nextCursorPosition =
      before.length + option.token.length + spacer.length;

    setPrompt(nextPrompt);
    setReferencePickerOpen(false);
    setReferenceTriggerIndex(null);

    requestAnimationFrame(() => {
      promptInputRef.current?.focus();
      promptInputRef.current?.setSelectionRange(
        nextCursorPosition,
        nextCursorPosition,
      );
    });
  };

  const uploadUserMediaFile = async (file) => {
    if (!session?.user?.id) {
      throw new Error("Sign in before uploading files.");
    }

    if (file.size > REFERENCE_UPLOAD_MAX_BYTES) {
      throw new Error(
        `Upload a file under ${formatUploadSize(REFERENCE_UPLOAD_MAX_BYTES)}.`,
      );
    }

    return upload(buildUserAssetPath(session.user.id, file.name), file, {
      access: "public",
      handleUploadUrl: "/api/upload/client",
      multipart: true,
      ...(file.type ? { contentType: file.type } : {}),
    });
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!session) {
      signIn();
      return;
    }
    if (imagesList.length >= IMAGE_TO_VIDEO_MAX_IMAGES) return;

    const type = getReferenceUploadType(file.name);
    if (type !== "image") {
      setError("Upload a PNG or JPG image.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setIsUploading(true);
      setError(null);
      const blob = await uploadUserMediaFile(file);
      if (blob.url) {
        setImagesList([...imagesList, blob.url]);
        setReferenceItems((items) => [
          ...items,
          createReferenceItem("image", blob.url),
        ]);
      }
    } catch (uploadError) {
      console.error("[IMAGE_UPLOAD_ERROR]", uploadError);
      setError(uploadError.message || "Upload failed.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReferenceUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (!session) {
      signIn();
      return;
    }

    const counts = { image: imagesList.length, video: videoFiles.length, audio: audioFiles.length };
    const uploads = [];
    for (const file of files) {
      const type = getReferenceUploadType(file.name);
      if (!type || !referenceLimits[type]) {
        setError(`Unsupported reference file: ${file.name}.`);
        return;
      }
      if (++counts[type] > referenceLimits[type]) {
        setError(`This model allows up to ${referenceLimits[type]} ${type} references in this mode.`);
        return;
      }
      const maxBytes = isMixedMediaEdit && type === "audio"
        ? Math.min(REFERENCE_UPLOAD_MAX_BYTES, 15 * 1024 * 1024)
        : REFERENCE_UPLOAD_MAX_BYTES;
      if (file.size > maxBytes) {
        setError(`${file.name} exceeds the ${formatUploadSize(maxBytes)} upload limit.`);
        return;
      }
      uploads.push({ file, type });
    }

    try {
      setIsUploadingReference(true);
      setError(null);
      if (isEditVideoMode) {
        for (const type of ["video", "audio"]) {
          const durations = await Promise.all(uploads
            .filter((entry) => entry.type === type)
            .map(({ file }) => readMediaDuration(type, file)));
          const durationError = getSeedanceEditMediaDurationError(type, durations);
          if (durationError) throw new Error(durationError);
        }
      }
      for (const { file, type } of uploads) {
        const blob = await uploadUserMediaFile(file);
        if (blob.url) addUploadedReference(type, blob.url);
      }
    } catch (uploadError) {
      console.error("[REFERENCE_UPLOAD_ERROR]", uploadError);
      setError(uploadError.message || "Reference upload failed.");
    } finally {
      setIsUploadingReference(false);
    }
  };

  const handleGenerate = async () => {
    if (submissionStatus) return;
    if (!session) {
      signIn();
      return;
    }
    if (mode === "text-to-video" && !prompt.trim()) return;
    if (mode === "edit-video" && !prompt.trim()) return;
    if (
      mode !== "text-to-video" &&
      imagesList.length === 0 &&
      mode !== "reference-to-video" &&
      mode !== "edit-video"
    ) {
      setError("Please add at least one reference image.");
      return;
    }
    if (isEditVideoMode && videoFiles.length === 0) {
      setError("Edit Video requires at least one video clip.");
      return;
    }
    if (isEditVideoMode && !referencesWithinLimits) {
      setError(editLimitMessage);
      return;
    }
    if (mode === "reference-to-video" && !referencesWithinLimits) {
      setError(
        `${modelCapabilities.label} supports up to ${referenceLimits.image} images, ${referenceLimits.video} videos, and ${referenceLimits.audio} audio files.`,
      );
      return;
    }
    if (
      mode === "reference-to-video" &&
      !referenceCombinationSupported
    ) {
      setError(`${modelCapabilities.label} does not support audio-only input.`);
      return;
    }

    try {
      const orderedImagesList = isLegacyEdit
        ? []
        : getOrderedReferenceUrls("image", imagesList).map(getGenerationReference);
      const orderedVideoFiles = getOrderedReferenceUrls(
        "video",
        videoFiles,
      ).map(getGenerationReference);
      const orderedAudioFiles = isLegacyEdit
        ? []
        : getOrderedReferenceUrls("audio", audioFiles).map(getGenerationReference);

      setError(null);
      if (isMixedMediaEdit) {
        setSubmissionStatus("Checking reference media...");
        const results = await Promise.all([
          ["video", videoFiles],
          ["audio", audioFiles],
        ].map(async ([type, references]) => {
          const durations = await Promise.all(references.map((reference) =>
            readMediaDuration(type, getReferencePreviewUrl(reference)),
          ));
          return getSeedanceEditMediaDurationError(type, durations);
        }));
        const durationError = results.find(Boolean);
        if (durationError) throw new Error(durationError);
      }
      setSubmissionStatus("Submitting generation...");

      const res = await fetch("/api/seedance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          prompt,
          aspect_ratio: requestAspectRatio,
          resolution: effectiveResolution,
          duration: isEditVideoMode ? -1 : duration,
          model,
          seed,
          camera_fixed: cameraFixed,
          generate_audio: generateAudio,
          images_list: orderedImagesList,
          video_files: orderedVideoFiles,
          audio_files: orderedAudioFiles,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.request_id) throw new Error(data.error || "Request failed.");
      setLatestTask({
        requestId: data.request_id,
        metadata: data.metadata,
        aspectRatio: data.aspect_ratio || requestAspectRatio,
        resolution: effectiveResolution,
        modeLabel: activeMode.fullLabel,
        model,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmissionStatus("");
    }
  };

  const handleModelChange = (nextModel) => {
    setModel(nextModel);
    const nextCapabilities = getSeedanceModelCapabilities(nextModel);
    const nextLimits = nextCapabilities.referenceLimits;
    setReferencePickerOpen(false);
    setReferenceTriggerIndex(null);
    const nextAvailableResolutions = getAvailableResolutionOptions(
      nextModel,
      creditTier,
      pricingConfig,
    );

    if (
      !nextAvailableResolutions.some((option) => option.value === resolution)
    ) {
      setResolution(nextAvailableResolutions[0]?.value || "720p");
    }
    if (duration > nextCapabilities.duration.max) {
      setDuration(nextCapabilities.duration.max);
    }
    if (duration < nextCapabilities.duration.min) {
      setDuration(nextCapabilities.duration.min);
    }
    if (!getSeedanceAspectRatioOptions(nextModel).includes(aspectRatio)) {
      setAspectRatio("16:9");
    }
    if (
      mode === "reference-to-video" && (
        imagesList.length > nextLimits.image ||
        videoFiles.length > nextLimits.video ||
        audioFiles.length > nextLimits.audio
      )
    ) {
      setError(
        `${nextCapabilities.label} allows ${nextLimits.image} images, ${nextLimits.video} videos, and ${nextLimits.audio} audio files. Remove the excess references before generating.`,
      );
    } else if (
      mode === "reference-to-video" &&
      !nextCapabilities.supportsAudioOnly &&
      audioFiles.length > 0 &&
      imagesList.length === 0 &&
      videoFiles.length === 0
    ) {
      setError(`${nextCapabilities.label} does not support audio-only input.`);
    } else {
      setError(null);
    }
  };

  const estimatedDuration = isEditVideoMode
    ? modelCapabilities.duration.max
    : duration;
  const estimatedAspectRatio =
    requestAspectRatio === "adaptive" ? "16:9" : requestAspectRatio;
  const estimatedCredit = getEstimatedSeedanceCreditCost({
    duration: estimatedDuration,
    resolution: effectiveResolution,
    aspectRatio: estimatedAspectRatio,
    model,
    hasVideoInput:
      (mode === "reference-to-video" || isEditVideoMode) &&
      videoFiles.length > 0,
    pricingConfig,
  });

  const activeMode = MODES.find((m) => m.id === mode) || MODES[0];
  const referenceCount =
    imagesList.length + videoFiles.length + audioFiles.length;
  const isLegacyEdit = isEditVideoMode && !isMixedMediaEdit;
  const referencesWithinLimits =
    videoFiles.length <= referenceLimits.video &&
    (isLegacyEdit || (
      imagesList.length <= referenceLimits.image &&
      audioFiles.length <= referenceLimits.audio
    ));
  const editLimitMessage = isLegacyEdit
    ? "This model supports one source video. Remove extra videos before generating."
    : `${modelCapabilities.label} supports up to ${referenceLimits.image} images, ${referenceLimits.video} videos, and ${referenceLimits.audio} audio clips. Remove excess references before generating.`;
  const canAddReference = videoFiles.length < referenceLimits.video ||
    (!isLegacyEdit && (imagesList.length < referenceLimits.image || audioFiles.length < referenceLimits.audio));
  const referenceCombinationSupported =
    modelCapabilities.supportsAudioOnly ||
    imagesList.length > 0 ||
    videoFiles.length > 0;
  const canGenerate =
    !submissionStatus &&
    ((mode === "text-to-video" && prompt.trim()) ||
      (mode === "image-to-video" && imagesList.length > 0) ||
      (isEditVideoMode && !isUploadingReference && prompt.trim() &&
        videoFiles.length > 0 && referencesWithinLimits) ||
      (mode === "reference-to-video" &&
        referenceCount > 0 &&
        referencesWithinLimits &&
        referenceCombinationSupported));

  const renderImageReferences = (source, label) => {
    const references = getReferencesBySource(imagesList, source);
    if (references.length === 0) return null;

    return (
      <div className="space-y-2">
        {label && (
          <div className="text-[9px] font-semibold uppercase tracking-widest text-muted">
            {label}
          </div>
        )}
        <div className="grid grid-cols-5 gap-2">
          {references.map(({ reference, index }) => (
            <div
              key={`${source}-image-${index}`}
              className="group relative aspect-square overflow-hidden rounded-md border border-glass-border bg-white/[0.055]"
            >
              <Image
                src={getReferencePreviewUrl(reference)}
                alt={`Reference image ${index + 1}`}
                fill
                unoptimized
                sizes="(max-width: 768px) 20vw, 96px"
                className="object-cover"
              />
              <button
                onClick={() => {
                  setImagesList(
                    imagesList.filter((_, itemIndex) => itemIndex !== index),
                  );
                  removeReferenceItem("image", index);
                }}
                className="absolute right-1.5 top-1.5 flex rounded bg-red-500/90 p-1 text-white pointer-fine:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Remove image ${index + 1}`}
              >
                <FaTrash className="text-[10px]" />
              </button>
              <div className="absolute bottom-1 right-1 rounded bg-black/65 px-1 text-[8px] font-bold text-white">
                @image{index + 1}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderVideoReferences = (source, label) => {
    const references = getReferencesBySource(videoFiles, source);
    if (references.length === 0) return null;

    return (
      <div className="space-y-2">
        {label && (
          <div className="text-[9px] font-semibold uppercase tracking-widest text-muted">
            {label}
          </div>
        )}
        <div className="grid grid-cols-5 gap-2">
          {references.map(({ reference, index }) => (
            <div
              key={`${source}-video-${index}`}
              className="group relative aspect-square overflow-hidden rounded-md border border-glass-border bg-white/[0.055]"
            >
              <video
                src={getReferencePreviewUrl(reference)}
                className="h-full w-full object-cover"
              />
              <button
                onClick={() => {
                  setVideoFiles(
                    videoFiles.filter((_, itemIndex) => itemIndex !== index),
                  );
                  removeReferenceItem("video", index);
                }}
                className="absolute right-1.5 top-1.5 flex rounded bg-red-500/90 p-1 text-white pointer-fine:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Remove video ${index + 1}`}
              >
                <FaTrash className="text-[10px]" />
              </button>
              <div className="absolute bottom-1 right-1 rounded bg-black/65 px-1 text-[8px] text-white">
                @video{index + 1}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAudioReferences = (source, label) => {
    const references = getReferencesBySource(audioFiles, source);
    if (references.length === 0) return null;

    return (
      <div className="space-y-2">
        {label && (
          <div className="text-[9px] font-semibold uppercase tracking-widest text-muted">
            {label}
          </div>
        )}
        <div className="space-y-2">
          {references.map(({ reference, index }) => (
            <div
              key={`${source}-audio-${index}`}
              className="group flex items-center justify-between gap-3 rounded-md border border-glass-border bg-white/[0.055] p-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FaMusic className="shrink-0 text-[10px] text-muted" />
                <span className="truncate text-[10px] text-foreground">
                  {getReferenceDisplayName(reference)}
                </span>
                <span className="shrink-0 text-[8px] font-bold text-primary-500">
                  @audio{index + 1}
                </span>
              </div>
              <button
                onClick={() => {
                  setAudioFiles(
                    audioFiles.filter((_, itemIndex) => itemIndex !== index),
                  );
                  removeReferenceItem("audio", index);
                }}
                className="text-muted transition-colors hover:text-red-500"
                aria-label={`Remove audio ${index + 1}`}
              >
                <FaTrash className="text-[10px]" />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="relative flex-1 w-full overflow-y-auto custom-scrollbar">
      <div className="pointer-events-none absolute inset-0 opacity-35 [background-image:linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:44px_44px]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_50%_0%,rgba(183,255,60,0.2),transparent_58%)]" />

      <main className="relative mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
        {hero}
        <section id="video-generator" aria-labelledby="video-generator-title" className="grid scroll-mt-5 gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-3xl space-y-4"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-secondary-500/30 bg-secondary-500/10 px-3 py-1.5 text-[10px] font-semibold uppercase text-secondary-500 shadow-sm backdrop-blur-2xl">
              <span className="h-1.5 w-1.5 rounded-full bg-secondary-500 shadow-[0_0_16px_var(--secondary-500)]" />
              Universal Engine
            </div>
            <div className="space-y-3">
              <h2 id="video-generator-title" className="max-w-3xl text-3xl font-semibold leading-tight text-foreground md:text-4xl">
                Generate AI video from text and images
              </h2>
              <p className="max-w-2xl text-sm leading-7 text-muted md:text-base">
                Choose a model, add a prompt or reference image, and check the credit estimate before generating.
              </p>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="grid grid-cols-3 gap-2 rounded-lg border border-glass-border bg-glass-bg p-2 shadow-2xl shadow-black/20 backdrop-blur-2xl sm:min-w-[360px]"
          >
            <div className="rounded-md bg-white/[0.055] p-3">
              <div className="text-[10px] font-medium uppercase text-muted">
                Mode
              </div>
              <div className="mt-1 truncate text-sm font-semibold text-foreground">
                {activeMode.label}
              </div>
            </div>
            <div className="rounded-md bg-white/[0.055] p-3">
              <div className="text-[10px] font-medium uppercase text-muted">
                Output
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                {effectiveResolution === "4k" ? "4K" : effectiveResolution}
              </div>
            </div>
            <div className="rounded-md bg-white/[0.055] p-3">
              <div className="text-[10px] font-medium uppercase text-muted">
                Estimated Credits
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                {estimatedCredit} CR
              </div>
              <Link href="/pricing" className="text-xs text-primary-400 underline">Compare video credit packs</Link>
            </div>
          </motion.div>
        </section>

        <motion.aside
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="overflow-hidden rounded-xl border border-primary-500/30 bg-[linear-gradient(110deg,rgba(163,245,29,0.14),rgba(0,245,160,0.08),rgba(8,18,8,0.78))] shadow-lg shadow-primary-500/10 backdrop-blur-2xl"
          aria-label="Seedance model launch and discounts"
        >
          <div className="flex flex-col gap-4 px-4 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-500 text-slate-950 shadow-[0_0_24px_rgba(163,245,29,0.28)]">
                <FaBolt />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-[0.18em] text-primary-500">
                    New model launched
                  </span>
                  <span className="rounded-full border border-primary-500/30 bg-primary-500/15 px-2 py-0.5 text-[9px] font-bold uppercase text-primary-500">
                    Live now
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-foreground sm:text-base">
                  Seedance 2.5 supports up to 4K. Seedance 2.5 Flash is available at 480p and 720p.
                </p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:shrink-0">
              {MODELS.filter(({ value }) => pricingConfig.models[value]?.discountPercent > 0).map(({ value, label }) => (
                <span key={value} className="rounded-lg bg-primary-500/10 px-4 py-3 text-center text-xs font-semibold text-primary-500">
                  {label}: {pricingConfig.models[value].discountPercent}% off
                </span>
              ))}
            </div>
          </div>
        </motion.aside>

        <section className="grid flex-1 gap-6 lg:grid-cols-[minmax(360px,0.88fr)_minmax(0,1.12fr)]">
          {/* Left: Controls */}
          <div className="flex flex-col gap-5 rounded-xl border border-glass-border bg-[linear-gradient(135deg,rgba(12,18,32,0.9),rgba(7,11,20,0.72))] p-4 shadow-2xl shadow-black/30 backdrop-blur-3xl md:p-6">
            <div className="flex items-start justify-between gap-4 border-b border-glass-border pb-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-slate-950 text-white shadow-xl shadow-primary-500/20">
                  <FaMagic />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    Seedance Generator
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {activeMode.fullLabel}
                  </p>
                </div>
              </div>
              <div className="rounded-full border border-secondary-500/25 bg-secondary-500/10 px-3 py-1 text-[10px] font-semibold uppercase text-secondary-500">
                Live
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-lg border border-glass-border bg-white/[0.045] p-1.5 sm:grid-cols-4">
              {MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => handleModeChange(m.id)}
                    disabled={isUploadingReference}
                    className={`flex min-h-11 items-center justify-center gap-2 rounded-md px-2 text-xs font-semibold transition-all ${
                      mode === m.id
                        ? "bg-[linear-gradient(135deg,var(--secondary-500),var(--primary-500))] text-white shadow-lg shadow-secondary-500/15"
                        : "text-muted hover:bg-white/[0.07] hover:text-foreground"
                    }`}
                  >
                    <Icon className="shrink-0 text-[13px]" />
                    <span className="sm:hidden">{m.label}</span>
                    <span className="hidden sm:inline">{m.fullLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-semibold uppercase text-muted">
                  Prompt
                </label>
                <div className="relative">
                  <textarea
                    ref={promptInputRef}
                    value={prompt}
                    onChange={handlePromptChange}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setReferencePickerOpen(false);
                        setReferenceTriggerIndex(null);
                      }
                    }}
                    placeholder={
                      mode === "reference-to-video"
                        ? "Type @ to reference uploaded files...\nExample: @video1 in the style of @image1 with @audio1"
                        : isMixedMediaEdit
                          ? "Describe the edit and type @ to pick a reference.\nExample: Replace the character in @video1 with the character in @image1."
                          : isEditVideoMode
                            ? "Describe how the selected video should be changed..."
                            : "Describe camera motion, scene, subject, and visual atmosphere..."
                    }
                    className="h-40 w-full resize-none rounded-lg border border-glass-border bg-white/[0.055] p-4 text-sm leading-6 text-foreground outline-none transition-colors placeholder:text-muted/60 focus:border-secondary-500/60 custom-scrollbar"
                  />
                  <AnimatePresence>
                    {usesReferencePrompt && referencePickerOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        className="absolute left-3 right-3 top-12 z-50 overflow-hidden rounded-lg border border-glass-border bg-[rgba(7,16,6,0.96)] shadow-2xl shadow-black/40 backdrop-blur-2xl"
                      >
                        <div className="border-b border-glass-border px-3 py-2 text-[10px] font-semibold uppercase text-muted">
                          Reference files
                        </div>
                        {referenceOptions.length === 0 ? (
                          <div className="px-3 py-4 text-xs text-muted">
                            Upload or select a reference file first.
                          </div>
                        ) : (
                          <div className="max-h-56 overflow-y-auto custom-scrollbar p-1">
                            {referenceOptions.map((option) => {
                              const Icon =
                                option.type === "image"
                                  ? IoImageOutline
                                  : option.type === "video"
                                    ? FaVideo
                                    : FaMusic;

                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => insertReferenceToken(option)}
                                  className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition-colors hover:bg-glass-hover"
                                >
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-secondary-500/20 bg-secondary-500/10 text-secondary-500">
                                    <Icon className="text-sm" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-xs font-semibold text-foreground">
                                      {option.token}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {mode === "image-to-video" && (
                <div className="space-y-3 border-t border-glass-border pt-5">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-[10px] font-semibold uppercase text-muted">
                      Images
                    </label>
                    <span className="text-[10px] font-medium text-muted">
                      {imagesList.length}/{IMAGE_TO_VIDEO_MAX_IMAGES}
                    </span>
                  </div>
                  <div
                    className={`grid gap-2 ${hasAssetsAccess ? "grid-cols-2" : "grid-cols-1"}`}
                  >
                    <input
                      type="file"
                      ref={fileInputRef}
                      hidden
                      accept=".png, .jpg, .jpeg"
                      onChange={handleFileUpload}
                    />
                    <button
                      onClick={() => {
                        if (!session) {
                          signIn();
                          return;
                        }
                        fileInputRef.current?.click();
                      }}
                      disabled={
                        isUploading ||
                        imagesList.length >= IMAGE_TO_VIDEO_MAX_IMAGES
                      }
                      className="flex h-10 items-center justify-center gap-2 rounded-md border border-secondary-500/25 bg-secondary-500/10 px-3 text-[10px] font-semibold uppercase tracking-wider text-secondary-500 transition-colors hover:bg-secondary-500 hover:text-slate-950 disabled:opacity-50"
                      aria-label="Upload image"
                    >
                      {isUploading ? (
                        <div className="h-4 w-4 rounded-full border-2 border-secondary-500 border-t-transparent animate-spin" />
                      ) : (
                        <IoImageOutline />
                      )}
                      Upload
                    </button>
                    {hasAssetsAccess && (
                      <button
                        onClick={() => setAssetPickerType("Image")}
                        disabled={
                          imagesList.length >= IMAGE_TO_VIDEO_MAX_IMAGES
                        }
                        className="flex h-10 items-center justify-center gap-2 rounded-md border border-glass-border bg-white/[0.055] px-3 text-[10px] font-semibold uppercase tracking-wider text-secondary-500 transition-colors hover:bg-secondary-500 hover:text-slate-950 disabled:opacity-50"
                      >
                        <FaFolderOpen />
                        My Assets
                      </button>
                    )}
                  </div>
                  {renderImageReferences("uploaded", "Uploaded Files")}
                  {hasAssetsAccess &&
                    renderImageReferences("managed", "My Assets")}
                </div>
              )}

              {(mode === "reference-to-video" || isEditVideoMode) && (
                <div className="space-y-5 border-t border-glass-border pt-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-[10px] font-semibold uppercase text-muted">
                        {isLegacyEdit ? "Source Video" : "Reference Media"}
                      </label>
                      <span className="text-[10px] font-medium text-muted">
                        {isLegacyEdit ? `${videoFiles.length}/${referenceLimits.video}` : `${referenceCount} selected`}
                      </span>
                    </div>
                    {isMixedMediaEdit && (
                      <p className="text-[11px] leading-relaxed text-muted">
                        Add at least one video (4–30 seconds each). Images and audio are optional. Videos and audio clips each have a separate 30-second total limit. Use @video1, @video2, and so on to name the video to edit.
                      </p>
                    )}
                    {isLegacyEdit && (imagesList.length > 0 || audioFiles.length > 0) && (
                      <p className="text-[11px] text-muted">Existing images and audio won’t be sent in Edit mode with this model.</p>
                    )}
                    {isEditVideoMode && !referencesWithinLimits && (
                      <p role="alert" className="text-xs text-red-400">{editLimitMessage}</p>
                    )}
                    <div
                      className={`grid gap-2 ${hasAssetsAccess ? "grid-cols-2" : "grid-cols-1"}`}
                    >
                      <input
                        type="file"
                        ref={referenceInputRef}
                        hidden
                        accept={isLegacyEdit ? ".mp4,.mov" : REFERENCE_MEDIA_ACCEPT}
                        multiple={isMixedMediaEdit}
                        onChange={handleReferenceUpload}
                      />
                      <button
                        onClick={() => {
                          if (!session) {
                            signIn();
                            return;
                          }
                          referenceInputRef.current?.click();
                        }}
                        disabled={isUploadingReference || !canAddReference}
                        className="flex h-10 items-center justify-center gap-2 rounded-md border border-secondary-500/25 bg-secondary-500/10 px-3 text-[10px] font-semibold uppercase tracking-wider text-secondary-500 transition-colors hover:bg-secondary-500 hover:text-slate-950 disabled:opacity-50"
                        aria-label={isLegacyEdit ? "Upload source video" : "Upload reference media"}
                      >
                        {isUploadingReference ? (
                          <div className="h-4 w-4 rounded-full border-2 border-secondary-500 border-t-transparent animate-spin" />
                        ) : (
                          <FaSyncAlt />
                        )}
                        Upload
                      </button>
                      {hasAssetsAccess && (
                        <button
                          onClick={() => setAssetPickerType(isLegacyEdit ? "Video" : "All")}
                          disabled={isUploadingReference || !canAddReference}
                          className="flex h-10 items-center justify-center gap-2 rounded-md border border-glass-border bg-white/[0.055] px-3 text-[10px] font-semibold uppercase tracking-wider text-secondary-500 transition-colors hover:bg-secondary-500 hover:text-slate-950 disabled:opacity-50"
                        >
                          <FaFolderOpen />
                          My Assets
                        </button>
                      )}
                    </div>
                  </div>

                  {!isLegacyEdit && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-[10px] font-semibold uppercase text-muted">
                          Images
                        </label>
                        <span className="text-[10px] font-medium text-muted">
                          {imagesList.length}/{referenceLimits.image}
                        </span>
                      </div>
                      {imagesList.length === 0 && (
                        <p className="text-[11px] text-muted">
                          No image references selected.
                        </p>
                      )}
                      {renderImageReferences("uploaded")}
                      {hasAssetsAccess &&
                        renderImageReferences("managed", "My Assets")}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-[10px] font-semibold uppercase text-muted">
                        {isLegacyEdit ? "Video Clip" : isEditVideoMode ? "Video Clips (required)" : "Video Clips"}
                      </label>
                      <span className="text-[10px] font-medium text-muted">
                        {videoFiles.length}/{referenceLimits.video}
                      </span>
                    </div>
                    {videoFiles.length === 0 && (
                      <p className="text-[11px] text-muted">
                        {isEditVideoMode ? "Select a video to edit." : "No video references selected."}
                      </p>
                    )}
                    {renderVideoReferences("uploaded")}
                    {hasAssetsAccess &&
                      renderVideoReferences("managed", "My Assets")}
                  </div>

                  {!isLegacyEdit && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <label className="text-[10px] font-semibold uppercase text-muted">
                          Audio Clips
                        </label>
                        <span className="text-[10px] font-medium text-muted">
                          {audioFiles.length}/{referenceLimits.audio}
                        </span>
                      </div>
                      {audioFiles.length === 0 && (
                        <p className="text-[11px] text-muted">
                          No audio references selected.
                        </p>
                      )}
                      {renderAudioReferences("uploaded")}
                      {hasAssetsAccess &&
                        renderAudioReferences("managed", "My Assets")}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 border-t border-glass-border pt-5">
                {!requiresAdaptiveRatio && (
                  <CustomSelect
                    label="Aspect Ratio"
                    value={aspectRatio}
                    options={aspectRatioOptions}
                    onChange={setAspectRatio}
                  />
                )}
                {requiresAdaptiveRatio && !isEditVideoMode && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-medium text-muted uppercase tracking-wider">
                      Aspect Ratio
                    </label>
                    <div className="rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 text-xs font-medium text-foreground">
                      Follows first image
                    </div>
                  </div>
                )}
                <CustomSelect
                  label="Resolution"
                  value={effectiveResolution}
                  options={availableResolutions}
                  onChange={setResolution}
                />
                {!isEditVideoMode && (
                  <CustomSelect
                    label="Duration"
                    value={duration}
                    options={durationOptions}
                    onChange={setDuration}
                  />
                )}
                <CustomSelect
                  label="Model"
                  value={model}
                  options={MODELS}
                  onChange={handleModelChange}
                  disabled={isUploadingReference}
                />
                <Link href="/compare-models" className="self-end text-xs text-primary-400 underline">
                  Compare Seedance models
                </Link>
                {isEditVideoMode && (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-medium text-muted uppercase tracking-wider">
                        Aspect Ratio
                      </label>
                      <div className="rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 text-xs font-medium text-foreground">
                        Adaptive
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-medium text-muted uppercase tracking-wider">
                        Duration
                      </label>
                      <div className="rounded-md border border-glass-border bg-white/[0.055] px-3 py-2 text-xs font-medium text-foreground">
                        Auto
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className="border-t border-glass-border pt-5">
                <button
                  type="button"
                  onClick={() => setAdvancedSettingsOpen((isOpen) => !isOpen)}
                  className="flex w-full items-center justify-between text-left text-[10px] font-semibold uppercase tracking-wider text-muted transition-colors hover:text-foreground"
                  aria-expanded={advancedSettingsOpen}
                >
                  Advanced Settings
                  <FaChevronDown
                    className={`text-[10px] transition-transform ${
                      advancedSettingsOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {advancedSettingsOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-4 pt-4">
                        <label className="block space-y-1.5">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-muted">
                            Seed
                          </span>
                          <input
                            type="number"
                            step="1"
                            value={seed}
                            onChange={(event) => setSeed(event.target.value)}
                            className="w-full rounded-md border border-glass-border bg-glass-bg px-3 py-2 text-xs font-medium text-foreground outline-none transition-colors hover:bg-glass-hover focus:border-primary-500"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-medium text-foreground">
                          Camera Fixed
                          <input
                            type="checkbox"
                            checked={cameraFixed}
                            onChange={(event) =>
                              setCameraFixed(event.target.checked)
                            }
                            className="h-4 w-4 accent-primary-500"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-medium text-foreground">
                          Generate Audio
                          <input
                            type="checkbox"
                            checked={generateAudio}
                            onChange={(event) =>
                              setGenerateAudio(event.target.checked)
                            }
                            className="h-4 w-4 accent-primary-500"
                          />
                        </label>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-auto space-y-3 border-t border-glass-border pt-5">
              <button
                onClick={handleGenerate}
                disabled={!canGenerate}
                className="group flex w-full items-center justify-center gap-3 rounded-lg bg-[linear-gradient(135deg,var(--secondary-500),var(--primary-500))] py-3 text-sm font-semibold text-white shadow-xl shadow-secondary-500/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Generate
                <span className="rounded-full bg-slate-950/25 px-2 py-0.5 text-[10px]">
                  {isEditVideoMode ? "Estimated up to" : "Estimated"}:{" "}
                  {estimatedCredit} Credits
                </span>
              </button>

              {error && (
                <p className="rounded-md border border-red-500/20 bg-red-500/10 px-3 py-2 text-center text-[11px] font-medium text-red-600">
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Right: Preview */}
          <div className="flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-glass-border bg-[#030805] text-white shadow-2xl shadow-black/35">
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 md:px-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-secondary-500/25 bg-secondary-500/10 text-secondary-500">
                  <FaBolt />
                </div>
                <div>
                  <h2 className="text-sm font-semibold">Preview Stream</h2>
                  <p role="status" className="mt-0.5 text-[11px] text-slate-400">
                    {resultUrl ? "Generation complete" : previewError ? "Preview unavailable" : statusMessage || "Awaiting render"}
                  </p>
                </div>
              </div>
              <div className="hidden items-center gap-2 sm:flex">
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-slate-300">
                  {latestTask?.aspectRatio ?? requestAspectRatio}
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-slate-300">
                  {latestTask?.resolution ?? effectiveResolution}
                </span>
              </div>
            </div>

            <div className="group relative flex flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_32%,rgba(183,255,60,0.18),transparent_34%),linear-gradient(145deg,#020402,#071407_60%,#102006)] p-4 md:p-6">
              <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:36px_36px]" />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent,rgba(183,255,60,0.12))]" />

              {resultUrl ? (
                <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-5">
                  <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-black shadow-2xl">
                    <video
                      src={resultUrl}
                      className="aspect-video h-full w-full object-contain"
                      controls
                      autoPlay
                      muted
                      loop
                      playsInline
                    />
                    <div className="absolute right-4 top-4 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        onClick={() =>
                          downloadMedia(resultUrl, `seedance-${Date.now()}.mp4`)
                        }
                        className="rounded-full bg-white p-3 text-slate-950 shadow-2xl transition-transform hover:scale-105 active:scale-95"
                        aria-label="Download generated video"
                      >
                        <FiDownload className="text-xl" />
                      </button>
                    </div>
                  </div>
                  <p className="text-center text-xs text-slate-400">If an HEVC clip won’t play in your browser, download it and open it in a compatible player.</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <span className="rounded-full border border-primary-400/20 bg-primary-500/15 px-3 py-1 text-[10px] font-medium text-primary-200">
                      {latestTask.modeLabel}
                    </span>
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-medium text-slate-300">
                      {latestTask.model}
                    </span>
                  </div>
                </div>
              ) : previewPending ? (
                <div className="relative z-10 flex flex-col items-center gap-5 text-center">
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <div className="absolute inset-0 rounded-full border border-primary-400/20" />
                    <div className="h-16 w-16 rounded-full border-2 border-primary-400/20 border-t-primary-400 animate-spin" />
                    <FaMagic className="absolute text-primary-300" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">{statusMessage}</p>
                    <p className="text-xs text-slate-400">
                      {latestTask ? "You can start another generation while this one renders." : "The preview will update once your request is accepted."}
                    </p>
                    {latestTask && <Link href="/creations" className="text-xs text-primary-300 underline">View all in My creations</Link>}
                  </div>
                </div>
              ) : previewError ? (
                <div className="relative z-10 max-w-sm space-y-3 text-center">
                  <p role="alert" className="text-sm font-semibold text-red-300">{previewError}</p>
                  <Link href="/creations" className="text-xs text-primary-300 underline">View all in My creations</Link>
                </div>
              ) : (
                <div className="relative z-10 flex max-w-sm flex-col items-center gap-4 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-primary-300 shadow-2xl">
                    <FaMagic className="text-2xl" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-base font-semibold">Video Preview</p>
                    <p className="text-sm leading-6 text-slate-400">
                      Your generated clip will appear here with playback and
                      download controls.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
        {technology}
        <FeaturedCreations watchLinks={watchLinks} />
        {children}
      </main>
      {hasAssetsAccess && (
        <ManagedAssetPicker
          type={assetPickerType}
          onClose={() => setAssetPickerType(null)}
          onSelect={addManagedAsset}
        />
      )}
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 0px;
        }
        .custom-scrollbar {
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
