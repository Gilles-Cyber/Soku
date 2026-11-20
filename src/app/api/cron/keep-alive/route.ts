import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Daily keep-alive, called by Vercel Cron (see vercel.json).
 *
 * Supabase pauses free-tier projects after ~7 days without activity, then
 * deletes them if they stay paused — which is how the previous database was
 * lost. A light real query once a day keeps the project counted as active.
 *
 * Vercel sends `Authorization: Bearer $CRON_SECRET` when CRON_SECRET is set,
 * so the route rejects anyone else.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }

  try {
    const users = await prisma.user.count();
    return NextResponse.json({ ok: true, users, at: new Date().toISOString() });
  } catch (error) {
    console.error("[cron:keep-alive]", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
