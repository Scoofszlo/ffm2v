import { av1Schema } from "@/videoCodecs/av1";
import { h264Schema } from "@/videoCodecs/h264";
import { h265Schema } from "@/videoCodecs/h265";
import * as z from "zod";

const SCALE_REGEX = /^(-2|-1|[1-9][0-9]*):(-2|-1|[1-9][0-9]*)$/;

const videoCodecsSchema = z.discriminatedUnion(
  "videoCodec",
  [h264Schema, h265Schema, av1Schema],
  {
    error: "Invalid video codec. Available options are: h264, h265, av1",
  },
);

const commonOptionsSchema = z.object({
  output: z.string().min(1).nullable(),
  stabilize: z.coerce
    .number()
    .int()
    .min(1, "Stabilization level must be between 1 and 5")
    .max(5, "Stabilization level must be between 1 and 5")
    .nullable()
    .default(null),
  disableAudio: z.boolean().default(false),
  ffmpegPath: z.string().nullable().default(null),
  targetFps: z.coerce
    .number()
    .int()
    .min(1, "Target FPS must be a positive integer")
    .nullable()
    .default(null),
  interpolationMode: z
    .enum(["minterpolate", "video2x"])
    .nullable()
    .default(null),
  fpsMultiplier: z.coerce
    .number()
    .int()
    .min(1, "FPS multiplier must be a positive integer")
    .nullable()
    .default(null),
  vulkanDeviceId: z.coerce
    .number()
    .int()
    .min(0, "Vulkan device ID must be a non-negative integer")
    .nullable()
    .default(null),
  video2xPath: z.string().nullable().default(null),
});

const encodeOptionsSchema = commonOptionsSchema
  .extend({
    input: z
      .string("Input file must be specified")
      .min(1, "Input file must be specified"),
    resolution: z
      .string()
      .nullable()
      .refine((value) => {
        if (value === null) return true;

        const match = value.match(SCALE_REGEX);
        return match !== null;
      }, "Resolution must be in the format 'width:height' (e.g., 1920:1080, -2:1080, 1920:-2)")
      .default(null)
      .transform((value, ctx) => {
        if (value === null) return null;
        const [width, height] = value.split(":").map(Number);

        if (height === undefined || width === undefined) {
          ctx.addIssue({
            code: "custom",
            message: "Height/width is in undefined value.",
          });
          return z.NEVER;
        }

        return { width, height };
      }),
    targetMinVmaf: z.coerce
      .number()
      .min(0, "Target minimum VMAF score must be between 0 and 100")
      .max(100, "Target minimum VMAF score must be between 0 and 100")
      .nullable()
      .default(null),
    samples: z.coerce
      .number()
      .int()
      .min(1, "Samples must be at least 1")
      .nullable()
      .default(null),
    sampleDuration: z.coerce
      .number()
      .int()
      .min(1, "Sample duration must be at least 1 second")
      .nullable()
      .default(null),
    keepRotationMetadata: z.boolean().default(false),
    vf: z.string().nullable().default(null),
  })
  .and(videoCodecsSchema)
  .superRefine((data, ctx) => {
    if (data.input === data.output) {
      ctx.addIssue({
        code: "custom",
        message: "Input and output files cannot be the same.",
        path: ["output"],
      });
    }

    // If CRF and target minimu VMAF is specified, trigger an error
    if (
      data.crf !== null &&
      data.crf !== undefined &&
      data.targetMinVmaf !== null
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "CRF and target minimum VMAF cannot be specified at the same time. Choose only one.",
        path: ["crf", "targetMinVmaf"],
      });
    }

    // If either samples or sample duration is specified but target min VMAF is
    // not specified, trigger an error
    if (
      (data.samples !== null || data.sampleDuration !== null) &&
      data.targetMinVmaf === null
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Target minimum VMAF must be specified when samples or sample duration is specified.",
        path: ["samples", "sampleDuration"],
      });
    }

    // If target min VMAF and interpolation mode is used, trigger an error
    if (data.targetMinVmaf !== null && data.interpolationMode !== null) {
      ctx.addIssue({
        code: "custom",
        message: "Target minimum VMAF cannot be used for  frame interpolation.",
        path: ["targetMinVmaf", "interpolationMode"],
      });
    }

    // If interpolation mode used is minterpolate, then target FPS must be specified
    if (data.interpolationMode === "minterpolate" && !data.targetFps) {
      ctx.addIssue({
        code: "custom",
        message:
          "Target FPS must be specified when using minterpolate filter for frame interpolation.",
        path: ["targetFps"],
      });
    }

    // If interpolation mode used is video2x, then FPS multiplier must be specified
    if (data.interpolationMode === "video2x" && !data.fpsMultiplier) {
      ctx.addIssue({
        code: "custom",
        message:
          "FPS multiplier must be specified when using video2x for frame interpolation.",
        path: ["fpsMultiplier"],
      });
    }

    // video2x does not preserve rotation metadata in its output, so keeping the
    // metadata would leave the video rotated with nothing telling players to
    // rotate it back.
    if (data.interpolationMode === "video2x" && data.keepRotationMetadata) {
      ctx.addIssue({
        code: "custom",
        message:
          "Rotation metadata cannot be kept when using video2x for frame interpolation.",
        path: ["keepRotationMetadata"],
      });
    }
  })
  .transform((data) => {
    // With a target minimum VMAF, the search chooses CRF, so CRF stays unset
    // and the sampling options get their defaults instead.
    if (data.targetMinVmaf !== null) {
      return {
        ...data,
        samples: data.samples ?? 3,
        sampleDuration: data.sampleDuration ?? 5,
      };
    }

    // Without a target, fall back to the default CRF.
    if (data.crf === null || data.crf === undefined) {
      return { ...data, crf: 23 };
    }

    return data;
  });

