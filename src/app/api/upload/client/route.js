import { handleUpload } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import config from "@/lib/config";
import {
  getReferenceUploadRule,
  getUserAssetPrefix,
  sanitizeAssetFilename,
} from "@/lib/assets/upload-rules";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request) {
  try {
    if (!config.storage.vercelBlobReadWriteToken) {
      throw new Error("Blob storage is not configured.");
    }

    const body = await request.json();
    const jsonResponse = await handleUpload({
      request,
      body,
      token: config.storage.vercelBlobReadWriteToken,
      onBeforeGenerateToken: async (pathname) => {
        const session = await getServerSession(authOptions);
        if (!session?.user) throw new Error("Unauthorized");

        const userPrefix = getUserAssetPrefix(session.user.id);
        const filename = pathname.slice(userPrefix.length);

        if (
          !pathname.startsWith(userPrefix) ||
          !filename ||
          filename !== sanitizeAssetFilename(filename)
        ) {
          throw new Error("Invalid reference upload pathname.");
        }

        const rule = getReferenceUploadRule(pathname);
        if (!rule) throw new Error("Unsupported reference format.");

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
    console.error("[REFERENCE_UPLOAD_TOKEN_ERROR]", error);
    const status =
      error.message === "Unauthorized"
        ? 401
        : error.message === "Blob storage is not configured."
          ? 500
          : 400;

    return NextResponse.json(
      { error: error.message || "Reference upload could not be authorized." },
      { status },
    );
  }
}
