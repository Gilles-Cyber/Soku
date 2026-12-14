import { z } from "zod";
import { normalizeCameroonPhone } from "@/lib/school/phone";

const id = z.string().min(1, "Identifiant requis").max(64);
const optionalText = (max = 200) =>
  z
    .string()
    .trim()
    .max(max, "Texte trop long")
    .optional()
    .transform((v) => (v ? v : undefined));

/** Date "AAAA-MM-JJ" (champ <input type="date">). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Date invalide");

const optionalDate = z
  .union([isoDate, z.literal("")])
  .optional()
  .transform((v) => (v ? v : undefined));

/** Téléphone camerounais facultatif, normalisé en +237XXXXXXXXX. */
export const optionalPhone = z
  .string()
  .trim()
  .max(30)
  .optional()
  .transform((v, ctx) => {
    if (!v) return undefined;
    const n = normalizeCameroonPhone(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: `Numéro camerounais invalide : ${v}` });
      return z.NEVER;
    }
    return n;
  });

// ---------- Structure ----------

export const academicYearSchema = z
  .object({
    name: z.string().trim().regex(/^\d{4}-\d{4}$/, "Format attendu : 2026-2027"),
    startDate: isoDate,
    endDate: isoDate,
    makeActive: z.boolean().default(false),
  })
  .refine((v) => v.startDate < v.endDate, { message: "La fin doit suivre le début", path: ["endDate"] });

export const sequenceUpdateSchema = z.object({
  sequenceId: id,
  name: z.string().trim().min(2).max(60),
  startDate: optionalDate,
  endDate: optionalDate,
});

export const levelSchema = z.object({
  name: z.string().trim().min(1, "Nom requis").max(30),
  order: z.coerce.number().int().min(0).max(100),
  cycle: optionalText(60),
});

export const subjectSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,12}$/, "Code : 2 à 12 lettres/chiffres"),
  group: optionalText(60),
  order: z.coerce.number().int().min(0).max(100).default(0),
});

export const divisionSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(30),
  levelId: id,
  series: optionalText(10),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
  room: optionalText(30),
  headTeacherId: z.string().max(64).optional().transform((v) => (v ? v : undefined)),
});

export const divisionSubjectSchema = z.object({
  divisionId: id,
  subjectId: id,
  coefficient: z.coerce.number().int().min(1, "Coefficient ≥ 1").max(20),
  teacherId: z.string().max(64).optional().transform((v) => (v ? v : undefined)),
});

export const appreciationScaleSchema = z
  .array(z.object({ min: z.coerce.number().min(0).max(20), label: z.string().trim().min(1).max(40) }))
  .min(1)
  .max(12);

export const schoolSettingsSchema = z.object({
  headerLeft: z.string().trim().max(400),
  headerRight: z.string().trim().max(400).optional(),
  phone: optionalPhone,
  email: z.union([z.string().trim().email("Email invalide"), z.literal("")]).optional(),
  city: optionalText(80),
  matriculePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{0,8}$/, "Préfixe : 8 lettres/chiffres maximum"),
  termLabel: z.string().trim().min(2).max(20),
  sequenceLabel: z.string().trim().min(2).max(20),
  appreciationScale: appreciationScaleSchema,
});

// ---------- Élèves ----------

export const guardianSchema = z.object({
  name: z.string().trim().min(2, "Nom du parent requis").max(120),
  relation: z.string().trim().min(2, "Lien requis").max(40),
  phone: optionalPhone,
  whatsapp: optionalPhone,
  email: z.union([z.string().trim().email("Email invalide"), z.literal("")]).optional(),
});

export const studentSchema = z.object({
  lastName: z.string().trim().min(1, "Nom requis").max(80),
  firstNames: z.string().trim().min(1, "Prénom(s) requis").max(120),
  sex: z.enum(["M", "F"], { message: "Sexe requis" }),
  birthDate: optionalDate,
  birthPlace: optionalText(80),
  nationality: z.string().trim().min(2).max(60).default("Camerounaise"),
  status: z.enum(["ACTIF", "SUSPENDU", "EXCLU", "PARTI", "DIPLOME"]).default("ACTIF"),
  notes: optionalText(1000),
});

export const createStudentSchema = studentSchema.extend({
  divisionId: z.string().max(64).optional().transform((v) => (v ? v : undefined)),
  repeating: z.boolean().default(false),
  guardian: guardianSchema.optional(),
});

export const enrollSchema = z.object({
  studentId: id,
  divisionId: id,
  repeating: z.boolean().default(false),
});

export const reenrollSchema = z.object({
  targetYearId: id,
  items: z
    .array(z.object({ studentId: id, divisionId: id, repeating: z.boolean() }))
    .min(1, "Aucun élève sélectionné")
    .max(2000),
});

// ---------- Notes ----------

export const saveMarksSchema = z.object({
  divisionSubjectId: id,
  sequenceId: id,
  entries: z
    .array(z.object({ studentId: id, raw: z.string().max(10) }))
    .min(1)
    .max(300),
});

