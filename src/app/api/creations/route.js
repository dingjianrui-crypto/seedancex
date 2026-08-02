import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getServerSession(authOptions);

  try {
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const creations = await prisma.creation.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        prompt: true,
        videoUrl: true,
        aspectRatio: true,
        resolution: true,
        createdAt: true,
        publishedAt: true,
        userId: true,
        error: true,
        status: true,
        duration: true,
        quality: true,
        audioFiles: true,
        videoFiles: true,
        inputImages: true,
        _count: { select: { likes: true } },
        likes: {
          where: { userId: session.user.id },
          select: { id: true },
          take: 1,
        },
      },
    });

    return NextResponse.json(
      creations.map(({ _count, likes, ...creation }) => ({
        ...creation,
        likeCount: _count.likes,
        likedByViewer: likes.length > 0,
      })),
    );
  } catch (error) {
    console.error("Fetch creations error:", error);
    return NextResponse.json({ error: "Failed to fetch creations" }, { status: 500 });
  }
}

export async function PATCH(req) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id, action } = await req.json();

    if (!id || !["publish", "unpublish", "like", "unlike"].includes(action)) {
      return NextResponse.json(
        { error: "A valid creation id and action are required" },
        { status: 400 },
      );
    }

    if (action === "publish" || action === "unpublish") {
      const result = await prisma.creation.updateMany({
        where: {
          id,
          userId: session.user.id,
          ...(action === "publish"
            ? { status: "completed", videoUrl: { not: null } }
            : {}),
        },
        data: { publishedAt: action === "publish" ? new Date() : null },
      });

      if (result.count === 0) {
        return NextResponse.json(
          { error: "Only a completed creation can be published by its owner" },
          { status: 404 },
        );
      }
    } else {
      const creation = await prisma.creation.findFirst({
        where: { id, status: "completed", publishedAt: { not: null } },
        select: { id: true },
      });

      if (!creation) {
        return NextResponse.json(
          { error: "Published creation not found" },
          { status: 404 },
        );
      }

      if (action === "like") {
        await prisma.creationLike.upsert({
          where: {
            userId_creationId: {
              userId: session.user.id,
              creationId: id,
            },
          },
          update: {},
          create: { userId: session.user.id, creationId: id },
        });
      } else {
        await prisma.creationLike.deleteMany({
          where: { userId: session.user.id, creationId: id },
        });
      }
    }

    const creation = await prisma.creation.findUnique({
      where: { id },
      select: {
        publishedAt: true,
        _count: { select: { likes: true } },
        likes: {
          where: { userId: session.user.id },
          select: { id: true },
          take: 1,
        },
      },
    });

    return NextResponse.json({
      publishedAt: creation?.publishedAt || null,
      likeCount: creation?._count.likes || 0,
      likedByViewer: Boolean(creation?.likes.length),
    });
  } catch (error) {
    console.error("Update creation error:", error);
    return NextResponse.json({ error: "Failed to update creation" }, { status: 500 });
  }
}

export async function DELETE(req) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await req.json();

    if (!id) {
      return NextResponse.json({ error: "Creation id is required" }, { status: 400 });
    }

    const result = await prisma.creation.deleteMany({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (result.count === 0) {
      return NextResponse.json({ error: "Creation not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete creation error:", error);
    return NextResponse.json({ error: "Failed to delete creation" }, { status: 500 });
  }
}