const mergeOptionsSchema = commonOptionsSchema
  .extend({
    input: z
      .array(
        z
          .string("Input file must be specified")
          .min(1, "Input file must be specified"),
      )
      .min(1),
  })
  .and(videoCodecsSchema)
  .superRefine((data, ctx) => {
    // video2x has no usable default multiplier, so require one here just like
    // the encode schema does.
    if (data.interpolationMode === "video2x" && !data.fpsMultiplier) {
      ctx.addIssue({
        code: "custom",
        message:
          "FPS multiplier must be specified when using video2x for frame interpolation.",
        path: ["fpsMultiplier"],
      });
    }
  })
  .transform((data) => {
    // Merge has no target path, so it always gets the default CRF.
    if (data.crf === null || data.crf === undefined) {
      return { ...data, crf: 23 };
    }

    return data;
  });

const updateOptionsSchema = z.object({
  disableArchive: z.boolean().default(false),
  checkOnly: z.boolean().default(false),
});

const BaseWorkflowSchema = z.object({
  tmpDir: z.string().min(1, "Temporary directory must be specified"),
});

const EncodeSchema = z.object({
  ...BaseWorkflowSchema.shape,
  type: z.literal("encode"),
  options: encodeOptionsSchema,
});

const MergeSchema = z.object({
  ...BaseWorkflowSchema.shape,
  type: z.literal("merge"),
  options: mergeOptionsSchema,
});

const UpdateSchema = z.object({
  ...BaseWorkflowSchema.shape,
  type: z.literal("update"),
  options: updateOptionsSchema,
});

export const WorkflowSchema = z.discriminatedUnion("type", [
  EncodeSchema,
  MergeSchema,
  UpdateSchema,
]);

export type Workflow = z.infer<typeof WorkflowSchema>;
export type EncodeWorkflow = z.infer<typeof EncodeSchema>;
export type EncodeWorkflowOpts = z.infer<typeof encodeOptionsSchema>;
export type MergeWorkflow = z.infer<typeof MergeSchema>;
export type MergeWorkflowOpts = z.infer<typeof mergeOptionsSchema>;
export type UpdateWorkflow = z.infer<typeof UpdateSchema>;
export type UpdateWorkflowOpts = z.infer<typeof updateOptionsSchema>;
