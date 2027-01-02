import { Command, Option } from "commander";
import {
  commonEncodingOpts,
  commonGeneralOpts,
  commonInterpolationOpts,
} from "./common";

const generalOpts = [
  () => new Option("-i, --input <file>", "Input video file"),
  ...commonGeneralOpts,
] as const;

const encodingOpts = [
  () =>
    new Option(
      "--resolution <width:height>",
      "Output video resolution (e.g., 1920:1080)",
    ).default(null),
  ...commonEncodingOpts,
  () =>
    new Option(
      "--target-min-vmaf <number>",
      "Target minimum VMAF score for the output video",
    ).default(null),
  () =>
    new Option(
      "--samples <number>",
      "Number of samples to use for VMAF calculation",
    ).default(null),
  () =>
    new Option(
      "--sample-duration <seconds>",
      "Duration of each sample for VMAF calculation",
    ).default(null),
  () =>
    new Option(
      "--vfilter, --vf <filter>",
      "Custom video filter(s) appended to FFmpeg's -vf chain, after the built-in stabilization, minterpolate, and --resolution filters (e.g., crop=640:360:100:50,fps=30)",
    ).default(null),
  () =>
    new Option(
      "--keep-rotation-metadata",
      "Keep the input video's rotation metadata instead of baking rotation into the pixels",
    ).default(false),
] as const;

const withEncodingOpts = (cmd: Command) => {
  generalOpts.forEach((opt) =>
    cmd.addOption(opt().helpGroup("General Options:")),
  );
  encodingOpts.forEach((opt) =>
    cmd.addOption(opt().helpGroup("Encoding Options:")),
  );
  commonInterpolationOpts.forEach((opt) =>
    cmd.addOption(opt().helpGroup("Interpolation Options:")),
  );
  return cmd;
};

/**
 * Creates the `encode` command with its general and encoding options.
 *
 * @param cmd - Program or parent command to attach the command to.
 * @returns The configured `encode` command.
 */
export const createEncodeCommand = (cmd: Command) => {
  return withEncodingOpts(
    cmd.command("encode").description("Encode a video file"),
  );
};
