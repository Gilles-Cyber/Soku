import { describe, expect, it } from "vitest";
import {
  annualAverage,
  appreciationFor,
  classStats,
  computeClassReport,
  defaultSequencePlan,
  formatRank,
  generalAverage,
  parseMarkInput,
  parsePeriod,
  rankWithTies,
  subjectAverage,
  type MarkValue,
} from "@/lib/school/grading";

describe("parseMarkInput", () => {
  it("accepte les notes décimales avec virgule ou point", () => {
    expect(parseMarkInput("12,5")).toEqual({ ok: true, value: 12.5 });
    expect(parseMarkInput("12.75")).toEqual({ ok: true, value: 12.75 });
    expect(parseMarkInput(" 20 ")).toEqual({ ok: true, value: 20 });
    expect(parseMarkInput("0")).toEqual({ ok: true, value: 0 });
  });
  it("reconnaît ABS, NC et la saisie vide", () => {
    expect(parseMarkInput("abs")).toEqual({ ok: true, value: "ABS" });
    expect(parseMarkInput("NC")).toEqual({ ok: true, value: "NC" });
    expect(parseMarkInput("")).toEqual({ ok: true, value: null });
  });
  it("refuse les valeurs hors barème ou mal formées", () => {
    expect(parseMarkInput("21").ok).toBe(false);
    expect(parseMarkInput("-1").ok).toBe(false);
    expect(parseMarkInput("12,555").ok).toBe(false);
    expect(parseMarkInput("douze").ok).toBe(false);
  });
});

describe("moyennes", () => {
  it("moyenne de matière sur 2 séquences", () => {
    expect(subjectAverage([12, 15])).toEqual({ average: 13.5, incomplete: false, nonClasse: false });
  });
  it("ignore ABS et notes manquantes avec un drapeau", () => {
    expect(subjectAverage([14, "ABS"])).toEqual({ average: 14, incomplete: true, nonClasse: false });
    expect(subjectAverage([null, 9])).toEqual({ average: 9, incomplete: true, nonClasse: false });
    expect(subjectAverage(["ABS", null]).average).toBeNull();
  });
  it("NC sur toutes les séquences = non classé", () => {
    expect(subjectAverage(["NC", "NC"])).toEqual({ average: null, incomplete: true, nonClasse: true });
  });
  it("moyenne générale pondérée par les coefficients, matières sans moyenne exclues", () => {
    const g = generalAverage([
      { average: 12, coefficient: 4 },
      { average: 8, coefficient: 2 },
      { average: null, coefficient: 3 },
    ]);
    // (12×4 + 8×2) / 6 = 64/6 = 10.666…
    expect(g).toEqual({ average: 10.67, totalCoef: 6, totalPoints: 64 });
    expect(generalAverage([{ average: null, coefficient: 2 }]).average).toBeNull();
  });
  it("moyenne annuelle = moyenne des moyennes trimestrielles disponibles", () => {
    expect(annualAverage([10, 12, 14])).toBe(12);
    expect(annualAverage([11, null, 13.5])).toBe(12.25);
    expect(annualAverage([null, null])).toBeNull();
  });
});

describe("rangs avec ex aequo", () => {
  it("classe 1, 2, 2, 4 et ne classe pas les null", () => {
    const r = rankWithTies([
      { key: "a", value: 15 },
      { key: "b", value: 12 },
      { key: "c", value: 12 },
      { key: "d", value: 9 },
      { key: "e", value: null },
    ]);
    expect(r.get("a")).toEqual({ rank: 1, exAequo: false });
    expect(r.get("b")).toEqual({ rank: 2, exAequo: true });
    expect(r.get("c")).toEqual({ rank: 2, exAequo: true });
    expect(r.get("d")).toEqual({ rank: 4, exAequo: false });
    expect(r.has("e")).toBe(false);
  });
  it("compare sur les valeurs arrondies affichées", () => {
    const r = rankWithTies([
      { key: "a", value: 12.004 },
      { key: "b", value: 11.996 },
    ]);
    expect(r.get("a")?.exAequo).toBe(true);
    expect(r.get("b")?.rank).toBe(1);
  });
  it("formate 1er / 1re / ex æquo / NC", () => {
    expect(formatRank({ rank: 1, exAequo: false }, "M")).toBe("1er");
    expect(formatRank({ rank: 1, exAequo: false }, "F")).toBe("1re");
    expect(formatRank({ rank: 3, exAequo: true })).toBe("3e ex æquo");
    expect(formatRank(undefined)).toBe("NC");
  });
});

describe("statistiques de classe et appréciations", () => {
  it("max, min, moyenne, taux de réussite (≥ 10)", () => {
    expect(classStats([8, 10, 12, 14, null])).toEqual({
      count: 4,
      max: 14,
      min: 8,
      average: 11,
      successRate: 75,
      passed: 3,
    });
    expect(classStats([null]).successRate).toBeNull();
  });
  it("appréciations selon les seuils configurables", () => {
    expect(appreciationFor(7.99)).toBe("Faible");
    expect(appreciationFor(8)).toBe("Insuffisant");
    expect(appreciationFor(9.99)).toBe("Insuffisant");
    expect(appreciationFor(10)).toBe("Passable");
    expect(appreciationFor(12.5)).toBe("Assez bien");
    expect(appreciationFor(15)).toBe("Bien");
    expect(appreciationFor(16)).toBe("Très bien");
    expect(appreciationFor(null)).toBe("");
    const custom = [
      { min: 0, label: "Weak" },
      { min: 10, label: "Pass" },
    ];
    expect(appreciationFor(11, custom)).toBe("Pass");
  });
});

