import { NextResponse } from "next/server";
import { MAX_USER_CREDITS } from "@/lib/user-credits";
import { prisma } from "@/lib/prisma";
import { getAdminUser } from "@/lib/server/admin";

export const runtime = "nodejs";

function json(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  try {
    if (!(await getAdminUser())) return json({ error: "Forbidden" }, 403);

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        credits: true,
        createdAt: true,
        lastLoginAt: true,
      },
      orderBy: [{ email: "asc" }, { id: "asc" }],
    });
    return json({ users });
  } catch (error) {
    console.error("[ADMIN_USERS_LOAD_ERROR]", error);
    return json({ error: "Unable to load users." }, 500);
  }
}

export async function PATCH(request) {
  try {
    if (!(await getAdminUser())) return json({ error: "Forbidden" }, 403);

    const input = await request.json().catch(() => null);
    const { id, credits, expectedCredits } = input ?? {};
    if (typeof id !== "string" || !id.trim()) {
      return json({ error: "A user ID is required." }, 400);
    }
    if (!Number.isInteger(credits) || credits < 0 || credits > MAX_USER_CREDITS) {
      return json({ error: `Credits must be a whole number from 0 to ${MAX_USER_CREDITS.toLocaleString("en-US")}.` }, 400);
    }
    if (
      !Number.isInteger(expectedCredits) ||
      expectedCredits < -MAX_USER_CREDITS - 1 ||
      expectedCredits > MAX_USER_CREDITS
    ) {
      return json({ error: "The current credit balance is required." }, 400);
    }

    // Match the displayed balance in the update so concurrent activity isn't overwritten.
    const { count } = await prisma.user.updateMany({
      where: { id, credits: expectedCredits },
      data: { credits },
    });
    if (count) return json({ credits });

    const user = await prisma.user.findUnique({
      where: { id },
      select: { credits: true },
    });
    if (!user) return json({ error: "User not found." }, 404);
    return json({
      credits: user.credits,
      error: "The balance changed while you were editing. Review the latest balance before trying again.",
    }, 409);
  } catch (error) {
    console.error("[ADMIN_USER_CREDITS_UPDATE_ERROR]", error);
    return json({ error: "Unable to update credits." }, 500);
  }
}
