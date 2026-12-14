/**
 * CSV élèves — fonctions pures (lecture tolérante, validation ligne par ligne, export).
 * Séparateur détecté automatiquement (« ; » d'Excel en français, ou « , »).
 */
import { normalizeCameroonPhone } from "@/lib/school/phone";
import { isValidMatricule } from "@/lib/school/matricule";

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (inQuotes) {
      if (c === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  // Neutralise les formules (injection CSV dans Excel).
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV « ; » avec BOM UTF-8 (ouverture directe dans Excel en français). */
export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n";
}

export const STUDENT_CSV_COLUMNS = [
  "matricule",
  "nom",
  "prenoms",
  "sexe",
  "date_naissance",
  "lieu_naissance",
  "nationalite",
  "redoublant",
  "classe",
  "parent_nom",
  "parent_lien",
  "parent_telephone",
  "parent_whatsapp",
] as const;

export type StudentCsvRow = {
  line: number;
  matricule: string | null;
  lastName: string;
  firstNames: string;
  sex: "M" | "F";
  birthDate: string | null;
  birthPlace: string | null;
  nationality: string;
  repeating: boolean;
  divisionName: string | null;
  guardian: { name: string; relation: string; phone: string | null; whatsapp: string | null } | null;
};

export type CsvIssue = { line: number; message: string };

function normalizeHeader(h: string) {
  return h
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s-]+/g, "_");
}

const HEADER_ALIASES: Record<string, (typeof STUDENT_CSV_COLUMNS)[number]> = {
  prenom: "prenoms",
  prenoms: "prenoms",
  nom: "nom",
  sexe: "sexe",
  genre: "sexe",
  date_de_naissance: "date_naissance",
  date_naissance: "date_naissance",
  ne_le: "date_naissance",
  lieu_de_naissance: "lieu_naissance",
  lieu_naissance: "lieu_naissance",
  nationalite: "nationalite",
  redoublant: "redoublant",
  classe: "classe",
  matricule: "matricule",
  parent: "parent_nom",
  parent_nom: "parent_nom",
  parent_lien: "parent_lien",
  lien: "parent_lien",
  parent_telephone: "parent_telephone",
  telephone: "parent_telephone",
  parent_whatsapp: "parent_whatsapp",
  whatsapp: "parent_whatsapp",
};

/** "15/03/2012" ou "2012-03-15" → "2012-03-15" ; null si vide ; undefined si invalide. */
export function parseFrenchDate(v: string): string | null | undefined {
  const s = v.trim();
  if (!s) return null;
  let y: number, m: number, d: number;
  let match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (match) {
    d = Number(match[1]);
    m = Number(match[2]);
    y = Number(match[3]);
  } else {
    match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!match) return undefined;
    y = Number(match[1]);
    m = Number(match[2]);
    d = Number(match[3]);
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return undefined;
  if (y < 1950 || y > 2030) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Valide chaque ligne et renvoie les lignes valides + le rapport d'erreurs. */
export function validateStudentCsv(text: string): { rows: StudentCsvRow[]; issues: CsvIssue[] } {
  const table = parseCsv(text);
  const issues: CsvIssue[] = [];
  if (table.length < 2) return { rows: [], issues: [{ line: 1, message: "Fichier vide ou sans ligne de données." }] };

  const header = table[0].map((h) => HEADER_ALIASES[normalizeHeader(h)] ?? null);
  for (const required of ["nom", "prenoms", "sexe"] as const) {
    if (!header.includes(required)) issues.push({ line: 1, message: `Colonne obligatoire manquante : ${required}` });
  }
  if (issues.length) return { rows: [], issues };
  if (table.length - 1 > 2000) return { rows: [], issues: [{ line: 1, message: "2000 lignes maximum par import." }] };

  const rows: StudentCsvRow[] = [];
  const seenMatricules = new Set<string>();
  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const get = (col: (typeof STUDENT_CSV_COLUMNS)[number]) => {
      const i = header.indexOf(col);
      return i >= 0 ? (cells[i] ?? "").trim() : "";
    };
    const errors: string[] = [];
    const lastName = get("nom");
    const firstNames = get("prenoms");
    if (!lastName) errors.push("nom manquant");
    if (!firstNames) errors.push("prénoms manquants");
    if (lastName.length > 80 || firstNames.length > 120) errors.push("nom ou prénoms trop longs");
    const sexRaw = get("sexe").toUpperCase();
    const sex = sexRaw.startsWith("M") || sexRaw === "G" ? "M" : sexRaw.startsWith("F") ? "F" : null;
    if (!sex) errors.push(`sexe invalide « ${get("sexe")} » (M ou F)`);
    const birthDate = parseFrenchDate(get("date_naissance"));
    if (birthDate === undefined) errors.push(`date de naissance invalide « ${get("date_naissance")} »`);
    const matriculeRaw = get("matricule").toUpperCase();
    if (matriculeRaw && !isValidMatricule(matriculeRaw)) errors.push(`matricule invalide « ${matriculeRaw} »`);
    if (matriculeRaw && seenMatricules.has(matriculeRaw)) errors.push(`matricule en double dans le fichier`);
    if (matriculeRaw) seenMatricules.add(matriculeRaw);

    const parentName = get("parent_nom");
    const phoneRaw = get("parent_telephone");
    const waRaw = get("parent_whatsapp");
    const phone = phoneRaw ? normalizeCameroonPhone(phoneRaw) : null;
    const whatsapp = waRaw ? normalizeCameroonPhone(waRaw) : phone;
    if (phoneRaw && !phone) errors.push(`téléphone invalide « ${phoneRaw} »`);
    if (waRaw && !whatsapp) errors.push(`WhatsApp invalide « ${waRaw} »`);

    if (errors.length) {
      issues.push({ line, message: errors.join(" ; ") });
      return;
    }
    const redo = get("redoublant").toLowerCase();
    rows.push({
      line,
      matricule: matriculeRaw || null,
      lastName: lastName.toUpperCase(),
      firstNames,
      sex: sex!,
      birthDate: birthDate ?? null,
      birthPlace: get("lieu_naissance") || null,
      nationality: get("nationalite") || "Camerounaise",
      repeating: ["oui", "o", "1", "x", "yes", "r"].includes(redo),
      divisionName: get("classe") || null,
      guardian: parentName
        ? { name: parentName, relation: get("parent_lien") || "Parent", phone, whatsapp }
        : null,
    });
  });
  return { rows, issues };
}
