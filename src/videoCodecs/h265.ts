import * as z from "zod";

/** CRF range and default for H.265 (libx265). */
export const h265CrfRange = { min: 0, max: 51, default: 23 } as const;

export const h265Schema = z.object({
  // H.265 is the default codec, so an omitted `videoCodec` resolves to this
  // branch of the discriminated union.
  videoCodec: z.literal("h265").default("h265"),
  encoder: z.literal("libx265").default("libx265"),
  crf: z.coerce
    .number()
    .int()
    .min(h265CrfRange.min, {
      message: `CRF must be between ${h265CrfRange.min} and ${h265CrfRange.max}`,
    })
    .max(h265CrfRange.max, {
      message: `CRF must be between ${h265CrfRange.min} and ${h265CrfRange.max}`,
    })
    .nullish(),
});
