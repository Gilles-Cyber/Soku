import { describe, expect, it } from "vitest";
import { formatMatricule, isValidMatricule, sanitizeMatriculePrefix } from "@/lib/school/matricule";
import { formatCameroonPhone, normalizeCameroonPhone, whatsappLink } from "@/lib/school/phone";
import { generateToken, isWellFormedToken } from "@/lib/school/tokens";
import { parseFrenchDate, toCsv, validateStudentCsv } from "@/lib/school/csv";
import { findTeacherConflicts } from "@/lib/school/timetable";
import { summarizeAttendance } from "@/lib/school/attendance";
import { checkEnrollmentLimit, effectivePlan, extendExpiry } from "@/lib/billing/plans";

describe("matricules", () => {
  it("préfixe + année + numéro sur 4 chiffres", () => {
    expect(formatMatricule("lds", 2026, 7)).toBe("LDS260007");
    expect(formatMatricule("Lycée-Bilingue", 2027, 1234)).toBe("LYCEEBIL271234");
    expect(formatMatricule("", 2026, 12345)).toBe("2612345");
  });
  it("nettoie le préfixe et refuse un numéro invalide", () => {
    expect(sanitizeMatriculePrefix(" é-ü 9 ")).toBe("EU9");
    expect(() => formatMatricule("A", 2026, 0)).toThrow();
    expect(isValidMatricule("LDS260007")).toBe(true);
    expect(isValidMatricule("ab")).toBe(false);
  });
  it("matricules uniques pour des numéros d'ordre distincts", () => {
    const set = new Set(Array.from({ length: 500 }, (_, i) => formatMatricule("LDS", 2026, i + 1)));
    expect(set.size).toBe(500);
  });
});

describe("téléphones camerounais", () => {
  it.each([
    ["677 12 34 56", "+237677123456"],
    ["677-12-34-56", "+237677123456"],
    ["+237 677123456", "+237677123456"],
    ["00237677123456", "+237677123456"],
    ["237677123456", "+237677123456"],
    ["222 23 45 67", "+237222234567"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeCameroonPhone(input)).toBe(expected);
  });
  it.each(["", "12345", "+33612345678", "577123456", "6771234567", "abc"])("refuse %s", (input) => {
    expect(normalizeCameroonPhone(input)).toBeNull();
  });
  it("formate et construit un lien wa.me", () => {
    expect(formatCameroonPhone("+237677123456")).toBe("+237 6 77 12 34 56");
    expect(whatsappLink("677123456", "Bonjour à vous")).toBe(
      "https://wa.me/237677123456?text=Bonjour%20%C3%A0%20vous"
    );
    expect(whatsappLink("123", "x")).toBeNull();
  });
});

describe("jetons", () => {
  it("32 octets aléatoires en base64url", () => {
    const t = generateToken();
    expect(t).toHaveLength(43);
    expect(isWellFormedToken(t)).toBe(true);
    expect(Buffer.from(t, "base64url")).toHaveLength(32);
    expect(generateToken()).not.toBe(t);
    expect(isWellFormedToken("../etc/passwd")).toBe(false);
  });
});

describe("CSV élèves", () => {
  it("valide les lignes et produit un rapport d'erreurs", () => {
    const csv = [
      "nom;prénoms;sexe;date_naissance;classe;parent_nom;parent_telephone",
      "Mballa;Junior;M;15/03/2012;6e A;M. Mballa;677 12 34 56",
      ";Brenda;F;;6e A;;",
      "Fotso;Laure;X;31/02/2012;;;12",
      '"Ngo Bassa";"Esther; Grâce";F;2013-01-05;;;',
    ].join("\n");
    const { rows, issues } = validateStudentCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      lastName: "MBALLA",
      sex: "M",
      birthDate: "2012-03-15",
      divisionName: "6e A",
      guardian: { phone: "+237677123456", whatsapp: "+237677123456" },
    });
    expect(rows[1].firstNames).toBe("Esther; Grâce");
    expect(issues.map((i) => i.line)).toEqual([3, 4]);
    expect(issues[1].message).toMatch(/sexe invalide/);
    expect(issues[1].message).toMatch(/date de naissance invalide/);
    expect(issues[1].message).toMatch(/téléphone invalide/);
  });
  it("colonnes obligatoires", () => {
    expect(validateStudentCsv("nom;classe\nA;6e").issues[0].message).toMatch(/prenoms/);
  });
  it("dates françaises", () => {
    expect(parseFrenchDate("01/09/2013")).toBe("2013-09-01");
    expect(parseFrenchDate("")).toBeNull();
    expect(parseFrenchDate("2013-13-01")).toBeUndefined();
  });
  it("export : BOM, « ; », neutralisation des formules", () => {
    const out = toCsv([["nom", "note"], ["=HYPERLINK(1)", 'a;"b"']]);
    expect(out.startsWith("﻿")).toBe(true);
    expect(out).toContain("'=HYPERLINK(1)");
    expect(out).toContain('"a;""b"""');
  });
});

