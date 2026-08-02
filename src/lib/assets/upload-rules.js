const ASSET_UPLOAD_RULES = {
  Image: {
    extensions: new Set([
      "jpeg",
      "jpg",
      "png",
      "webp",
      "bmp",
      "tiff",
      "gif",
      "heic",
      "heif",
    ]),
    maxBytes: 30 * 1024 * 1024,
    contentTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/bmp",
      "image/tiff",
      "image/gif",
      "image/heic",
      "image/heif",
    ],
  },
  Video: {
    extensions: new Set(["mp4", "mov"]),
    maxBytes: 50 * 1024 * 1024,
    contentTypes: ["video/mp4", "video/quicktime"],
  },
  Audio: {
    extensions: new Set(["wav", "mp3"]),
    maxBytes: 15 * 1024 * 1024,
    contentTypes: [
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/x-wav",
      "audio/wave",
    ],
  },
};

export const PENDING_REMOTE_ASSET_PREFIX = "pending:";

function getExtension(filename) {
  return String(filename || "").toLowerCase().split(".").pop();
}

export function getAssetUploadRule(filename) {
  const extension = getExtension(filename);
  const entry = Object.entries(ASSET_UPLOAD_RULES).find(([, rule]) =>
    rule.extensions.has(extension),
  );

  if (!entry) return null;

  const [type, rule] = entry;
  return {
    type,
    maxBytes: rule.maxBytes,
    allowedContentTypes: [...rule.contentTypes, "application/octet-stream"],
  };
}

export function sanitizeAssetFilename(value) {
  const safe = String(value || "asset")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

  return safe || "asset";
}

export function getUserAssetPrefix(userId) {
  return `uploads/${sanitizeAssetFilename(userId)}/`;
}

export function buildUserAssetPath(userId, filename) {
  return `${getUserAssetPrefix(userId)}${sanitizeAssetFilename(filename)}`;
}

export function isPendingRemoteAssetId(remoteAssetId) {
  return String(remoteAssetId || "").startsWith(PENDING_REMOTE_ASSET_PREFIX);
}
