import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { anthropic, AI_TUTOR_MODEL } from "@/lib/ai/client";
import { buildSystemPrompt } from "@/lib/ai/prompts";
import { checkAndIncrementDailyAiUsage } from "@/lib/ai/rateLimit";
import { onFirstAiConversation } from "@/lib/gamification";
import type Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
  }
  if (session.user.role !== "STUDENT") {
    return NextResponse.json(
      { error: "L'IA tutrice est réservée aux élèves." },
      { status: 403 }
    );
  }

  const body = await req.json().catch(() => null);
  const message: string | undefined = body?.message;
  const conversationId: string | undefined = body?.conversationId;
  const subject: string | undefined = body?.subject;

  if (!message || !message.trim()) {
    return NextResponse.json({ error: "Message vide." }, { status: 400 });
  }

  const usage = await checkAndIncrementDailyAiUsage(session.user.id);
  if (!usage.allowed) {
    return NextResponse.json(
      { error: "Vous avez atteint votre quota de messages IA pour aujourd'hui. Réessayez demain." },
      { status: 429 }
    );
  }

  const studentProfile = await prisma.studentProfile.findUnique({
    where: { userId: session.user.id },
  });

  let conversation = conversationId
    ? await prisma.aiConversation.findUnique({ where: { id: conversationId } })
    : null;

  if (conversation && conversation.userId !== session.user.id) {
    return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  }

  if (!conversation) {
    if (!subject) {
      return NextResponse.json({ error: "Matière requise." }, { status: 400 });
    }
    conversation = await prisma.aiConversation.create({
      data: {
        userId: session.user.id,
        subject,
        title: message.slice(0, 60),
      },
    });
    await onFirstAiConversation(session.user.id);
  }

  const priorMessages = await prisma.aiMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
  });

  await prisma.aiMessage.create({
    data: { conversationId: conversation.id, role: "user", content: message },
  });

  const history: Anthropic.MessageParam[] = [
    ...priorMessages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
    { role: "user" as const, content: message },
  ];

  const systemPrompt = buildSystemPrompt(
    conversation.subject,
    studentProfile?.gradeLevel ?? "non précisé"
  );

  const conversationIdForHeader = conversation.id;

  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      let fullText = "";

      try {
        const anthropicStream = anthropic.messages.stream({
          model: AI_TUTOR_MODEL,
          max_tokens: 2048,
          system: systemPrompt,
          output_config: { effort: "medium" },
          messages: history,
        });

        anthropicStream.on("text", (delta) => {
          fullText += delta;
          controller.enqueue(encoder.encode(delta));
        });

        await anthropicStream.finalMessage();

        await prisma.aiMessage.create({
          data: { conversationId: conversationIdForHeader, role: "assistant", content: fullText },
        });
      } catch (error) {
        console.error("[ai:tutor:stream]", error);
        controller.enqueue(
          encoder.encode("\n\n[Une erreur est survenue, réessayez dans un instant.]")
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Conversation-Id": conversationIdForHeader,
    },
  });
}
