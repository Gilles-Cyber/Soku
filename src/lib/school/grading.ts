/**
 * Calculs de notes et de bulletins — fonctions PURES (aucun accès base de données),
 * couvertes par tests/grading.test.ts.
 *
 * Système camerounais par défaut : 3 trimestres × 2 séquences.
 *  - moyenne d'une matière sur un trimestre = moyenne de ses séquences notées
 *    (ABS / NC / note manquante ignorées, avec un drapeau « incomplet ») ;
 *  - moyenne générale = Σ(moyenne × coef) / Σcoef sur les matières ayant une moyenne ;
 *  - moyenne annuelle = moyenne des moyennes générales trimestrielles ;
 *  - rang avec ex aequo (classement « 1, 2, 2, 4 »).
 */

export type MarkValue = number | "ABS" | "NC" | null;

export const MARK_MAX = 20;

/** Arrondi à 2 décimales, stable pour l'affichage et les comparaisons. */
export function round2(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100;
}

/**
 * Interprète une saisie de note : "12", "12,5", "12.75", "abs", "NC", "" (vide = pas de note).
 * Refuse les valeurs hors [0, 20] et plus de 2 décimales.
 */
export function parseMarkInput(raw: string): { ok: true; value: MarkValue } | { ok: false; error: string } {
  const s = raw.trim().toUpperCase();
  if (s === "") return { ok: true, value: null };
  if (s === "ABS" || s === "A") return { ok: true, value: "ABS" };
  if (s === "NC") return { ok: true, value: "NC" };
  const normalized = s.replace(",", ".");
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(normalized)) {
    return { ok: false, error: "Note invalide (0 à 20, ABS ou NC)" };
  }
  const n = Number(normalized);
  if (n < 0 || n > MARK_MAX) return { ok: false, error: "La note doit être comprise entre 0 et 20" };
  return { ok: true, value: n };
}

export function formatMark(v: MarkValue): string {
  if (v === null) return "";
  if (v === "ABS" || v === "NC") return v;
  return formatAverage(v);
}

export function formatAverage(v: number | null | undefined): string {
  if (v === null || v === undefined) return "—";
  return round2(v).toFixed(2).replace(".", ",");
}

export type SubjectAverage = {
  average: number | null;
  /** Vrai si au moins une note attendue manque (absente, NC ou non saisie). */
  incomplete: boolean;
  /** Vrai si toutes les notes sont NC : l'élève n'est pas classé dans la matière. */
  nonClasse: boolean;
};

/** Moyenne d'une matière à partir des notes de plusieurs séquences. */
export function subjectAverage(marks: MarkValue[]): SubjectAverage {
  const numeric = marks.filter((m): m is number => typeof m === "number");
  const incomplete = numeric.length < marks.length;
  const nonClasse = marks.length > 0 && marks.every((m) => m === "NC");
  if (numeric.length === 0) return { average: null, incomplete, nonClasse };
  const sum = numeric.reduce((a, b) => a + b, 0);
  return { average: round2(sum / numeric.length), incomplete, nonClasse };
}

/** Moyenne générale pondérée : Σ(moy × coef) / Σcoef sur les matières ayant une moyenne. */
export function generalAverage(rows: { average: number | null; coefficient: number }[]): {
  average: number | null;
  totalCoef: number;
  totalPoints: number;
} {
  let totalCoef = 0;
  let totalPoints = 0;
  for (const r of rows) {
    if (r.average === null || r.coefficient <= 0) continue;
    totalCoef += r.coefficient;
    totalPoints += r.average * r.coefficient;
  }
  if (totalCoef === 0) return { average: null, totalCoef: 0, totalPoints: 0 };
  return { average: round2(totalPoints / totalCoef), totalCoef, totalPoints: round2(totalPoints) };
}

