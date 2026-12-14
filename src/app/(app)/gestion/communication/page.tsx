import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatDateFr, getActiveYear } from "@/lib/school/services/common";
import { createAnnouncementAction, deleteAnnouncementAction } from "@/lib/school/actions/staff";
import { ActionForm } from "@/components/gestion/action-form";
import { ActionButton } from "@/components/gestion/action-button";
import { EmptyState, Field, LinkButton, PageHeader, SectionTitle } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Communication" };

export default async function CommunicationPage() {
  const member = await requireSchoolPage(PERM.COMMUNICATION);
  const year = await getActiveYear(member.schoolId);
  const [announcements, divisions] = await Promise.all([
    prisma.schoolAnnouncement.findMany({
      where: { schoolId: member.schoolId },
      include: { division: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    year
      ? prisma.division.findMany({ where: { schoolId: member.schoolId, academicYearId: year.id }, orderBy: { name: "asc" }, select: { id: true, name: true } })
      : [],
  ]);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Communication"
        description="Annonces publiées sur le portail des parents, et messages WhatsApp individuels préparés en un clic."
        actions={<LinkButton href="/gestion/communication/whatsapp">Préparer les messages WhatsApp</LinkButton>}
      />
      <div className="rounded-xl border border-border bg-card p-4">
        <h2 className="mb-3 font-semibold">Nouvelle annonce</h2>
        <ActionForm action={createAnnouncementAction} submitLabel="Publier l'annonce" resetOnSuccess>
          <div className="grid gap-3 sm:grid-cols-[1fr_14rem]">
            <Field label="Titre" htmlFor="title">
              <Input id="title" name="title" required minLength={3} maxLength={120} />
            </Field>
            <Field label="Destinataires" htmlFor="divisionId">
              <Select id="divisionId" name="divisionId" defaultValue="">
                <option value="">Tout l&apos;établissement</option>
                {divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Message" htmlFor="body">
            <Textarea id="body" name="body" rows={5} required minLength={3} maxLength={4000} />
          </Field>
        </ActionForm>
      </div>
      <SectionTitle>Annonces publiées</SectionTitle>
      {announcements.length === 0 ? (
        <EmptyState>Aucune annonce.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {announcements.map((a) => (
            <li key={a.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateFr(a.createdAt)} · {a.authorName} · <Badge variant="outline">{a.division?.name ?? "Tout l'établissement"}</Badge>
                  </p>
                </div>
                <ActionButton action={deleteAnnouncementAction.bind(null, a.id)} variant="ghost" confirm="Supprimer cette annonce ?">
                  Supprimer
                </ActionButton>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{a.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
