import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().min(2, "Nom trop court"),
  email: z.string().email("Email invalide"),
  password: z.string().min(8, "8 caractères minimum"),
  role: z.enum(["SCHOOL_ADMIN", "TEACHER", "STUDENT", "PARENT", "TUTOR"]),
  schoolName: z.string().min(2).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