/** Moyenne annuelle = moyenne des moyennes trimestrielles disponibles. */
export function annualAverage(termAverages: (number | null)[]): number | null {
  const v = termAverages.filter((x): x is number => typeof x === "number");
  if (v.length === 0) return null;
  return round2(v.reduce((a, b) => a + b, 0) / v.length);
}

export type RankInfo = { rank: number; exAequo: boolean };

/**
 * Classement décroissant avec ex aequo (1, 2, 2, 4). Les valeurs null ne sont pas classées.
 * La comparaison se fait sur les valeurs arrondies à 2 décimales (celles affichées).
 */
export function rankWithTies<K>(entries: { key: K; value: number | null }[]): Map<K, RankInfo> {
  const ranked = entries
    .filter((e): e is { key: K; value: number } => typeof e.value === "number")
    .map((e) => ({ key: e.key, value: round2(e.value) }))
    .sort((a, b) => b.value - a.value);
  const counts = new Map<number, number>();
  for (const e of ranked) counts.set(e.value, (counts.get(e.value) ?? 0) + 1);

  const result = new Map<K, RankInfo>();
  let previous: number | null = null;
  let currentRank = 0;
  ranked.forEach((e, index) => {
    if (previous === null || e.value !== previous) {
      currentRank = index + 1;
      previous = e.value;
    }
    result.set(e.key, { rank: currentRank, exAequo: (counts.get(e.value) ?? 0) > 1 });
  });
  return result;
}

export function formatRank(info: RankInfo | undefined, sex?: "M" | "F" | null): string {
  if (!info) return "NC";
  const suffix = info.rank === 1 ? (sex === "F" ? "re" : "er") : "e";
  return `${info.rank}${suffix}${info.exAequo ? " ex æquo" : ""}`;
}

export type ClassStats = {
  count: number;
  max: number | null;
  min: number | null;
  average: number | null;
  /** Pourcentage (0–100) d'élèves ayant au moins 10 de moyenne. */
  successRate: number | null;
  passed: number;
};

export function classStats(values: (number | null)[], passMark = 10): ClassStats {
  const v = values.filter((x): x is number => typeof x === "number");
  if (v.length === 0) {
    return { count: 0, max: null, min: null, average: null, successRate: null, passed: 0 };
  }
  const passed = v.filter((x) => round2(x) >= passMark).length;
  return {
    count: v.length,
    max: round2(Math.max(...v)),
    min: round2(Math.min(...v)),
    average: round2(v.reduce((a, b) => a + b, 0) / v.length),
    successRate: round2((passed / v.length) * 100),
    passed,
  };
}

// ---------------- Appréciations ----------------

export type AppreciationThreshold = { min: number; label: string };

export const DEFAULT_APPRECIATIONS: AppreciationThreshold[] = [
  { min: 0, label: "Faible" },
  { min: 8, label: "Insuffisant" },
  { min: 10, label: "Passable" },
  { min: 12, label: "Assez bien" },
  { min: 14, label: "Bien" },
  { min: 16, label: "Très bien" },
];

/** Appréciation du seuil le plus élevé atteint (seuils « à partir de »). */
export function appreciationFor(
  average: number | null,
  thresholds: AppreciationThreshold[] = DEFAULT_APPRECIATIONS
): string {
  if (average === null) return "";
  const sorted = [...thresholds].sort((a, b) => a.min - b.min);
  let label = sorted[0]?.label ?? "";
  for (const t of sorted) if (round2(average) >= t.min) label = t.label;
  return label;
}

/** Lit des seuils stockés en JSON (paramètres de l'école) en retombant sur les valeurs par défaut. */
export function parseThresholds(json: unknown): AppreciationThreshold[] {
  if (!Array.isArray(json)) return DEFAULT_APPRECIATIONS;
  const parsed = json
    .filter(
      (t): t is AppreciationThreshold =>
        !!t && typeof t === "object" && typeof (t as AppreciationThreshold).min === "number" &&
        typeof (t as AppreciationThreshold).label === "string"
    )
    .map((t) => ({ min: t.min, label: t.label }));
  return parsed.length > 0 ? parsed : DEFAULT_APPRECIATIONS;
}

