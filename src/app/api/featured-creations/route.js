import { getServerSession } from "next-auth/next";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const creations = await prisma.creation.findMany({
      where: {
        publishedAt: { not: null },
        status: "completed",
        videoUrl: { not: null },
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 40,
      select: {
        id: true,
        videoUrl: true,
        aspectRatio: true,
        resolution: true,
        createdAt: true,
        publishedAt: true,
        status: true,
        duration: true,
        quality: true,
        _count: { select: { likes: true } },
        ...(session?.user?.id
          ? {
              likes: {
                where: { userId: session.user.id },
                select: { id: true },
                take: 1,
              },
            }
          : {}),
      },
    });

    return NextResponse.json(
      creations.map(({ _count, likes = [], ...creation }) => ({
        ...creation,
        likeCount: _count.likes,
        likedByViewer: likes.length > 0,
      })),
      { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } },
    );
  } catch (error) {
    console.error("Fetch featured creations error:", error);
    return NextResponse.json(
      { error: "Failed to fetch published creations" },
      { status: 500 },
    );
  }
}
