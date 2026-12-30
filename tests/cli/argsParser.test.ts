import { describe, expect, it } from "vitest";
import { ArgsParser } from "../../src/cli/argsParser";

const parseArgs = (args: string[]) => {
  return new ArgsParser().parseArgs(["node", "ffm2v", ...args]);
};

describe("ArgsParser", () => {
  it("parses encode input without workflow defaults", () => {
    expect(parseArgs(["encode", "--input", "video.mp4"])).toEqual({
      type: "encode",
      options: {
        input: "video.mp4",
        output: null,
        videoCodec: "h265",
        crf: null,
        resolution: null,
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

  it("parses encode option values without applying workflow validation", () => {
    expect(
      parseArgs([
        "encode",
        "-i",
        "video.mp4",
        "-o",
        "encoded",
        "--vc",
        "h264",
        "--crf",
        "99",
        "--resolution",
        "invalid-resolution",
        "--vfilter",
        "crop=640:360:100:50,fps=30",
        "--disable-audio",
      ]),
    ).toEqual({
      type: "encode",
      options: {
        input: "video.mp4",
        output: "encoded",
        videoCodec: "h264",
        crf: "99",
        resolution: "invalid-resolution",
        disableAudio: true,
        vf: "crop=640:360:100:50,fps=30",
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

  it("parses the --vf alias for the custom video filter", () => {
    expect(parseArgs(["encode", "-i", "video.mp4", "--vf", "fps=30"])).toEqual({
      type: "encode",
      options: expect.objectContaining({ vf: "fps=30" }),
    });
  });

  it("parses multiple merge inputs and its supported common options", () => {
    expect(
      parseArgs([
        "merge",
        "-i",
        "first.mp4",
        "second.mp4",
        "--output",
        "merged",
        "--video-codec",
        "h265",
        "--crf",
        "51",
        "--disable-audio",
      ]),
    ).toEqual({
      type: "merge",
      options: {
        input: ["first.mp4", "second.mp4"],
        output: "merged",
        videoCodec: "h265",
        crf: "51",
        disableAudio: true,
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

  it.each([
    { args: [], expected: { disableArchive: false, checkOnly: false } },
    {
      args: ["--disable-archive"],
      expected: { disableArchive: true, checkOnly: false },
    },
    { args: ["-c"], expected: { disableArchive: false, checkOnly: true } },
    {
      args: ["--disable-archive", "--check-only"],
      expected: { disableArchive: true, checkOnly: true },
    },
  ])("parses update-ffmpeg $args", ({ args, expected }) => {
    expect(parseArgs(["update-ffmpeg", ...args])).toEqual({
      type: "update",
      options: expected,
    });
  });
});
