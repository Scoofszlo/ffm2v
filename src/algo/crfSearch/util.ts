import { generateVmafFilter } from "@/filtering/filters/vmaf";
import { av1CrfRange } from "@/videoCodecs/av1";
import { h264CrfRange } from "@/videoCodecs/h264";
import { h265CrfRange } from "@/videoCodecs/h265";
import type { FFmpegArgs } from "@/workflow/model/ffmpegArgs";
import type { EncodeWorkflowOpts } from "@/workflow/model/workflow";
import {
  buildFFmpegInputArgs,
  clipWindowArgs,
} from "@/workflow/tasks/encode/util";
import type { SampleClip } from "./types";

/**
 * Returns the CRF range for the codec the user picked.
 * @param videoCodec - The video codec chosen by the user.
 * @returns The minimum and maximum CRF for that codec.
 */
export function getCrfRangeFor(videoCodec: EncodeWorkflowOpts["videoCodec"]) {
  switch (videoCodec) {
    case "h264":
      return h264CrfRange;
    case "h265":
      return h265CrfRange;
    case "av1":
      return av1CrfRange;
  }
}

/**
 * Assembles the FFmpeg arguments for the lossless reference clip used by the
 * CRF search. The clip goes through the same filterchain as the final encode
 * and is written as FFV1 with no audio.
 * @param inputPath - The path to the input video.
 * @param clip - The clip window to extract.
 * @param outputPath - The path to write the lossless clip to.
 * @param args - The encoding arguments, used for rotation handling.
 * @param filterchain - The filterchain to apply, emitted via `-vf`.
 * @returns The FFmpeg arguments, excluding the executable name.
 */
export function generateSampleReferenceCommand(
  inputPath: string,
  clip: SampleClip,
  outputPath: string,
  args: FFmpegArgs,
  filterchain: string,
): string[] {
  return [
    ...clipWindowArgs(clip),
    ...buildFFmpegInputArgs(inputPath, args, filterchain),
    "-c:v",
    "ffv1",
    "-an",
    outputPath,
  ];
}

/**
 * Assembles the FFmpeg arguments for a candidate clip encoded at the CRF in
 * `args`. The input, filterchain, and clip window match the reference, so the
 * only difference is the codec settings. Audio is dropped.
 * @param inputPath - The path to the input video.
 * @param clip - The clip window to extract.
 * @param outputPath - The path to write the encoded clip to.
 * @param args - The encoding arguments, built with the probe CRF.
 * @param filterchain - The filterchain to apply, emitted via `-vf`.
 * @returns The FFmpeg arguments, excluding the executable name.
 */
export function generateSampleCandidateCommand(
  inputPath: string,
  clip: SampleClip,
  outputPath: string,
  args: FFmpegArgs,
  filterchain: string,
): string[] {
  return [
    ...clipWindowArgs(clip),
    ...buildFFmpegInputArgs(inputPath, args, filterchain),
    ...args.encoder,
    ...args.crf,
    "-an",
    outputPath,
  ];
}

/**
 * Assembles the FFmpeg arguments that score a candidate clip against its
 * reference with libvmaf. Output is discarded; the scores go to `logPath`.
 * @param candidatePath - The path to the encoded candidate clip.
 * @param referencePath - The path to the lossless reference clip.
 * @param logPath - The path where libvmaf writes its JSON log.
 * @returns The FFmpeg arguments, excluding the executable name.
 */
export function generateVmafCommand(
  candidatePath: string,
  referencePath: string,
  logPath: string,
): string[] {
  return [
    "-i",
    candidatePath,
    "-i",
    referencePath,
    "-lavfi",
    generateVmafFilter(logPath),
    "-f",
    "null",
    "-",
  ];
}
