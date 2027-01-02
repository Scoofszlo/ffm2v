import { parseVmafMean } from "@/algo/crfSearch/vmaf";
import { describe, expect, it } from "vitest";

describe("parseVmafMean", () => {
  it("reads the pooled VMAF mean from a libvmaf log", () => {
    const log = JSON.stringify({
      version: "3.0.0",
      frames: [{ frameNum: 0, metrics: { vmaf: 90.1 } }],
      pooled_metrics: {
        vmaf: { min: 90.8, max: 98.2, mean: 95.127, harmonic_mean: 95.09 },
      },
    });

    expect(parseVmafMean(log)).toBe(95.127);
  });

  it.each([
    { name: "not valid JSON", json: "not json" },
    { name: "missing pooled_metrics", json: JSON.stringify({ frames: [] }) },
    {
      name: "a pooled VMAF with no mean",
      json: JSON.stringify({ pooled_metrics: { vmaf: { min: 1, max: 2 } } }),
    },
    {
      name: "a non-numeric mean",
      json: JSON.stringify({ pooled_metrics: { vmaf: { mean: "95" } } }),
    },
  ])("throws for $name", ({ json }) => {
    expect(() => parseVmafMean(json)).toThrow();
  });
});
