import { getSamplePlan } from "@/algo/crfSearch/sampling";
import { describe, expect, it } from "vitest";

describe("planSamples", () => {
  it.each([
    {
      name: "clamps a clip longer than the video to the whole video",
      duration: 3,
      samples: 1,
      sampleDuration: 5,
      clips: [{ start: 0, length: 3 }],
      warningCount: 1,
    },
    {
      name: "clamps the count to the non-overlapping clips that fit",
      duration: 10,
      samples: 4,
      sampleDuration: 5,
      clips: [
        { start: 0, length: 5 },
        { start: 5, length: 5 },
      ],
      warningCount: 1,
    },
    {
      name: "uses the whole video when the sample duration exceeds it",
      duration: 10,
      samples: 3,
      sampleDuration: 20,
      clips: [{ start: 0, length: 10 }],
      warningCount: 2,
    },
    {
      name: "centers a single clip instead of starting at 0",
      duration: 60,
      samples: 1,
      sampleDuration: 5,
      clips: [{ start: 27.5, length: 5 }],
      warningCount: 0,
    },
    {
      name: "centers each clip in its own segment",
      duration: 60,
      samples: 3,
      sampleDuration: 5,
      clips: [
        { start: 7.5, length: 5 },
        { start: 27.5, length: 5 },
        { start: 47.5, length: 5 },
      ],
      warningCount: 0,
    },
    {
      name: "centers one clip when only one fits and it is shorter than the video",
      duration: 10,
      samples: 3,
      sampleDuration: 6,
      clips: [{ start: 2, length: 6 }],
      warningCount: 1,
    },
  ])("$name", ({ duration, samples, sampleDuration, clips, warningCount }) => {
    const plan = getSamplePlan(duration, samples, sampleDuration);
    expect(plan.clips).toEqual(clips);
    expect(plan.warnings).toHaveLength(warningCount);
  });

  it.each([
    { duration: 0, samples: 1, sampleDuration: 5 },
    { duration: -1, samples: 1, sampleDuration: 5 },
    { duration: NaN, samples: 1, sampleDuration: 5 },
    { duration: Infinity, samples: 1, sampleDuration: 5 },
    { duration: 10, samples: 0, sampleDuration: 5 },
    { duration: 10, samples: 1.5, sampleDuration: 5 },
    { duration: 10, samples: 1, sampleDuration: 0 },
    { duration: 10, samples: 1, sampleDuration: 2.5 },
  ])(
    "throws for invalid input $duration / $samples / $sampleDuration",
    ({ duration, samples, sampleDuration }) => {
      expect(() => getSamplePlan(duration, samples, sampleDuration)).toThrow();
    },
  );

  it.each([
    { duration: 7.3, samples: 6, sampleDuration: 1 },
    { duration: 10, samples: 3, sampleDuration: 3 },
    { duration: 60, samples: 4, sampleDuration: 5 },
    { duration: 123.456, samples: 5, sampleDuration: 7 },
  ])(
    "keeps clips in bounds and non-overlapping for $duration / $samples / $sampleDuration",
    ({ duration, samples, sampleDuration }) => {
      const { clips } = getSamplePlan(duration, samples, sampleDuration);
      const epsilon = 1e-9;

      expect(clips.length).toBeGreaterThanOrEqual(1);
      expect(clips.length).toBeLessThanOrEqual(samples);

      clips.forEach((clip, index) => {
        expect(clip.start).toBeGreaterThanOrEqual(0);
        expect(clip.start + clip.length).toBeLessThanOrEqual(
          duration + epsilon,
        );

        const previous = clips[index - 1];
        if (previous) {
          expect(clip.start).toBeGreaterThanOrEqual(
            previous.start + previous.length - epsilon,
          );
        }
      });
    },
  );

  it("returns the same plan for the same inputs", () => {
    expect(getSamplePlan(123.456, 5, 7)).toEqual(getSamplePlan(123.456, 5, 7));
  });
});
