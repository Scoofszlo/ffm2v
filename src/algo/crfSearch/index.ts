import fs from "fs";
import path from "path";
import { createSample, getSamplePlan, scoreSample } from "./sampling";
import type {
  CrfProbe,
  CrfSearchResult,
  TargetCrfOptions,
  TargetCrfResult,
} from "./types";
import { getCrfRangeFor } from "./util";

/**
 * Finds the highest CRF whose score meets the target. The lowest CRF is probed
 * first; if it misses, the target is unreachable. Otherwise the search bisects
 * the range, keeping a low passing CRF and a high failing CRF, and each CRF is
 * scored at most once. The result is the highest passing CRF among all probes,
 * so a non-monotonic score curve still returns the best passing probe.
 * @param options - The search inputs.
 * @param options.min - The lowest CRF to try, inclusive.
 * @param options.max - The highest CRF to try, inclusive.
 * @param options.target - The minimum score that passes, inclusive.
 * @param options.score - Returns the score for a CRF. Called at most once per
 * CRF.
 * @returns The search result, including the probe history.
 * @throws Will throw an error if `min` is greater than `max`.
 */
export function searchCrf({
  min,
  max,
  target,
  score,
}: {
  min: number;
  max: number;
  target: number;
  score: (crf: number) => number;
}): CrfSearchResult {
  if (min > max) {
    throw new Error(`CRF range is empty: min ${min} is above max ${max}.`);
  }

  const scores = new Map<number, number>();
  const probes: CrfProbe[] = [];

  const probe = (crf: number): boolean => {
    let value = scores.get(crf);
    if (value === undefined) {
      value = score(crf);
      scores.set(crf, value);
      probes.push({ crf, score: value, passed: value >= target });
    }
    return value >= target;
  };

  const bestScore = () => Math.max(...probes.map((p) => p.score));

  if (!probe(min)) {
    return {
      crf: null,
      unreachable: true,
      alwaysPasses: false,
      bestScore: bestScore(),
      probes,
    };
  }

  // `low` always passes. `high` is one past `max` at the start, which stands
  // in for a failing CRF without spending a probe on `max`.
  let low = min;
  let high = max + 1;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (probe(mid)) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const highestPassing = Math.max(
    ...probes.filter((p) => p.passed).map((p) => p.crf),
  );

  return {
    crf: highestPassing,
    unreachable: false,
    alwaysPasses: highestPassing === max,
    bestScore: bestScore(),
    probes,
  };
}

/**
 * Chooses the highest CRF whose lowest sample clip meets the VMAF target. The
 * sample plan comes from {@link getSamplePlan}, each clip's reference is written
 * once, and the CRF is then bisected by {@link searchCrf}. Each CRF probe calls
 * `onProbe` with the lowest clip score. Temporary files are removed when the
 * search finishes, whether it succeeds or fails.
 * @param options - The search options for one file.
 * @param onProbe - Called after each CRF probe with the CRF and the lowest
 * clip score for it.
 * @returns The chosen CRF and any warnings.
 * @throws Will throw an error if the file has no readable duration, the sample
 * options are missing, the target is unreachable at the lowest CRF, or an
 * FFmpeg or libvmaf step fails.
 */
export function getBestCrf(
  options: TargetCrfOptions,
  onProbe: (crf: number, score: number) => void,
): TargetCrfResult {
  const { opts, tmpDir, duration } = options;

  // Do validation checks
  if (duration === null) {
    throw new Error(`Duration is unknown for '${options.inputPath}'.`);
  }
  if (
    opts.targetMinVmaf === null ||
    opts.samples === null ||
    opts.sampleDuration === null
  ) {
    throw new Error("Target VMAF search needs a target and sample settings.");
  }

  const samplePlan = getSamplePlan(duration, opts.samples, opts.sampleDuration);
  const warnings = [...samplePlan.warnings];
  const crfRange = getCrfRangeFor(opts.videoCodec);
  const workDir = fs.mkdtempSync(path.join(tmpDir, "target-"));

  try {
    const doneSamples = samplePlan.clips.map((clip, index) =>
      createSample(options, workDir, index, clip),
    );

    const result = searchCrf({
      min: crfRange.min,
      max: crfRange.max,
      target: opts.targetMinVmaf,
      score: (crf) => {
        const lowest = Math.min(
          ...doneSamples.map((sample) =>
            scoreSample(options, workDir, sample, crf),
          ),
        );
        onProbe(crf, lowest);
        return lowest;
      },
    });

    if (result.crf === null) {
      throw new Error(
        `Target minimum VMAF ${opts.targetMinVmaf} cannot be reached: CRF ${crfRange.min} scored ${result.bestScore.toFixed(2)}.`,
      );
    }
    if (result.alwaysPasses) {
      warnings.push(
        `Target still met at CRF ${crfRange.max}, the lowest quality tested. Using CRF ${crfRange.max}.`,
      );
    }
    return { crf: result.crf, warnings };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
