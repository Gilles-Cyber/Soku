import { z } from "zod";

export const createClassSchema = z.object({
  name: z.string().min(2, "Nom trop court"),
  subject: z.string().min(2, "Matière requise"),
});

export const joinClassSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .min(4, "Code invalide")
    .transform((v) => v.toUpperCase()),
});

export const createAnnouncementSchema = z.object({
  body: z.string().min(1, "Le message ne peut pas être vide"),
});

export const createAssignmentSchema = z.object({
  title: z.string().min(2, "Titre trop court"),
  instructions: z.string().min(1, "Consignes requises"),
  dueAt: z.string().datetime().optional().or(z.literal("")),
  pointsPossible: z.coerce.number().int().min(1).max(1000).default(100),
});

export const submitAssignmentSchema = z.object({
  textContent: z.string().min(1, "Votre rendu ne peut pas être vide"),
});

export const gradeSubmissionSchema = z.object({
  score: z.coerce.number().min(0),
  feedback: z.string().optional(),
});
