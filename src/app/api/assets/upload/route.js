import { handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import config from "@/lib/config";
import {
  assertPremiumAssetsAccess,
  PREMIUM_ASSETS_ACCESS_ERROR,
} from "@/lib/server/premium-assets";
import {
  getAssetUploadRule,
  getUserAssetPrefix,
} from "@/lib/assets/upload-rules";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(request) {
  try {
    const body = await request.json();
    const jsonResponse = await handleUpload({
      request,
      body,
      token: config.storage.vercelBlobReadWriteToken,
      onBeforeGenerateToken: async (pathname) => {
        const session = await getServerSession(authOptions);
        if (!session?.user) throw new Error("Unauthorized");

        await assertPremiumAssetsAccess(session.user.id);
        if (!pathname.startsWith(getUserAssetPrefix(session.user.id))) {
          throw new Error("Invalid asset upload pathname.");
        }

        const rule = getAssetUploadRule(pathname);
        if (!rule) throw new Error("Unsupported asset format.");

        return {
          allowedContentTypes: rule.allowedContentTypes,
          maximumSizeInBytes: rule.maxBytes,
          addRandomSuffix: true,
          allowOverwrite: false,
          validUntil: Date.now() + 15 * 60 * 1000,
        };
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error("[ASSET_UPLOAD_TOKEN_ERROR]", error);
    const status =
      error.message === "Unauthorized"
        ? 401
        : error.message === PREMIUM_ASSETS_ACCESS_ERROR
          ? 403
          : 400;
    return NextResponse.json(
      { error: error.message || "Asset upload could not be authorized." },
      { status },
    );
  }
}
