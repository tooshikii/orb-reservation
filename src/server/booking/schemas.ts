import { z } from "zod";

/** Instagram handle without "@", lower-case. */
export const instagramHandle = z
  .string()
  .trim()
  .transform((s) => s.replace(/^@+/, "").toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9._]{1,30}$/, "handle"));

export const email = z.string().trim().toLowerCase().pipe(z.email("email"));

/** C3 details form. Used in the browser and again on the server. */
export const detailsSchema = z.discriminatedUnion("contact", [
  z.object({
    contact: z.literal("instagram"),
    name: z.string().trim().min(1, "name").max(100),
    instagramHandle,
    note: z.string().trim().max(500, "note").optional(),
  }),
  z.object({
    contact: z.literal("email"),
    name: z.string().trim().min(1, "name").max(100),
    email,
    reminder: z.boolean().default(false),
    note: z.string().trim().max(500, "note").optional(),
  }),
]);

export type DetailsInput = z.input<typeof detailsSchema>;
export type Details = z.output<typeof detailsSchema>;

export const cancelSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});