describe("emploi du temps", () => {
  const existing = [
    { id: "1", teacherId: "t", dayOfWeek: 1, startTime: "07:30", endTime: "08:25" },
    { id: "2", teacherId: "u", dayOfWeek: 1, startTime: "08:25", endTime: "09:20" },
  ];
  it("détecte un chevauchement pour le même enseignant", () => {
    expect(findTeacherConflicts({ id: "n", teacherId: "t", dayOfWeek: 1, startTime: "08:00", endTime: "09:00" }, existing)).toHaveLength(1);
  });
  it("pas de conflit bord à bord, autre jour ou autre enseignant", () => {
    expect(findTeacherConflicts({ id: "n", teacherId: "t", dayOfWeek: 1, startTime: "08:25", endTime: "09:20" }, existing)).toHaveLength(0);
    expect(findTeacherConflicts({ id: "n", teacherId: "t", dayOfWeek: 2, startTime: "07:30", endTime: "08:25" }, existing)).toHaveLength(0);
    expect(findTeacherConflicts({ id: "n", teacherId: null, dayOfWeek: 1, startTime: "07:30", endTime: "08:25" }, existing)).toHaveLength(0);
  });
});

describe("présences", () => {
  it("heures justifiées / non justifiées / retards", () => {
    expect(
      summarizeAttendance([
        { status: "ABSENT", hours: 4, justified: false },
        { status: "ABSENT", hours: 2, justified: true },
        { status: "EXCUSE", hours: 3, justified: true },
        { status: "RETARD", hours: 1, justified: false },
      ])
    ).toEqual({ justifiedHours: 5, unjustifiedHours: 4, totalHours: 9, lateCount: 1 });
  });
});

describe("offres SaaS", () => {
  const now = new Date("2026-12-14T10:00:00Z");
  it("limite d'élèves selon l'offre", () => {
    expect(checkEnrollmentLimit("DECOUVERTE", null, 60, 1, now)).toMatchObject({ ok: false, limit: 60 });
    expect(checkEnrollmentLimit("DECOUVERTE", null, 59, 1, now)).toEqual({ ok: true });
    const future = new Date("2027-01-01");
    expect(checkEnrollmentLimit("ETABLISSEMENT", future, 599, 1, now)).toEqual({ ok: true });
    expect(checkEnrollmentLimit("ETABLISSEMENT", future, 600, 1, now)).toMatchObject({ ok: false, limit: 600 });
    expect(checkEnrollmentLimit("GRAND_ETABLISSEMENT", future, 5000, 100, now)).toEqual({ ok: true });
  });
  it("une offre payante expirée retombe sur Découverte", () => {
    expect(effectivePlan("ETABLISSEMENT", new Date("2026-12-01"), now)).toBe("DECOUVERTE");
    expect(checkEnrollmentLimit("ETABLISSEMENT", new Date("2026-12-01"), 100, 1, now).ok).toBe(false);
  });
  it("prolongation de 30 jours depuis l'échéance future ou aujourd'hui", () => {
    expect(extendExpiry(new Date("2026-12-20T10:00:00Z"), now).toISOString()).toBe("2027-01-19T10:00:00.000Z");
    expect(extendExpiry(new Date("2026-11-01"), now).toISOString()).toBe("2027-01-13T10:00:00.000Z");
  });
});
