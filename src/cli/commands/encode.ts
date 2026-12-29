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
      "--vfilter, --vf <filter>",
      "Custom video filter/s to apply. If you use stabilization or minterpolate filters, they will be applied first before your custom filters (e.g., crop=640:360:100:50,fps=30)",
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
