import * as z from "zod";

/** CRF range and default for H.264 (libx264). */
export const h264CrfRange = { min: 0, max: 51, default: 23 } as const;

export const h264Schema = z.object({
  videoCodec: z.literal("h264"),
  encoder: z.literal("libx264").default("libx264"),
  crf: z.coerce
    .number()
    .int()
    .min(h264CrfRange.min, {
      message: `CRF must be between ${h264CrfRange.min} and ${h264CrfRange.max}`,
    })
    .max(h264CrfRange.max, {
      message: `CRF must be between ${h264CrfRange.min} and ${h264CrfRange.max}`,
    })
    .nullish(),
});
