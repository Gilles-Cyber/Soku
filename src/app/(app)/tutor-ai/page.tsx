import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Reveal } from "@/components/motion/reveal";
import { NewConversation } from "@/components/ai-tutor/new-conversation";
import { cn } from "@/lib/utils";

export default async function TutorAiPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "STUDENT") redirect("/dashboard");

  const conversations = await prisma.aiConversation.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-[220px_1fr]">
      <Reveal>
        <div>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Conversations
          </h2>
          <div className="space-y-1">
            {conversations.length === 0 && (
              <p className="text-sm text-muted-foreground">Aucune conversation.</p>
            )}
            {conversations.map((c) => (
              <Link
                key={c.id}
                href={`/tutor-ai/${c.id}`}
                className={cn(
                  "block truncate rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                )}
              >
                {c.title ?? c.subject}
              </Link>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <NewConversation />
      </Reveal>
    </div>
  );
}