// ---------------- Périodes ----------------

export type Period = { kind: "SEQ"; number: number } | { kind: "TERM"; number: number } | { kind: "YEAR" };

/** "S3" → séquence 3, "T2" → trimestre 2, "A" → année. */
export function parsePeriod(raw: string | null | undefined): Period | null {
  if (!raw) return null;
  const s = raw.toUpperCase();
  if (s === "A") return { kind: "YEAR" };
  const m = /^([ST])([1-9])$/.exec(s);
  if (!m) return null;
  const n = Number(m[2]);
  return m[1] === "S" ? { kind: "SEQ", number: n } : { kind: "TERM", number: n };
}

export function periodKey(p: Period): string {
  return p.kind === "YEAR" ? "A" : `${p.kind === "SEQ" ? "S" : "T"}${p.number}`;
}

export function periodLabel(
  p: Period,
  labels: { term: string; sequence: string } = { term: "Trimestre", sequence: "Séquence" }
): string {
  if (p.kind === "YEAR") return "Bilan annuel";
  return `${p.kind === "SEQ" ? labels.sequence : labels.term} ${p.number}`;
}

// ---------------- Bulletin de classe ----------------

export type SequenceDef = { number: number; termNumber: number };

export type ReportInput = {
  period: Period;
  sequences: SequenceDef[];
  studentIds: string[];
  subjects: { subjectId: string; coefficient: number }[];
  /** Note d'un élève dans une matière pour une séquence (numéro). */
  getMark: (studentId: string, subjectId: string, sequenceNumber: number) => MarkValue;
  thresholds?: AppreciationThreshold[];
};

export type SubjectLine = {
  subjectId: string;
  coefficient: number;
  /** Notes affichées : une par séquence (période séquence/trimestre) ou une par trimestre (bilan annuel). */
  columns: { label: string; value: MarkValue }[];
  average: number | null;
  points: number | null;
  incomplete: boolean;
  nonClasse: boolean;
  rank: RankInfo | undefined;
  appreciation: string;
};

export type StudentReport = {
  studentId: string;
  lines: SubjectLine[];
  totalCoef: number;
  totalPoints: number;
  average: number | null;
  rank: RankInfo | undefined;
  appreciation: string;
  /** Moyennes générales par trimestre (renseignées pour le bilan annuel). */
  termAverages: { termNumber: number; average: number | null }[];
};

export type ClassReport = {
  students: StudentReport[];
  stats: ClassStats;
  subjectStats: Map<string, ClassStats>;
  columnLabels: string[];
};

function termNumbers(sequences: SequenceDef[]): number[] {
  return [...new Set(sequences.map((s) => s.termNumber))].sort((a, b) => a - b);
}

function seqsOfTerm(sequences: SequenceDef[], term: number): number[] {
  return sequences
    .filter((s) => s.termNumber === term)
    .map((s) => s.number)
    .sort((a, b) => a - b);
}

/** Moyennes par matière d'un élève sur un trimestre. */
function termSubjectAverages(input: ReportInput, studentId: string, term: number) {
  const seqs = seqsOfTerm(input.sequences, term);
  return input.subjects.map((sub) => {
    const marks = seqs.map((n) => input.getMark(studentId, sub.subjectId, n));
    return { ...sub, marks, seqs, ...subjectAverage(marks) };
  });
}