export const councilSchema = z.object({
  divisionId: id,
  period: z.string().regex(/^(S[1-9]|T[1-9]|A)$/),
  items: z
    .array(
      z.object({
        studentId: id,
        appreciation: z.string().trim().max(300),
        decision: z.enum(["", "ADMIS", "REDOUBLE", "EXCLU", "ADMIS_SOUS_RESERVE"]),
      })
    )
    .max(300),
});

// ---------- Présences / discipline ----------

export const rollCallSchema = z.object({
  divisionId: id,
  date: isoDate,
  session: z.string().trim().min(1).max(40),
  entries: z
    .array(
      z.object({
        studentId: id,
        status: z.enum(["PRESENT", "ABSENT", "RETARD", "EXCUSE"]),
        hours: z.coerce.number().min(0).max(12),
      })
    )
    .max(300),
});

export const justifySchema = z.object({
  recordId: id,
  justification: z.string().trim().min(3, "Motif requis").max(300),
});

export const disciplineSchema = z
  .object({
    studentId: id,
    type: z.enum(["AVERTISSEMENT", "BLAME", "CONSIGNE", "EXCLUSION_TEMPORAIRE", "EXCLUSION_DEFINITIVE"]),
    reason: z.string().trim().min(3, "Motif requis").max(500),
    date: isoDate,
    startDate: optionalDate,
    endDate: optionalDate,
    hours: z.coerce.number().int().min(1).max(100).optional(),
    decidedBy: z.string().trim().min(2, "Décideur requis").max(120),
  })
  .refine((v) => v.type !== "EXCLUSION_TEMPORAIRE" || (v.startDate && v.endDate && v.startDate <= v.endDate), {
    message: "Dates de début et de fin requises pour une exclusion temporaire",
    path: ["endDate"],
  });

// ---------- Emploi du temps ----------

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide (HH:MM)");

export const timetableSlotSchema = z
  .object({
    divisionId: id,
    dayOfWeek: z.coerce.number().int().min(1).max(6),
    startTime: time,
    endTime: time,
    divisionSubjectId: z.string().max(64).optional().transform((v) => (v ? v : undefined)),
    label: optionalText(40),
    room: optionalText(30),
  })
  .refine((v) => v.startTime < v.endTime, { message: "L'heure de fin doit suivre le début", path: ["endTime"] })
  .refine((v) => v.divisionSubjectId || v.label, { message: "Choisissez une matière ou un libellé", path: ["label"] });

// ---------- Finances ----------

const xaf = z.coerce.number().int("Montant entier en FCFA").min(0).max(100_000_000);

export const feeItemSchema = z.object({
  levelId: id,
  type: z.enum(["INSCRIPTION", "APEE", "TRANCHE_1", "TRANCHE_2", "TRANCHE_3", "TENUE", "AUTRE"]),
  label: z.string().trim().min(2).max(60),
  amount: xaf.refine((v) => v > 0, "Montant > 0"),
  dueDate: isoDate,
});

export const discountSchema = z
  .object({
    studentId: id,
    kind: z.enum(["AMOUNT", "PERCENT"]),
    value: z.coerce.number().int().min(1),
    feeItemType: z
      .enum(["", "INSCRIPTION", "APEE", "TRANCHE_1", "TRANCHE_2", "TRANCHE_3", "TENUE", "AUTRE"])
      .transform((v) => (v === "" ? null : v)),
    reason: z.string().trim().min(2, "Motif requis").max(120),
  })
  .refine((v) => v.kind !== "PERCENT" || v.value <= 100, { message: "Pourcentage ≤ 100", path: ["value"] });

export const paymentSchema = z.object({
  studentId: id,
  amount: xaf.refine((v) => v > 0, "Montant > 0"),
  paidAt: isoDate,
  method: z.enum(["ESPECES", "MTN_MOMO", "ORANGE_MONEY", "VIREMENT"]),
  reference: optionalText(60),
  note: optionalText(200),
});

export const voidPaymentSchema = z.object({
  paymentId: id,
  reason: z.string().trim().min(3, "Motif requis").max(200),
});

// ---------- Communication / personnel ----------

export const announcementSchema = z.object({
  title: z.string().trim().min(3, "Titre trop court").max(120),
  body: z.string().trim().min(3, "Message trop court").max(4000),
  divisionId: z.string().max(64).optional().transform((v) => (v ? v : undefined)),
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(120),
  email: z.string().trim().toLowerCase().email("Email invalide"),
  role: z.enum(["TEACHER", "SECRETARY", "ACCOUNTANT", "SCHOOL_ADMIN"]),
  subjects: z.string().trim().max(300).optional(),
});

export const linkParentSchema = z.object({
  guardianId: id,
  email: z.string().trim().toLowerCase().email("Email invalide"),
});

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Mot de passe actuel requis"),
    next: z.string().min(8, "8 caractères minimum").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { message: "Les mots de passe ne correspondent pas", path: ["confirm"] });

export const subscribeSchema = z.object({
  plan: z.enum(["ETABLISSEMENT", "GRAND_ETABLISSEMENT"]),
});
