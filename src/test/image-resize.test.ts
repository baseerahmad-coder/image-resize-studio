import { describe, expect, it } from "vitest";

import {
  formatBytes,
  getDimensionError,
  getDimensionsForWidth,
  getOutputFileName,
  getScaledDimensions,
} from "@/lib/image-resize";

describe("image resize helpers", () => {
  it("scales both dimensions by the selected percentage", () => {
    expect(getScaledDimensions(1600, 900, 50)).toEqual({ width: 800, height: 450 });
  });

  it("keeps the original aspect ratio when width changes", () => {
    expect(getDimensionsForWidth(1600, 900, 800)).toEqual({ width: 800, height: 450 });
  });

  it("rejects dimensions that would create an oversized canvas", () => {
    expect(getDimensionError(10000, 10000)).toContain("40 megapixels");
  });

  it("creates a descriptive download filename with the new extension", () => {
    expect(getOutputFileName("holiday.photo.png", 640, 480, "image/webp")).toBe(
      "holiday.photo-640x480.webp",
    );
  });

  it("formats file sizes for the image summary", () => {
    expect(formatBytes(2048)).toBe("2.0 KB");
  });
});
