import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { ContactRequestRow } from "@/components/tutors/contact-request-row";
import { Inbox } from "lucide-react";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(date);
}

export default async function TutorInboxPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "TUTOR") redirect("/dashboard");

  const tutorProfile = await prisma.tutorProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!tutorProfile) redirect("/dashboard");

  const contacts = await prisma.tutorContact.findMany({
    where: { tutorId: tutorProfile.id },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  const parentIds = [...new Set(contacts.map((c) => c.parentId))];
  const parents = await prisma.user.findMany({
    where: { id: { in: parentIds } },
    select: { id: true, name: true },
  });
  const parentName = new Map(parents.map((p) => [p.id, p.name]));

  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <h1 className="mb-6 font-display text-2xl font-bold text-foreground">
          Demandes de contact
        </h1>
      </Reveal>

      {contacts.length === 0 ? (
        <Reveal delay={0.1}>
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                <Inbox className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm text-muted-foreground">Aucune demande pour le moment.</p>
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Stagger className="space-y-3">
          {contacts.map((c) => (
            <StaggerItem key={c.id}>
              <ContactRequestRow
                contactId={c.id}
                parentName={parentName.get(c.parentId) ?? "Parent"}
                message={c.message}
                status={c.status}
                createdAt={formatDate(c.createdAt)}
              />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  );
}
