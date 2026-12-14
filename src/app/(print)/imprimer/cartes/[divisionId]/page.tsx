import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { divisionStudents, formatDateFr, fullName, getDivisionForMember } from "@/lib/school/services/common";
import { appOrigin } from "@/lib/school/origin";
import { QrCode } from "@/components/gestion/qr-code";

export const metadata = { title: "Cartes scolaires" };

/** Cartes scolaires (format carte bancaire, 10 par page A4) avec QR de vérification. */
export default async function PrintCardsPage({ params, searchParams }: PageProps<"/imprimer/cartes/[divisionId]">) {
  const { divisionId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.SCOLARITE);
  const division = await guardPage(getDivisionForMember(member, divisionId, "read"));
  const [school, all, origin] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } }),
    divisionStudents(division.id),
    appOrigin(),
  ]);
  const only = typeof sp.eleve === "string" ? sp.eleve : null;
  const students = only ? all.filter((s) => s.id === only) : all;

  return (
    <div className="mx-auto grid max-w-[210mm] grid-cols-1 gap-3 bg-white p-4 text-black sm:grid-cols-2 print:grid-cols-2 print:gap-[4mm] print:p-0">
      {students.length === 0 && <p className="text-sm">Aucun élève.</p>}
      {students.map((s) => (
        <div
          key={s.id}
          className="avoid-break flex h-[54mm] w-full max-w-[85.6mm] flex-col overflow-hidden rounded-md border border-black text-[9px] leading-tight"
        >
          <div className="flex items-center gap-1 bg-primary px-2 py-1 text-primary-foreground">
            {school.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt="" className="h-6 w-6 rounded bg-white object-contain" />
            )}
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold uppercase">{school.name}</p>
              <p className="truncate">Carte scolaire {division.academicYear.name}</p>
            </div>
          </div>
          <div className="flex flex-1 gap-2 p-2">
            {s.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.photoUrl} alt="" className="h-[26mm] w-[20mm] border border-black/40 object-cover" />
            ) : (
              <div className="flex h-[26mm] w-[20mm] items-center justify-center border border-black/40 text-black/50">Photo</div>
            )}
            <dl className="min-w-0 flex-1 space-y-0.5">
              <div>
                <dt className="sr-only">Nom</dt>
                <dd className="text-[11px] font-bold uppercase">{s.lastName}</dd>
                <dd className="text-[10px]">{s.firstNames}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Matricule : </dt>
                <dd className="inline">{s.matricule}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Classe : </dt>
                <dd className="inline">{division.name}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Né(e) le : </dt>
                <dd className="inline">{s.birthDate ? formatDateFr(s.birthDate) : "—"}</dd>
              </div>
            </dl>
            <div className="flex flex-col items-center justify-end">
              <QrCode value={`${origin}/verify/${s.cardToken}`} size={70} label={`QR de vérification de ${fullName(s)}`} />
              <span className="mt-0.5 text-[7px]">Vérifier</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
