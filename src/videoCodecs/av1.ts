import * as z from "zod";

/** CRF range and default for AV1 (libsvtav1). */
export const av1CrfRange = { min: 1, max: 63, default: 23 } as const;

export const av1Schema = z.object({
  videoCodec: z.literal("av1"),
  encoder: z.literal("libsvtav1").default("libsvtav1"),
  crf: z.coerce
    .number()
    .int()
    .min(av1CrfRange.min, {
      message: `CRF must be between ${av1CrfRange.min} and ${av1CrfRange.max}`,
    })
    .max(av1CrfRange.max, {
      message: `CRF must be between ${av1CrfRange.min} and ${av1CrfRange.max}`,
    })
    .nullish(),
});
