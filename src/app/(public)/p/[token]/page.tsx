import { notFound } from "next/navigation";
import { findStudentByParentToken, getPortalData } from "@/lib/school/services/portal";
import { PortalView } from "@/components/gestion/portal-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Suivi scolaire" };

/** Portail parent sans compte : lecture seule, un seul Ã©lÃ¨ve, lien Ã  jeton de 32 octets. */
export default async function ParentTokenPage({ params }: PageProps<"/p/[token]">) {
  const { token } = await params;
  const student = await findStudentByParentToken(token);
  if (!student) notFound();
  const data = await getPortalData(student.id);
  return (
    <>
      <p className="mb-4 rounded-lg border border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
        Lien personnel en lecture seule. Ne le partagez pas : en cas de doute, demandez Ã  l&apos;Ã©tablissement d&apos;en gÃ©nÃ©rer un nouveau.
      </p>
      <PortalView
        data={data}
        bulletinHref={(p) => `/p/${token}/bulletin?periode=${p}`}
        receiptHref={(id) => `/p/${token}/recu/${id}`}
      />
    </>
  );
}
