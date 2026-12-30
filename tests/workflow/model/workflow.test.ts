import { describe, expect, it } from "vitest";
import { WorkflowSchema } from "../../../src/workflow/model/workflow";

// tmpDir is created at runtime by the CLI entry, so tests pass a fixed string
// instead of touching the filesystem.
const TEST_TMP_DIR = "ffm2v-test-tmp";

const parseWorkflow = (workflow: Record<string, unknown>) =>
  WorkflowSchema.parse({ tmpDir: TEST_TMP_DIR, ...workflow });

describe("WorkflowSchema", () => {
  describe("tmpDir", () => {
    it("rejects an empty tmpDir", () => {
      expect(() =>
        WorkflowSchema.parse({
          tmpDir: "",
          type: "update",
          options: {},
        }),
      ).toThrow("Temporary directory must be specified");
    });
  });

  describe("encode", () => {
    it("applies defaults and normalizes valid option values", () => {
      expect(
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            crf: "0",
            resolution: "1920:1080",
          },
        }),
      ).toEqual({
        tmpDir: TEST_TMP_DIR,
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          videoCodec: "h265",
          encoder: "libx265",
          crf: 0,
          resolution: { width: 1920, height: 1080 },
          disableAudio: false,
          vf: null,
          keepRotationMetadata: false,
          interpolationMode: null,
          targetFps: null,
          fpsMultiplier: null,
          vulkanDeviceId: null,
          video2xPath: null,
          stabilize: null,
          ffmpegPath: null,
          targetMinVmaf: null,
          samples: null,
          sampleDuration: null,
        },
      });
    });

    it.each([
      { keepRotationMetadata: true, expected: true },
      { keepRotationMetadata: false, expected: false },
    ])(
      "accepts the keepRotationMetadata option $keepRotationMetadata",
      ({ keepRotationMetadata, expected }) => {
        const workflow = parseWorkflow({
          type: "encode",
          options: { input: "video.mp4", output: null, keepRotationMetadata },
        });

        if (workflow.type !== "encode") {
          throw new Error("Expected the encode workflow");
        }

        expect(workflow.options.keepRotationMetadata).toEqual(expected);
      },
    );

    it.each([
      { resolution: "-2:1080", expected: { width: -2, height: 1080 } },
      { resolution: "1920:-2", expected: { width: 1920, height: -2 } },
      { resolution: "-1:1080", expected: { width: -1, height: 1080 } },
      { resolution: "1920:-1", expected: { width: 1920, height: -1 } },
      { resolution: "1920:1080", expected: { width: 1920, height: 1080 } },
    ])("accepts the resolution $resolution", ({ resolution, expected }) => {
      const workflow = parseWorkflow({
        type: "encode",
        options: { input: "video.mp4", output: null, resolution },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.resolution).toEqual(expected);
    });

    it.each(["-1", "52", "12.5", "not-a-number"])(
      "rejects the invalid CRF value %s",
      (crf) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: { input: "video.mp4", output: null, crf },
          }),
        ).toThrow();
      },
    );

    it.each(["libx264", "libx265", "hevc"])(
      "rejects the unsupported codec %s",
      (videoCodec) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: { input: "video.mp4", output: null, videoCodec },
          }),
        ).toThrow();
      },
    );

    it.each([
      { videoCodec: "h264", encoder: "libx264" },
      { videoCodec: "h265", encoder: "libx265" },
      { videoCodec: "av1", encoder: "libsvtav1" },
    ])(
      "maps the $videoCodec codec to the $encoder encoder",
      ({ videoCodec, encoder }) => {
        const workflow = parseWorkflow({
          type: "encode",
          options: { input: "video.mp4", output: null, videoCodec },
        });

        if (workflow.type !== "encode") {
          throw new Error("Expected the encode workflow");
        }

        expect(workflow.options.encoder).toEqual(encoder);
      },
    );

    it.each(["1920x1080", "0:1080", "1920:0", "-3:1080"])(
      "rejects the invalid resolution %s",
      (resolution) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: { input: "video.mp4", output: null, resolution },
          }),
        ).toThrow();
      },
    );

    it("rejects an output that is the same as the input", () => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: { input: "video.mp4", output: "video.mp4" },
        }),
      ).toThrow("Input and output files cannot be the same.");
    });

    it("requires a target FPS when using minterpolate", () => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            interpolationMode: "minterpolate",
          },
        }),
      ).toThrow(
        "Target FPS must be specified when using minterpolate filter for frame interpolation.",
      );
    });

    it("requires an FPS multiplier when using video2x", () => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            interpolationMode: "video2x",
          },
        }),
      ).toThrow(
        "FPS multiplier must be specified when using video2x for frame interpolation.",
      );
    });

    it("accepts av1 with video2x interpolation", () => {
      const workflow = parseWorkflow({
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          videoCodec: "av1",
          interpolationMode: "video2x",
          fpsMultiplier: 2,
        },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.encoder).toEqual("libsvtav1");
    });

    it("keeps a custom video filter string as provided", () => {
      const workflow = parseWorkflow({
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          vf: "crop=640:360:100:50,fps=30",
        },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.vf).toEqual("crop=640:360:100:50,fps=30");
    });

    it("rejects keepRotationMetadata with video2x interpolation", () => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            interpolationMode: "video2x",
            fpsMultiplier: 2,
            keepRotationMetadata: true,
          },
        }),
      ).toThrow(
        "Rotation metadata cannot be kept when using video2x for frame interpolation.",
      );
    });

    it.each([null, undefined])(
      "applies the default CRF of 23 when CRF is %s and no target is given",
      (crf) => {
        const workflow = parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            crf,
            targetMinVmaf: null,
          },
        });

        if (workflow.type !== "encode") {
          throw new Error("Expected the encode workflow");
        }

        expect(workflow.options.crf).toEqual(23);
      },
    );

    it("leaves CRF unset when a target minimum VMAF is given", () => {
      const workflow = parseWorkflow({
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          crf: null,
          targetMinVmaf: "95",
        },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.crf).toBeNull();
    });

    it.each(["0", "95", "95.5", "100"])(
      "accepts the target minimum VMAF %s",
      (targetMinVmaf) => {
        const workflow = parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            crf: null,
            targetMinVmaf,
          },
        });

        if (workflow.type !== "encode") {
          throw new Error("Expected the encode workflow");
        }

        expect(workflow.options.targetMinVmaf).toEqual(Number(targetMinVmaf));
      },
    );

    it.each(["-1", "100.5", "101", "not-a-number"])(
      "rejects the target minimum VMAF %s",
      (targetMinVmaf) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: {
              input: "video.mp4",
              output: null,
              crf: null,
              targetMinVmaf,
            },
          }),
        ).toThrow();
      },
    );

    it("rejects CRF together with a target minimum VMAF", () => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            crf: "18",
            targetMinVmaf: "95",
          },
        }),
      ).toThrow(
        "CRF and target minimum VMAF cannot be specified at the same time. Choose only one.",
      );
    });

    it.each([{ samples: "3" }, { sampleDuration: "5" }])(
      "rejects sampling options without a target: %o",
      (sampling) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: {
              input: "video.mp4",
              output: null,
              crf: null,
              targetMinVmaf: null,
              ...sampling,
            },
          }),
        ).toThrow(
          "Target minimum VMAF must be specified when samples or sample duration is specified.",
        );
      },
    );

    it.each([
      { samples: "0" },
      { samples: "2.5" },
      { sampleDuration: "0" },
      { sampleDuration: "2.5" },
    ])("rejects the invalid sampling option %o", (sampling) => {
      expect(() =>
        parseWorkflow({
          type: "encode",
          options: {
            input: "video.mp4",
            output: null,
            crf: null,
            targetMinVmaf: "95",
            ...sampling,
          },
        }),
      ).toThrow();
    });

    it("passes samples and sample duration through when a target is given", () => {
      const workflow = parseWorkflow({
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          crf: null,
          targetMinVmaf: "95",
          samples: "4",
          sampleDuration: "10",
        },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.samples).toEqual(4);
      expect(workflow.options.sampleDuration).toEqual(10);
    });

    it("applies default sampling options when only a target is given", () => {
      const workflow = parseWorkflow({
        type: "encode",
        options: {
          input: "video.mp4",
          output: null,
          crf: null,
          targetMinVmaf: "95",
        },
      });

      if (workflow.type !== "encode") {
        throw new Error("Expected the encode workflow");
      }

      expect(workflow.options.samples).toEqual(3);
      expect(workflow.options.sampleDuration).toEqual(5);
    });

    it.each(["video2x", "minterpolate"])(
      "rejects a target minimum VMAF with %s interpolation",
      (interpolationMode) => {
        expect(() =>
          parseWorkflow({
            type: "encode",
            options: {
              input: "video.mp4",
              output: null,
              crf: null,
              targetMinVmaf: "95",
              interpolationMode,
              fpsMultiplier: 2,
              targetFps: 60,
            },
          }),
        ).toThrow("Target minimum VMAF cannot be used");
      },
    );
  });

  describe("merge", () => {
    it("accepts multiple inputs and applies common-option defaults", () => {
      expect(
        parseWorkflow({
          type: "merge",
          options: { input: ["first.mp4", "second.mp4"], output: null },
        }),
      ).toEqual({
        tmpDir: TEST_TMP_DIR,
        type: "merge",
        options: {
          input: ["first.mp4", "second.mp4"],
          output: null,
          videoCodec: "h265",
          encoder: "libx265",
          crf: 23,
          disableAudio: false,
          stabilize: null,
          ffmpegPath: null,
          interpolationMode: null,
          targetFps: null,
          fpsMultiplier: null,
          vulkanDeviceId: null,
          video2xPath: null,
        },
      });
    });

    it("requires an FPS multiplier when using video2x", () => {
      expect(() =>
        parseWorkflow({
          type: "merge",
          options: {
            input: ["first.mp4", "second.mp4"],
            output: null,
            interpolationMode: "video2x",
          },
        }),
      ).toThrow(
        "FPS multiplier must be specified when using video2x for frame interpolation.",
      );
    });

    it("accepts av1 with video2x interpolation", () => {
      const workflow = parseWorkflow({
        type: "merge",
        options: {
          input: ["first.mp4", "second.mp4"],
          output: null,
          videoCodec: "av1",
          interpolationMode: "video2x",
          fpsMultiplier: 2,
        },
      });

      if (workflow.type !== "merge") {
        throw new Error("Expected the merge workflow");
      }

      expect(workflow.options.encoder).toEqual("libsvtav1");
    });
  });

  describe("update", () => {
    it("applies defaults for update options", () => {
      expect(parseWorkflow({ type: "update", options: {} })).toEqual({
        tmpDir: TEST_TMP_DIR,
        type: "update",
        options: { disableArchive: false, checkOnly: false },
      });
    });

    it("accepts both update flags", () => {
      expect(
        parseWorkflow({
          type: "update",
          options: { disableArchive: true, checkOnly: true },
        }),
      ).toEqual({
        tmpDir: TEST_TMP_DIR,
        type: "update",
        options: { disableArchive: true, checkOnly: true },
      });
    });
  });
});
