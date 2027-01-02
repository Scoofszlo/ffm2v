import type { VmafLog } from "./types";

/**
 * Reads the mean per-frame VMAF from a libvmaf JSON log. The mean is the pooled
 * value libvmaf writes under `pooled_metrics.vmaf.mean`.
 * @param json - The contents of the JSON log written by libvmaf.
 * @returns The mean VMAF score of the compared clip.
 * @throws Will throw an error if the log is not valid JSON or has no finite
 * pooled VMAF mean.
 */
export function parseVmafMean(json: string): number {
  let log: VmafLog;
  try {
    log = JSON.parse(json) as VmafLog;
  } catch (error) {
    throw new Error("VMAF log is not valid JSON.", { cause: error });
  }

  const mean = log.pooled_metrics?.vmaf?.mean;
  if (typeof mean !== "number" || !Number.isFinite(mean)) {
    throw new Error("VMAF log has no pooled VMAF mean.");
  }
  return mean;
}
