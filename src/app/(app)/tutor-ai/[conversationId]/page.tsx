import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Reveal } from "@/components/motion/reveal";
import { ChatStream } from "@/components/ai-tutor/chat-stream";
import { cn } from "@/lib/utils";

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const { conversationId } = await params;

  const conversation = await prisma.aiConversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!conversation || conversation.userId !== session.user.id) notFound();

  const allConversations = await prisma.aiConversation.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[220px_1fr]">
      <Reveal>
        <div>
          <Link href="/tutor-ai" className="mb-3 block text-sm text-accent hover:underline">
            + Nouvelle conversation
          </Link>
          <div className="space-y-1">
            {allConversations.map((c) => (
              <Link
                key={c.id}
                href={`/tutor-ai/${c.id}`}
                className={cn(
                  "block truncate rounded-lg px-3 py-2 text-sm hover:bg-muted",
                  c.id === conversationId
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground"
                )}
              >
                {c.title ?? c.subject}
              </Link>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <ChatStream
          conversationId={conversation.id}
          subject={conversation.subject}
          initialMessages={conversation.messages.map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }))}
        />
      </Reveal>
    </div>
  );
}
