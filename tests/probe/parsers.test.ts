import { describe, expect, it } from "vitest";
import {
  listsFfmpegFilter,
  parseContentDuration,
} from "../../src/probe/parsers";

describe("parseContentDuration", () => {
  it.each([
    {
      name: "a container starting at zero",
      output: "0.000000,10.000000",
      length: 10,
    },
    {
      name: "a late-starting container",
      output: "5.000000,15.031000",
      length: 10.031,
    },
    { name: "a missing start time", output: "N/A,12.5", length: 12.5 },
  ])("returns the content length for $name", ({ output, length }) => {
    expect(parseContentDuration(output, "video.mp4")).toBeCloseTo(length, 6);
  });

  it.each([
    { name: "a non-numeric duration", output: "0.0,N/A" },
    { name: "a missing duration", output: "0.0" },
    { name: "a start at or past the end", output: "10.0,10.0" },
    { name: "an empty output", output: "" },
  ])("throws for $name", ({ output }) => {
    expect(() => parseContentDuration(output, "video.mp4")).toThrow(
      "Invalid duration format for 'video.mp4'",
    );
  });
});

describe("listsFfmpegFilter", () => {
  const listing = [
    "Filters:",
    "  T.. = Timeline support",
    "  ... vmafmotion        V->V       Calculate the VMAF Motion score.",
    " .. libvmaf           VV->V      Calculate the VMAF between two video streams.",
  ].join("\n");

  it.each([
    { name: "libvmaf", expected: true },
    { name: "vmafmotion", expected: true },
    { name: "vmaf", expected: false },
    { name: "Timeline", expected: false },
    { name: "vidstabdetect", expected: false },
  ])(
    "finds '$name' only when it is a filter name: $expected",
    ({ name, expected }) => {
      expect(listsFfmpegFilter(listing, name)).toBe(expected);
    },
  );
});
