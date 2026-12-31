import type { Resolution } from "@/types";

/**
 * Picks the largest resolution (by pixel area). All videos are scaled to this
 * size when merging.
 * @param resolutions - The `[width, height]` of each video.
 * @returns The `[width, height]` with the largest area, or `[0, 0]` if the list
 * is empty.
 */
export function pickHighestResolution(resolutions: Resolution[]): Resolution {
  let highestResolutionArea = 0;
  let highestResolution: Resolution = [0, 0];

  for (const resolution of resolutions) {
    const area = resolution[0] * resolution[1];
    if (area > highestResolutionArea) {
      highestResolutionArea = area;
      highestResolution = resolution;
    }
  }
  return highestResolution;
}

/**
 * Parses the output of an ffprobe `width,height` query.
 * @param output - The raw ffprobe output, such as `1920,1080`.
 * @param videoPath - The video path, used in the error message.
 * @returns The `[width, height]` of the video.
 * @throws Will throw an error if the output is not a valid resolution.
 */
export function parseResolution(output: string, videoPath: string): Resolution {
  const [width, height] = output.split(",").map(Number);
  if (!width || !height || isNaN(width) || isNaN(height)) {
    throw new Error(`Invalid resolution format for '${videoPath}': ${output}`);
  }
  return [width, height];
}

/**
 * Parses the output of an ffprobe `r_frame_rate` query, which is in the
 * `numerator/denominator` form.
 * @param output - The raw ffprobe output, such as `30000/1001`.
 * @param videoPath - The video path, used in the error message.
 * @returns The frame rate in frames per second.
 * @throws Will throw an error if the output is not a valid frame rate.
 */
export function parseFps(output: string, videoPath: string): number {
  const [numerator, denominator] = output.split("/").map(Number);
  if (!numerator || !denominator || isNaN(numerator) || isNaN(denominator)) {
    throw new Error(`Invalid fps format for '${videoPath}': ${output}`);
  }
  return numerator / denominator;
}

/**
 * Picks the highest frame rate. All videos are set to this frame rate when
 * merging.
 * @param fpsValues - The frame rate of each video.
 * @returns The highest frame rate, or `0` if the list is empty.
 */
export function pickMaxFps(fpsValues: number[]): number {
  let maxFps = 0;
  for (const fps of fpsValues) {
    if (fps > maxFps) {
      maxFps = fps;
    }
  }
  return maxFps;
}

/**
 * Parses the output of an ffprobe `format=start_time,duration` query and
 * returns the content length. ffprobe's `duration` runs from time zero, so a
 * container that starts late (a non-zero `start_time`) is longer than its
 * content by that start time. A missing `start_time` (`N/A`) counts as zero.
 * @param output - The raw ffprobe output, such as `5.000000,15.031000`.
 * @param videoPath - The video path, used in the error message.
 * @returns The content length in seconds.
 * @throws Will throw an error if the output does not hold two numbers or the
 * content length is not positive.
 */
export function parseContentDuration(
  output: string,
  videoPath: string,
): number {
  const [startText, durationText] = output.split(",");
  const start =
    startText === "N/A" || startText === undefined ? 0 : parseFloat(startText);
  const end = parseFloat(durationText ?? "");
  const length = end - start;
  if (!Number.isFinite(start) || !Number.isFinite(length) || length <= 0) {
    throw new Error(`Invalid duration format for '${videoPath}': ${output}`);
  }
  return length;
}

/**
 * Checks whether an `ffmpeg -filters` listing includes a filter. Each filter
 * line is `flags name type description`, so the name is the second token.
 * @param output - The raw `ffmpeg -hide_banner -filters` output.
 * @param filterName - The filter to look for, such as `libvmaf`.
 * @returns `true` if a filter line has exactly this name.
 */
export function listsFfmpegFilter(output: string, filterName: string): boolean {
  return output
    .split("\n")
    .some((line) => line.trim().split(/\s+/)[1] === filterName);
}
