import { searchCrf } from "@/algo/crfSearch";
import { describe, expect, it } from "vitest";

const target = 95;

/** Builds a scorer from a function and records every CRF it is asked for. */
const recordingScorer = (scoreOf: (crf: number) => number) => {
  const asked: number[] = [];
  const score = (crf: number) => {
    asked.push(crf);
    return scoreOf(crf);
  };
  return { score, asked };
};

describe("searchCrf", () => {
  it("returns the highest passing CRF for a monotonic curve", () => {
    // Scores fall as CRF rises: CRF 0-30 pass, 31+ fail.
    const { score } = recordingScorer((crf) => 100 - crf * 0.5);

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.crf).toBe(10);
    expect(result.unreachable).toBe(false);
    expect(result.alwaysPasses).toBe(false);
  });

  it.each([
    { name: "a single fitting CRF", min: 20, max: 20, scoreOf: () => 99 },
    {
      name: "a range where every CRF passes",
      min: 0,
      max: 5,
      scoreOf: () => target,
    },
  ])("passes through a $name", ({ min, max, scoreOf }) => {
    const { score } = recordingScorer(scoreOf);

    const result = searchCrf({ min, max, target, score });

    expect(result.crf).toBe(max);
    expect(result.alwaysPasses).toBe(true);
  });

  it("reports unreachable when even the lowest CRF misses the target", () => {
    const { score, asked } = recordingScorer(() => 80);

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.crf).toBeNull();
    expect(result.unreachable).toBe(true);
    expect(result.alwaysPasses).toBe(false);
    expect(result.bestScore).toBe(80);
    expect(asked).toEqual([0]);
  });

  it("reports always-passes when the highest CRF still meets the target", () => {
    const { score } = recordingScorer(() => 99);

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.crf).toBe(51);
    expect(result.alwaysPasses).toBe(true);
    expect(result.unreachable).toBe(false);
  });

  it("returns the highest passing probe when scores are not monotonic", () => {
    // CRF 0-20 pass and CRF 26 passes, but 27-51 fail. The first bisection
    // probe is 26, so it passes above a failing CRF and must be the result.
    const passing = (crf: number) => crf <= 20 || crf === 26;
    const { score } = recordingScorer((crf) => (passing(crf) ? 96 : 90));

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.probes.some((p) => p.crf === 26 && p.passed)).toBe(true);
    expect(result.crf).toBe(26);
  });

  it("scores each CRF at most once", () => {
    const { score, asked } = recordingScorer((crf) => 100 - crf);

    searchCrf({ min: 0, max: 51, target, score });

    expect(new Set(asked).size).toBe(asked.length);
  });

  it("keeps the probe count near the 6-7 the bisection needs over 0-51", () => {
    const { score } = recordingScorer((crf) => 100 - crf * 0.5);

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.probes.length).toBeLessThanOrEqual(8);
  });

  it("records the probes in the order they ran with pass/fail flags", () => {
    const { score } = recordingScorer((crf) => 100 - crf * 0.5);

    const result = searchCrf({ min: 0, max: 51, target, score });

    expect(result.probes[0]).toEqual({ crf: 0, score: 100, passed: true });
    for (const probe of result.probes) {
      expect(probe.passed).toBe(probe.score >= target);
    }
  });

  it("throws when the range is empty", () => {
    const { score } = recordingScorer(() => 99);

    expect(() => searchCrf({ min: 10, max: 5, target, score })).toThrow(
      "CRF range is empty",
    );
  });
});
