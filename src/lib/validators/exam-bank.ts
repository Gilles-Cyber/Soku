import { z } from "zod";

export const examUploadSchema = z.object({
  title: z.string().min(2, "Titre trop court"),
  subject: z.string().min(2, "Matière requise"),
  level: z.string().min(1, "Niveau requis"),
  year: z.coerce.number().int().min(1990).max(2100).optional(),
  tags: z.string().optional(),
});
