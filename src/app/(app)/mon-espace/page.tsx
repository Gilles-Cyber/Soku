import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPortalData } from "@/lib/school/services/portal";
import { PortalView } from "@/components/gestion/portal-view";
import { EmptyState, PageHeader } from "@/components/gestion/ui";

export const metadata = { title: "Mon bulletin" };

/** Espace Ã©lÃ¨ve : ses notes, bulletins, absences et emploi du temps (lecture seule). */
export default async function MySpacePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const student = await prisma.student.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  if (!student) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Mon bulletin" />
        <EmptyState>Ton compte n&apos;est pas encore reliÃ© Ã  ta fiche d&apos;Ã©lÃ¨ve. Demande au secrÃ©tariat de ton Ã©tablissement.</EmptyState>
      </div>
    );
  }
  const data = await getPortalData(student.id);
  return (
    <div className="mx-auto max-w-5xl">
      <PortalView
        data={data}
        bulletinHref={(p) => `/imprimer/eleve/${student.id}/bulletin?periode=${p}`}
        receiptHref={(id) => `/imprimer/recu/${id}`}
      />
    </div>
  );
}
