import { z } from "zod";

export const updateSchoolSchema = z.object({
  name: z.string().min(2, "Nom trop court"),
  address: z.string().optional(),
});
