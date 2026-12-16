import { z } from "zod";
import { DOCUMENT_CATEGORIES } from "./categories";

export const documentMetaSchema = z.object({
  vehicleId: z.uuid(),
  category: z.enum(DOCUMENT_CATEGORIES),
  title: z.string().trim().max(120).default(""),
  documentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .or(z.literal("").transform(() => null))
    .default(null),
});
