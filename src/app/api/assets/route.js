import { NextResponse } from "next/server";
import { start } from "workflow/api";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { AssetService } from "@/lib/services/assets";
import {
  assertPremiumAssetsAccess,
  PREMIUM_ASSETS_ACCESS_ERROR,
} from "@/lib/server/premium-assets";
import { registerManagedAssetWorkflow } from "@/workflows/register-managed-asset";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED_STATUSES = new Set(["Active", "Processing", "Failed"]);

function getErrorStatus(error) {
  if (error.message === PREMIUM_ASSETS_ACCESS_ERROR) return 403;
  if (error.message === "Asset not found.") return 404;
  if (
    error.message.includes("required") ||
    error.message.includes("Unsupported") ||
    error.message.includes("outside the supported") ||
    error.message.includes("does not belong") ||
    error.message.includes("does not match")
  ) {
    return 400;
  }
  return 500;
}

export async function GET(req) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await assertPremiumAssetsAccess(session.user.id);
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || undefined;

    if (status && !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Invalid asset status." }, { status: 400 });
    }

    const result = await AssetService.listAssets({
      userId: session.user.id,
      page: searchParams.get("page"),
      pageSize: searchParams.get("pageSize"),
      status,
      refreshProcessing: searchParams.get("refresh") === "true",
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[ASSETS_GET_ERROR]", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch assets." },
      { status: getErrorStatus(error) },
    );
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await assertPremiumAssetsAccess(session.user.id);
    const data = await req.json();
    const result = await AssetService.createPendingAsset({
      userId: session.user.id,
      blobUrl: data.blobUrl,
      blobPathname: data.blobPathname,
      name: data.name,
    });

    let registrationRunId = null;
    if (result.created) {
      try {
        const run = await start(registerManagedAssetWorkflow, [result.asset.id]);
        registrationRunId = run.runId;
      } catch (error) {
        await AssetService.markRegistrationStartFailed({
          id: result.asset.id,
          message: error.message,
        });
        throw error;
      }
    }

    return NextResponse.json(
      { ...result.asset, registrationRunId },
      { status: result.created ? 202 : 200 },
    );
  } catch (error) {
    console.error("[ASSETS_POST_ERROR]", error);
    return NextResponse.json(
      { error: error.message || "Failed to create asset." },
      { status: getErrorStatus(error) },
    );
  }
}

export async function DELETE(req) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await assertPremiumAssetsAccess(session.user.id);
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Asset id is required." }, { status: 400 });
    }

    await AssetService.deleteAsset({ userId: session.user.id, id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[ASSETS_DELETE_ERROR]", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete asset." },
      { status: getErrorStatus(error) },
    );
  }
}