describe("bulletin de classe", () => {
  const sequences = defaultSequencePlan();
  const subjects = [
    { subjectId: "math", coefficient: 4 },
    { subjectId: "fra", coefficient: 2 },
  ];
  // marks[student][subject][sequence]
  const marks: Record<string, Record<string, Record<number, MarkValue>>> = {
    ali: { math: { 1: 14, 2: 16, 3: 10, 4: 12 }, fra: { 1: 10, 2: 12, 3: 10, 4: 10 } },
    bea: { math: { 1: 10, 2: 12, 3: 8, 4: 8 }, fra: { 1: 18, 2: 16, 3: 12, 4: 12 } },
    cam: { math: { 1: 12, 2: "ABS", 3: 9, 4: 11 }, fra: { 1: "NC", 2: "NC", 3: 11, 4: 9 } },
    dan: { math: {}, fra: {} },
  };
  const getMark = (s: string, sub: string, n: number) => marks[s]?.[sub]?.[n] ?? null;
  const base = { sequences, studentIds: ["ali", "bea", "cam", "dan"], subjects, getMark };

  it("trimestre 1 : moyennes, coefficients, rangs, NC", () => {
    const report = computeClassReport({ ...base, period: parsePeriod("T1")! });
    const ali = report.students.find((s) => s.studentId === "ali")!;
    // math (14+16)/2 = 15 ×4 = 60 ; fra (10+12)/2 = 11 ×2 = 22 → 82/6 = 13.67
    expect(ali.lines[0].average).toBe(15);
    expect(ali.lines[0].points).toBe(60);
    expect(ali.average).toBe(13.67);
    expect(ali.totalCoef).toBe(6);

    const bea = report.students.find((s) => s.studentId === "bea")!;
    // math 11 ×4 = 44 ; fra 17 ×2 = 34 → 78/6 = 13
    expect(bea.average).toBe(13);

    const cam = report.students.find((s) => s.studentId === "cam")!;
    // math : ABS ignoré → 12 (incomplet) ; français NC → non classé, exclu de la moyenne → 12
    expect(cam.lines[0]).toMatchObject({ average: 12, incomplete: true });
    expect(cam.lines[1]).toMatchObject({ average: null, nonClasse: true });
    expect(cam.lines[1].rank).toBeUndefined();
    expect(cam.average).toBe(12);
    expect(cam.totalCoef).toBe(4);

    const dan = report.students.find((s) => s.studentId === "dan")!;
    expect(dan.average).toBeNull();
    expect(dan.rank).toBeUndefined();

    expect(ali.rank).toEqual({ rank: 1, exAequo: false });
    expect(bea.rank?.rank).toBe(2);
    expect(cam.rank?.rank).toBe(3);
    expect(report.stats).toMatchObject({ count: 3, max: 13.67, min: 12, successRate: 100 });
    expect(report.columnLabels).toEqual(["S1", "S2"]);
  });

  it("séquence seule", () => {
    const report = computeClassReport({ ...base, period: parsePeriod("S2")! });
    const cam = report.students.find((s) => s.studentId === "cam")!;
    expect(cam.lines[0].average).toBeNull(); // ABS
    expect(cam.average).toBeNull(); // NC en français, ABS en maths
    expect(report.columnLabels).toEqual(["S2"]);
  });

  it("ex aequo au rang général", () => {
    const tie = computeClassReport({
      sequences,
      studentIds: ["x", "y", "z"],
      subjects: [{ subjectId: "m", coefficient: 1 }],
      getMark: (s) => ({ x: 12, y: 12, z: 15 })[s] as number,
      period: parsePeriod("S1")!,
    });
    const ranks = Object.fromEntries(tie.students.map((s) => [s.studentId, s.rank]));
    expect(ranks.z).toEqual({ rank: 1, exAequo: false });
    expect(ranks.x).toEqual({ rank: 2, exAequo: true });
    expect(ranks.y).toEqual({ rank: 2, exAequo: true });
  });

  it("bilan annuel = moyenne des moyennes trimestrielles", () => {
    const report = computeClassReport({ ...base, period: parsePeriod("A")! });
    const ali = report.students.find((s) => s.studentId === "ali")!;
    // T1 = 13.67 ; T2 : math 11 ×4 = 44, fra 10 ×2 = 20 → 64/6 = 10.67 ; T3 sans note
    expect(ali.termAverages.map((t) => t.average)).toEqual([13.67, 10.67, null]);
    expect(ali.average).toBe(12.17);
    expect(ali.lines[0].columns.map((c) => c.value)).toEqual([15, 11, null]);
    expect(report.columnLabels).toEqual(["T1", "T2", "T3"]);
  });
});
