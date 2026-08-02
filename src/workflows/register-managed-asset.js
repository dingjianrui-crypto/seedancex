import {
  FatalError,
  RetryableError,
  getStepMetadata,
  sleep,
} from "workflow";
import { prisma } from "@/lib/prisma";
import { VolcengineAssetApi } from "@/lib/services/volcengine-assets";
import {
  isPendingRemoteAssetId,
  PENDING_REMOTE_ASSET_PREFIX,
} from "@/lib/assets/upload-rules";

const STATUS_PROCESSING = "Processing";
const STATUS_ACTIVE = "Active";
const STATUS_FAILED = "Failed";
const TERMINAL_STATUSES = new Set([STATUS_ACTIVE, STATUS_FAILED]);
const POLL_DELAYS = ["10s", "10s", "15s", "20s", "30s", "45s", "1m", "2m"];
const DEFINITELY_NOT_SENT_NETWORK_CODES = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "ECONNREFUSED",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
]);
const RETRYABLE_READ_NETWORK_CODES = new Set([
  ...DEFINITELY_NOT_SENT_NETWORK_CODES,
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
  "ECONNRESET",
  "ETIMEDOUT",
]);

function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error || "Unknown error");
}

function getErrorCode(error) {
  return error?.code || error?.cause?.code || "VOLCENGINE_ASSET_API_ERROR";
}

function throwAssetApiError(error, operation, { mutating = false } = {}) {
  const status = Number(error?.status);
  const code = getErrorCode(error);
  const message = `${operation}: ${getErrorMessage(error)}`;
  const retryable = mutating
    ? DEFINITELY_NOT_SENT_NETWORK_CODES.has(code) || status === 429
    : RETRYABLE_READ_NETWORK_CODES.has(code) ||
      error?.name === "AbortError" ||
      error?.name === "TimeoutError" ||
      status === 408 ||
      status === 429 ||
      status >= 500;

  if (retryable) {
    const attempt = Math.max(1, Number(getStepMetadata().attempt) || 1);
    const retryAfter = Math.min(120_000, 5_000 * 2 ** (attempt - 1));
    const retryableError = new RetryableError(message, { retryAfter });
    retryableError.code = code;
    throw retryableError;
  }

  const fatalError = new FatalError(message);
  fatalError.code = code;
  throw fatalError;
}

export async function registerManagedAssetWorkflow(assetId) {
  "use workflow";

  let remoteAsset;
  try {
    remoteAsset = await createRemoteAsset(assetId);
    await persistRemoteAssetId(assetId, remoteAsset);
  } catch (error) {
    await markAssetRegistrationFailed(assetId, {
      code: getErrorCode(error),
      message: getErrorMessage(error),
    });
    throw error;
  }

  for (let index = 0; index < POLL_DELAYS.length; index += 1) {
    const result = await refreshRemoteAsset(assetId);
    if (TERMINAL_STATUSES.has(result.status)) return result;
    if (index < POLL_DELAYS.length - 1) {
      await sleep(POLL_DELAYS[index]);
    }
  }

  return {
    assetId,
    remoteAssetId: remoteAsset.Id,
    status: STATUS_PROCESSING,
  };
}

async function createRemoteAsset(assetId) {
  "use step";

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.deletedAt) {
    throw new FatalError(`Asset ${assetId} no longer exists.`);
  }

  if (!isPendingRemoteAssetId(asset.remoteAssetId)) {
    return { Id: asset.remoteAssetId, reused: true };
  }

  try {
    const result = await VolcengineAssetApi.createAsset({
      groupId: asset.groupIdSnapshot,
      projectName: asset.projectNameSnapshot,
      url: asset.sourceBlobUrl,
      name: asset.name,
      assetType: asset.type,
    });

    if (!result.Id) {
      throw new FatalError("Volcengine CreateAsset did not return an asset ID.");
    }

    return result;
  } catch (error) {
    if (FatalError.is(error)) throw error;
    // CreateAsset has no documented idempotency key. Retry only failures that
    // prove the request was not sent, plus explicit rate-limit responses.
    throwAssetApiError(error, "Volcengine CreateAsset failed", { mutating: true });
  }
}

createRemoteAsset.maxRetries = 8;

async function persistRemoteAssetId(assetId, remoteAsset) {
  "use step";

  const update = await prisma.asset.updateMany({
    where: {
      id: assetId,
      remoteAssetId: { startsWith: PENDING_REMOTE_ASSET_PREFIX },
      deletedAt: null,
    },
    data: {
      remoteAssetId: remoteAsset.Id,
      status: STATUS_PROCESSING,
      errorCode: null,
      errorMessage: null,
      lastCheckedAt: new Date(),
    },
  });

  if (update.count > 0) return;

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (asset?.remoteAssetId === remoteAsset.Id && !asset.deletedAt) return;

  throw new FatalError(`Asset ${assetId} could not store its remote asset ID.`);
}

persistRemoteAssetId.maxRetries = 8;

async function refreshRemoteAsset(assetId) {
  "use step";

  const asset = await prisma.asset.findUnique({ where: { id: assetId } });
  if (!asset || asset.deletedAt) {
    throw new FatalError(`Asset ${assetId} no longer exists.`);
  }
  if (TERMINAL_STATUSES.has(asset.status)) {
    return { assetId, remoteAssetId: asset.remoteAssetId, status: asset.status };
  }
  if (isPendingRemoteAssetId(asset.remoteAssetId)) {
    throw new FatalError(`Asset ${assetId} has not stored its remote asset ID.`);
  }

  let result;
  try {
    result = await VolcengineAssetApi.getAsset({
      id: asset.remoteAssetId,
      projectName: asset.projectNameSnapshot,
    });
  } catch (error) {
    throwAssetApiError(error, "Volcengine GetAsset failed");
  }

  const status = [STATUS_ACTIVE, STATUS_PROCESSING, STATUS_FAILED].includes(
    result.Status,
  )
    ? result.Status
    : STATUS_PROCESSING;
  await prisma.asset.update({
    where: { id: assetId },
    data: {
      status,
      errorCode: result.Error?.Code || null,
      errorMessage: result.Error?.Message || null,
      lastCheckedAt: new Date(),
      remoteCreatedAt: parseRemoteDate(result.CreateTime),
      remoteUpdatedAt: parseRemoteDate(result.UpdateTime),
    },
  });

  return { assetId, remoteAssetId: asset.remoteAssetId, status };
}

refreshRemoteAsset.maxRetries = 8;

async function markAssetRegistrationFailed(assetId, error) {
  "use step";

  await prisma.asset.updateMany({
    where: {
      id: assetId,
      remoteAssetId: { startsWith: PENDING_REMOTE_ASSET_PREFIX },
      deletedAt: null,
    },
    data: {
      status: STATUS_FAILED,
      errorCode: String(error.code || "ASSET_REGISTRATION_FAILED").slice(0, 255),
      errorMessage: String(error.message || "Asset registration failed.").slice(
        0,
        1000,
      ),
      lastCheckedAt: new Date(),
    },
  });
}

markAssetRegistrationFailed.maxRetries = 8;

function parseRemoteDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
