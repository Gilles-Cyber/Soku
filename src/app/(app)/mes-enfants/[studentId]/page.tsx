import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPortalData, parentStudentIds } from "@/lib/school/services/portal";
import { PortalView } from "@/components/gestion/portal-view";

export const metadata = { title: "Suivi scolaire" };

export default async function ChildPage({ params }: PageProps<"/mes-enfants/[studentId]">) {
  const { studentId } = await params;
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
  if (user?.role !== "PARENT") redirect("/dashboard?acces=refuse");
  if (!(await parentStudentIds(session.user.id)).includes(studentId)) notFound();
  const data = await getPortalData(studentId);
  return (
    <div className="mx-auto max-w-5xl">
      <PortalView
        data={data}
        bulletinHref={(p) => `/imprimer/eleve/${studentId}/bulletin?periode=${p}`}
        receiptHref={(id) => `/imprimer/recu/${id}`}
      />
    </div>
  );
}
