import fs from "fs";
import path from "path";
import { FFmpegArgs } from "@/workflow/model/ffmpegArgs";
import { generateStabilizationData } from "@/workflow/stabilization";
import { runCommand } from "@/workflow/util";
import { clipWindowArgs } from "../../workflow/tasks/encode/util";
import type {
  PreparedSample,
  SampleClip,
  SamplePlan,
  TargetCrfOptions,
} from "./types";
import {
  generateSampleCandidateCommand,
  generateSampleReferenceCommand,
  generateVmafCommand,
} from "./util";
import { parseVmafMean } from "./vmaf";

/**
 * Creates an evenly spread, non-overlapping sample clips for a video. The clip
 * length is capped at the video duration, and the count is capped at the
 * number of non-overlapping clips that fit. Each clip is centered in its
 * segment of the timeline. Given the same inputs, the result is the same.
 * @param videoDuration - The video duration in seconds. Must be finite and > 0.
 * @param samples - The requested number of clips. Must be an integer >= 1.
 * @param sampleDuration - The requested clip length in seconds. Must be an
 * integer >= 1.
 * @returns The planned clips and any warnings about clamped values.
 * @throws Will throw an error if the duration, sample count, or sample length
 * is invalid.
 */
export function getSamplePlan(
  videoDuration: number,
  samples: number,
  sampleDuration: number,
): SamplePlan {
  if (!Number.isFinite(videoDuration) || videoDuration <= 0) {
    throw new Error(`Invalid video duration for sampling: ${videoDuration}`);
  }
  if (!Number.isInteger(samples) || samples < 1) {
    throw new Error(
      `Sample count must be an integer of at least 1: ${samples}`,
    );
  }
  if (!Number.isInteger(sampleDuration) || sampleDuration < 1) {
    throw new Error(
      `Sample duration must be an integer of at least 1: ${sampleDuration}`,
    );
  }

  const warnings: string[] = [];

  let requestedSampleDuration = sampleDuration;
  const requestedSamples = samples;

  // If the requested sample duration is longer than the video, clamp it to the
  // video duration and warn the user.
  if (requestedSampleDuration > videoDuration) {
    requestedSampleDuration = videoDuration;
    warnings.push(
      `Sample duration ${sampleDuration}s is longer than the video; using ${videoDuration.toFixed(2)}s.`,
    );
  }

  // If the requested sample count is too high to fit non-overlapping clips of
  // the requested duration, clamp it to the maximum number of clips that fit
  // and warn the user.
  const maxSamplesSupported = Math.floor(
    videoDuration / requestedSampleDuration,
  );
  const samplesToUsed = Math.min(requestedSamples, maxSamplesSupported);
  if (samplesToUsed < requestedSamples) {
    warnings.push(
      `Only ${samplesToUsed} non-overlapping sample(s) of ${requestedSampleDuration.toFixed(2)}s fit in the video; using ${samplesToUsed} instead of ${requestedSamples}.`,
    );
  }

  // Divide the video into equal segments
  const segment = videoDuration / samplesToUsed;
  const clips = Array.from({ length: samplesToUsed }, (_, index) => {
    const centered = index * segment + (segment - requestedSampleDuration) / 2;
    const start = Math.min(
      Math.max(centered, 0),
      videoDuration - requestedSampleDuration,
    );
    return { start, length: requestedSampleDuration };
  });

  return { clips, warnings };
}

/**
 * Writes the lossless reference for one sample clip. With stabilization, the
 * clip gets its own detection pass, so the transform frame indices match the
 * clip rather than the full video.
 * @param options - The shared search options for the file.
 * @param workDir - The directory for this file's temporary files.
 * @param index - The clip's position in the sample plan.
 * @param clip - The clip window to extract.
 * @returns The prepared sample with its reference path and filterchain.
 */
export function createSample(
  options: TargetCrfOptions,
  workDir: string,
  index: number,
  clip: SampleClip,
): PreparedSample {
  const { ffmpegPath, opts, inputPath, buildFilterchain } = options;

  let transformFilePath: string | null = null;
  if (opts.stabilize) {
    transformFilePath = generateStabilizationData(
      ffmpegPath,
      workDir,
      inputPath,
      opts.stabilize,
      `clip-${index}.trf`,
      clipWindowArgs(clip),
    );
  }

  const filterchain = buildFilterchain(transformFilePath);
  const referencePath = path.join(workDir, `reference-${index}.mkv`);
  runCommand(
    ffmpegPath,
    generateSampleReferenceCommand(
      inputPath,
      clip,
      referencePath,
      new FFmpegArgs(opts),
      filterchain,
    ),
  );

  return { index, clip, referencePath, filterchain };
}

/**
 * Scores one sample clip at a CRF: encodes the candidate, compares it with the
 * reference through libvmaf, and reads the mean VMAF from the JSON log. The
 * candidate file is removed afterwards to save disk space.
 * @param options - The shared search options for the file.
 * @param workDir - The directory for this file's temporary files.
 * @param sample - The prepared sample to score.
 * @param crf - The CRF to encode the candidate with.
 * @returns The mean VMAF of the candidate clip.
 */
export function scoreSample(
  options: TargetCrfOptions,
  workDir: string,
  sample: PreparedSample,
  crf: number,
): number {
  const { ffmpegPath, opts, inputPath } = options;
  const candidatePath = path.join(
    workDir,
    `candidate-${sample.index}-crf${crf}.mkv`,
  );
  const logPath = path.join(workDir, `vmaf-${sample.index}-crf${crf}.json`);

  runCommand(
    ffmpegPath,
    generateSampleCandidateCommand(
      inputPath,
      sample.clip,
      candidatePath,
      new FFmpegArgs({ ...opts, crf }),
      sample.filterchain,
    ),
  );
  runCommand(
    ffmpegPath,
    generateVmafCommand(candidatePath, sample.referencePath, logPath),
  );

  const score = parseVmafMean(fs.readFileSync(logPath, "utf-8"));
  fs.rmSync(candidatePath, { force: true });
  return score;
}
