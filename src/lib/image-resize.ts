export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_DIMENSION = 12000;
export const MAX_PIXELS = 40_000_000;

export type OutputFormat = "image/jpeg" | "image/png" | "image/webp";

export type Dimensions = {
  width: number;
  height: number;
};

export const OUTPUT_FORMATS: Array<{
  value: OutputFormat;
  label: string;
  extension: string;
}> = [
  { value: "image/jpeg", label: "JPG", extension: "jpg" },
  { value: "image/png", label: "PNG", extension: "png" },
  { value: "image/webp", label: "WebP", extension: "webp" },
];

export function getScaledDimensions(
  width: number,
  height: number,
  percentage: number,
): Dimensions {
  const scale = percentage / 100;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function getDimensionsForWidth(
  originalWidth: number,
  originalHeight: number,
  width: number,
): Dimensions {
  return {
    width,
    height: Math.max(1, Math.round((width * originalHeight) / originalWidth)),
  };
}

export function getDimensionsForHeight(
  originalWidth: number,
  originalHeight: number,
  height: number,
): Dimensions {
  return {
    width: Math.max(1, Math.round((height * originalWidth) / originalHeight)),
    height,
  };
}

export function getDimensionError(width: number, height: number): string | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    return "Enter whole-number dimensions of at least 1 pixel.";
  }

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    return `Keep each side at ${MAX_DIMENSION.toLocaleString()} pixels or less.`;
  }

  if (width * height > MAX_PIXELS) {
    return "That is a very large image. Keep the total under 40 megapixels.";
  }

  return null;
}

export function getOutputFileName(
  fileName: string,
  width: number,
  height: number,
  format: OutputFormat,
): string {
  const extensions: Record<OutputFormat, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const baseName = fileName.replace(/\.[^/.]+$/, "") || "image";
  return `${baseName}-${width}x${height}.${extensions[format]}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;

  const units = ["KB", "MB", "GB"] as const;
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const unit = units[unitIndex] ?? "KB";
  const rounded = value >= 10 ? String(Math.round(value)) : value.toFixed(1);
  return `${rounded} ${unit}`;
}
