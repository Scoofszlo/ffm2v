import type { EncodeWorkflowOpts, MergeWorkflowOpts } from "./workflow";

/**
 * Derives video2x CLI flag fragments from the validated encode or merge
 * options. Each getter returns the flags to append to the video2x argument
 * array.
 */
export class Video2xArgs {
  opts: EncodeWorkflowOpts | MergeWorkflowOpts;

  constructor(options: EncodeWorkflowOpts | MergeWorkflowOpts) {
    this.opts = options;
  }

  /**
   * video2x encoder flags. `encoder` is the encoder name derived from the
   * user's codec choice, e.g. `libx265` for `h265`.
   */
  get encoder() {
    return ["-c", this.opts.encoder];
  }

  get crf() {
    if (this.opts.crf === null || this.opts.crf === undefined) {
      return [];
    }
    return this.buildExtraEncoderOption("crf", this.opts.crf.toString());
  }

  /**
   * FPS multiplier flags. video2x requires a multiplier, so this throws if
   * none was validated.
   */
  get fpsMultiplier() {
    if (!this.opts.fpsMultiplier) {
      throw new Error(
        "FPS multiplier must be specified when using video2x interpolation.",
      );
    }
    return ["-m", this.opts.fpsMultiplier.toString()];
  }

  /**
   * Vulkan device flags, or an empty array when unset so video2x picks its
   * default device.
   */
  get vulkanDeviceId() {
    if (!this.opts.vulkanDeviceId) {
      // If nothing is specified, we will let video2x choose the default device.
      return [];
    }
    return ["-d", this.opts.vulkanDeviceId.toString()];
  }

  private buildExtraEncoderOption<T>(key: string, value: T): string[] {
    return ["-e", `${key}=${value}`];
  }
}
