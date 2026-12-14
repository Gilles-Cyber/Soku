import { requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { formatDateFr, toIsoDate } from "@/lib/school/services/common";
import { dailyCashReport } from "@/lib/school/services/cash";
import { CashReport } from "@/components/gestion/cash-report";
import { LinkButton, PageHeader } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Caisse du jour" };

export default async function CashPage({ searchParams }: PageProps<"/finances/caisse">) {
  const member = await requireSchoolPage(PERM.FINANCE);
  const sp = await searchParams;
  const today = toIsoDate(new Date());
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  const report = await dailyCashReport(member.schoolId, date);
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={`Caisse du ${formatDateFr(report.date)}`}
        actions={<LinkButton href={`/imprimer/caisse?date=${date}`}>Imprimer le journal</LinkButton>}
      />
      <form className="mb-4 flex items-end gap-2">
        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-medium">
            Jour
          </label>
          <Input id="date" name="date" type="date" defaultValue={date} max={today} className="w-44" />
        </div>
        <Button type="submit" variant="outline">
          Afficher
        </Button>
      </form>
      <div className="rounded-xl border border-border bg-card p-4">
        <CashReport report={report} />
      </div>
    </div>
  );
}