export function computeClassReport(input: ReportInput): ClassReport {
  const thresholds = input.thresholds ?? DEFAULT_APPRECIATIONS;
  const { period } = input;
  const terms = termNumbers(input.sequences);

  let columnLabels: string[] = [];
  if (period.kind === "SEQ") columnLabels = [`S${period.number}`];
  if (period.kind === "TERM") columnLabels = seqsOfTerm(input.sequences, period.number).map((n) => `S${n}`);
  if (period.kind === "YEAR") columnLabels = terms.map((t) => `T${t}`);

  const students: StudentReport[] = input.studentIds.map((studentId) => {
    let lines: Omit<SubjectLine, "rank">[] = [];
    let termAverages: { termNumber: number; average: number | null }[] = [];
    let average: number | null = null;
    let totalCoef = 0;
    let totalPoints = 0;

    if (period.kind === "SEQ" || period.kind === "TERM") {
      const seqs =
        period.kind === "SEQ" ? [period.number] : seqsOfTerm(input.sequences, period.number);
      lines = input.subjects.map((sub) => {
        const marks = seqs.map((n) => input.getMark(studentId, sub.subjectId, n));
        const avg = subjectAverage(marks);
        return {
          subjectId: sub.subjectId,
          coefficient: sub.coefficient,
          columns: seqs.map((n, i) => ({ label: `S${n}`, value: marks[i] })),
          average: avg.average,
          points: avg.average === null ? null : round2(avg.average * sub.coefficient),
          incomplete: avg.incomplete,
          nonClasse: avg.nonClasse,
          appreciation: appreciationFor(avg.average, thresholds),
        };
      });
      const g = generalAverage(lines);
      average = g.average;
      totalCoef = g.totalCoef;
      totalPoints = g.totalPoints;
    } else {
      // Bilan annuel : moyenne de chaque matière = moyenne de ses moyennes trimestrielles ;
      // moyenne générale annuelle = moyenne des moyennes générales trimestrielles.
      const perTerm = terms.map((t) => ({ term: t, subjects: termSubjectAverages(input, studentId, t) }));
      termAverages = perTerm.map((pt) => ({
        termNumber: pt.term,
        average: generalAverage(pt.subjects).average,
      }));
      lines = input.subjects.map((sub, i) => {
        const termAvgs = perTerm.map((pt) => pt.subjects[i].average);
        const avg = annualAverage(termAvgs);
        return {
          subjectId: sub.subjectId,
          coefficient: sub.coefficient,
          columns: perTerm.map((pt, k) => ({ label: `T${pt.term}`, value: termAvgs[k] })),
          average: avg,
          points: avg === null ? null : round2(avg * sub.coefficient),
          incomplete: perTerm.some((pt) => pt.subjects[i].incomplete),
          nonClasse: perTerm.every((pt) => pt.subjects[i].nonClasse),
          appreciation: appreciationFor(avg, thresholds),
        };
      });
      const g = generalAverage(lines);
      totalCoef = g.totalCoef;
      totalPoints = g.totalPoints;
      average = annualAverage(termAverages.map((t) => t.average));
    }

    return {
      studentId,
      lines: lines.map((l) => ({ ...l, rank: undefined })),
      totalCoef,
      totalPoints,
      average,
      rank: undefined,
      appreciation: appreciationFor(average, thresholds),
      termAverages,
    };
  });

  // Rangs généraux
  const generalRanks = rankWithTies(students.map((s) => ({ key: s.studentId, value: s.average })));
  for (const s of students) s.rank = generalRanks.get(s.studentId);

  // Rangs et statistiques par matière (les élèves NC ne sont pas classés)
  const subjectStats = new Map<string, ClassStats>();
  input.subjects.forEach((sub, i) => {
    const values = students.map((s) => ({
      key: s.studentId,
      value: s.lines[i].nonClasse ? null : s.lines[i].average,
    }));
    const ranks = rankWithTies(values);
    for (const s of students) s.lines[i].rank = ranks.get(s.studentId);
    subjectStats.set(sub.subjectId, classStats(values.map((v) => v.value)));
  });

  return {
    students,
    stats: classStats(students.map((s) => s.average)),
    subjectStats,
    columnLabels,
  };
}

/** Séquences par défaut : 3 trimestres × 2 séquences. */
export function defaultSequencePlan(): SequenceDef[] {
  return [1, 2, 3, 4, 5, 6].map((n) => ({ number: n, termNumber: Math.ceil(n / 2) }));
}
