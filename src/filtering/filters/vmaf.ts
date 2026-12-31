import { escapeFilterPath } from "./util";

/**
 * Pixel format both sides are converted to before libvmaf compares them. A
 * 10-bit source is reduced to 8-bit on both sides, so the score always uses
 * this format.
 */
export const VMAF_PIXEL_FORMAT = "yuv420p";

/**
 * Builds the libvmaf filter graph that compares two clips. Input 0 is the
 * candidate and input 1 is the reference. Both sides are converted to
 * {@link VMAF_PIXEL_FORMAT} and have their timestamps reset to start at zero,
 * so frame pairs line up. Per-frame scores are written as JSON to `logPath`.
 * @param logPath - The path of the JSON log libvmaf writes.
 * @returns The filtergraph, for use with `-lavfi`.
 */
export function generateVmafFilter(logPath: string): string {
  const candidate = `[0:v]format=${VMAF_PIXEL_FORMAT},setpts=PTS-STARTPTS[dist]`;
  const reference = `[1:v]format=${VMAF_PIXEL_FORMAT},setpts=PTS-STARTPTS[ref]`;
  const compare = `[dist][ref]libvmaf=log_fmt=json:log_path=${escapeFilterPath(logPath)}`;
  return [candidate, reference, compare].join(";");
}
