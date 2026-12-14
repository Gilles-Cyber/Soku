/** Présences — fonctions pures. */

export type AttendanceStatusCode = "PRESENT" | "ABSENT" | "RETARD" | "EXCUSE";

export const ATTENDANCE_LABEL: Record<AttendanceStatusCode, string> = {
  PRESENT: "Présent",
  ABSENT: "Absent",
  RETARD: "Retard",
  EXCUSE: "Excusé",
};

export type AttendanceLike = { status: AttendanceStatusCode; hours: number; justified: boolean };

export type AttendanceSummary = {
  justifiedHours: number;
  unjustifiedHours: number;
  totalHours: number;
  lateCount: number;
};

/**
 * Heures justifiées = absences justifiées + absences excusées ;
 * heures non justifiées = absences non justifiées. Les retards sont comptés à part.
 */
export function summarizeAttendance(records: AttendanceLike[]): AttendanceSummary {
  let justifiedHours = 0;
  let unjustifiedHours = 0;
  let lateCount = 0;
  for (const r of records) {
    if (r.status === "RETARD") lateCount += 1;
    else if (r.status === "EXCUSE" || (r.status === "ABSENT" && r.justified)) justifiedHours += r.hours;
    else if (r.status === "ABSENT") unjustifiedHours += r.hours;
  }
  return {
    justifiedHours,
    unjustifiedHours,
    totalHours: justifiedHours + unjustifiedHours,
    lateCount,
  };
}
