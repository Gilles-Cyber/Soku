import { prisma } from "@/lib/prisma";
import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatDateFr, toIsoDate } from "@/lib/school/services/common";
import { dailyCashReport } from "@/lib/school/services/cash";
import { CashReport } from "@/components/gestion/cash-report";
import { DocumentHeader } from "@/components/gestion/document-header";

export const metadata = { title: "Journal de caisse" };

export default async function PrintCashPage({ searchParams }: PageProps<"/imprimer/caisse">) {
  const member = await requireSchoolPage(PERM.FINANCE);
  const sp = await searchParams;
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : toIsoDate(new Date());
  const [school, report] = await Promise.all([
    prisma.school.findUniqueOrThrow({ where: { id: member.schoolId } }),
    dailyCashReport(member.schoolId, date),
  ]);
  return (
    <article className="mx-auto max-w-[210mm] bg-white p-6 text-black shadow-md print:p-0 print:shadow-none">
      <DocumentHeader school={school} />
      <h1 className="my-3 text-center text-base font-bold uppercase">Journal de caisse du {formatDateFr(report.date)}</h1>
      <CashReport report={report} />
      <div className="mt-8 grid grid-cols-2 gap-6 text-center text-sm">
        <div className="h-20 border border-black p-1">L&apos;Ã‰conome</div>
        <div className="h-20 border border-black p-1">Le Chef d&apos;Ã©tablissement</div>
      </div>
    </article>
  );
}
