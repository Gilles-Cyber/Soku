import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { guardPage, requireSchoolPage } from "@/lib/school/access";
import { PERM } from "@/lib/school/permissions";
import { divisionStudents, fullName, getDivisionForMember, parseIsoDate, toIsoDate } from "@/lib/school/services/common";
import { RollCall, type RollRow } from "@/components/gestion/roll-call";
import { PageHeader } from "@/components/gestion/ui";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Appel" };

const SESSIONS = ["Matin", "Après-midi"];

export default async function RollCallPage({ params, searchParams }: PageProps<"/gestion/presences/appel/[divisionId]">) {
  const { divisionId } = await params;
  const sp = await searchParams;
  const member = await requireSchoolPage(PERM.ATTENDANCE);
  const division = await guardPage(getDivisionForMember(member, divisionId, "attendance"));
  const today = toIsoDate(new Date());
  const date = typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const session = typeof sp.session === "string" && SESSIONS.includes(sp.session) ? sp.session : SESSIONS[0];

  const [students, call] = await Promise.all([
    divisionStudents(division.id),
    prisma.attendanceCall.findUnique({
      where: { divisionId_date_session: { divisionId: division.id, date: parseIsoDate(date), session } },
      include: { records: true },
    }),
  ]);
  const recordOf = new Map((call?.records ?? []).map((r) => [r.studentId, r]));
  const defaultHours = session === "Matin" ? 4 : 2;
  const rows: RollRow[] = students.map((s) => {
    const r = recordOf.get(s.id);
    return { studentId: s.id, name: fullName(s), status: r?.status ?? "PRESENT", hours: r?.hours ?? 0 };
  });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title={`Appel — ${division.name}`}
        description={call ? "Appel déjà enregistré : vous pouvez le corriger." : "Nouvel appel : tous les élèves sont présents par défaut."}
      />
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="date" className="mb-1 block text-sm font-medium">
            Date
          </label>
          <Input id="date" name="date" type="date" defaultValue={date} max={today} className="w-44" />
        </div>
        <div>
          <label htmlFor="session" className="mb-1 block text-sm font-medium">
            Demi-journée
          </label>
          <Select id="session" name="session" defaultValue={session} className="w-40">
            {SESSIONS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
        <Button type="submit" variant="outline">
          Changer
        </Button>
      </form>
      <RollCall key={`${date}-${session}`} divisionId={division.id} date={date} session={session} defaultHours={defaultHours} rows={rows} />
      <p className="mt-6 text-sm">
        <Link href="/gestion/presences" className="text-primary underline">
          ← Présences
        </Link>
      </p>
    </div>
  );
}
