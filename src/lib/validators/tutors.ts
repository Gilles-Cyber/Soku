import { z } from "zod";

export const tutorProfileSchema = z.object({
  bio: z.string().min(10, "Décrivez-vous en quelques phrases (10 caractères min)."),
  subjects: z
    .string()
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.string()).min(1, "Indiquez au moins une matière.")),
  levels: z
    .string()
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.string()).min(1, "Indiquez au moins un niveau.")),
  hourlyRate: z.coerce.number().min(0).max(1000),
  city: z.string().optional(),
  remote: z.boolean().default(true),
});

export const contactTutorSchema = z.object({
  message: z.string().min(10, "Décrivez votre besoin (10 caractères min)."),
});

export const reviewTutorSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().optional(),
});

export const contactStatusSchema = z.object({
  status: z.enum(["ACCEPTED", "DECLINED"]),
});
