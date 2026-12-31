import type { EncodeWorkflowOpts } from "@/workflow/model/workflow";

export type SampleClip = {
  start: number;
  length: number;
};

export type SamplePlan = {
  clips: SampleClip[];
  warnings: string[];
};

/** A sample clip with its lossless reference already written to disk. */
export type PreparedSample = {
  index: number;
  clip: SampleClip;
  referencePath: string;
  filterchain: string;
};

/** One CRF probe: the CRF tried, the score it got, and whether it passed. */
export type CrfProbe = {
  crf: number;
  score: number;
  passed: boolean;
};

/** The outcome of a CRF search. */
export type CrfSearchResult = {
  /**
   * The highest CRF among the probes that passed, or `null` when none passed.
   */
  crf: number | null;
  /** `true` when even the lowest CRF missed the target. */
  unreachable: boolean;
  /** `true` when the highest CRF passed, so it is the lowest quality tested. */
  alwaysPasses: boolean;
  /** The highest score seen across all probes. */
  bestScore: number;
  /** Every probe in the order it ran. Each CRF is scored at most once. */
  probes: CrfProbe[];
};

/** Inputs for {@link getBestCrf}. */
export type TargetCrfOptions = {
  ffmpegPath: string;
  tmpDir: string;
  inputPath: string;
  duration: number | null;
  opts: EncodeWorkflowOpts;
  buildFilterchain: (transformFilePath: string | null) => string;
};

/** The chosen CRF and any warnings to show the user. */
export type TargetCrfResult = {
  crf: number;
  warnings: string[];
};

/** The part of a libvmaf JSON log this tool reads. */
export type VmafLog = {
  pooled_metrics?: {
    vmaf?: {
      mean?: unknown;
    };
  };
};
