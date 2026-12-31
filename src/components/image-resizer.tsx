import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Download,
  FileImage,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  LoaderCircle,
  LockKeyhole,
  Maximize2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Unlink,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import {
  formatBytes,
  getDimensionError,
  getDimensionsForHeight,
  getDimensionsForWidth,
  getOutputFileName,
  getScaledDimensions,
  MAX_FILE_BYTES,
  MAX_PIXELS,
  OUTPUT_FORMATS,
  type OutputFormat,
} from "@/lib/image-resize";
import { cn } from "@/lib/utils";

type SourceImage = {
  file: File;
  url: string;
  width: number;
  height: number;
};

type ResizedImage = {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  format: OutputFormat;
  quality: number;
};

type PreviewMode = "original" | "resized";

const PRESETS = [25, 50, 75, 100];
const SUPPORTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("We could not read that image."));
    image.src = url;
  });
}

async function resizeImage(
  sourceUrl: string,
  width: number,
  height: number,
  format: OutputFormat,
  quality: number,
): Promise<Blob> {
  const image = await loadImage(sourceUrl);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser could not create the resized image.");

  if (format === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("We could not create the resized image. Try another format."));
      },
      format,
      quality / 100,
    );
  });
}

export function ImageResizer() {
  const [source, setSource] = useState<SourceImage | null>(null);
  const [result, setResult] = useState<ResizedImage | null>(null);
  const [widthInput, setWidthInput] = useState("");
  const [heightInput, setHeightInput] = useState("");
  const [aspectLocked, setAspectLocked] = useState(true);
  const [activePreset, setActivePreset] = useState<number | null>(100);
  const [format, setFormat] = useState<OutputFormat>("image/jpeg");
  const [quality, setQuality] = useState(85);
  const [previewMode, setPreviewMode] = useState<PreviewMode>("resized");
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const loadRequestRef = useRef(0);

  const width = Number(widthInput);
  const height = Number(heightInput);
  const dimensionError = source ? getDimensionError(width, height) : null;
  const currentResult =
    result &&
    result.width === width &&
    result.height === height &&
    result.format === format &&
    (format === "image/png" || result.quality === quality)
      ? result
      : null;

  useEffect(() => {
    return () => {
      if (source) URL.revokeObjectURL(source.url);
    };
  }, [source]);

  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  useEffect(() => {
    if (!source) {
      setResult(null);
      setIsProcessing(false);
      return;
    }

    const nextWidth = Number(widthInput);
    const nextHeight = Number(heightInput);
    if (getDimensionError(nextWidth, nextHeight)) {
      setResult(null);
      setIsProcessing(false);
      return;
    }

    let cancelled = false;
    setIsProcessing(true);
    setProcessingError(null);

    const timer = window.setTimeout(() => {
      void resizeImage(source.url, nextWidth, nextHeight, format, quality)
        .then((blob) => {
          if (cancelled) return;
          setResult({
            blob,
            url: URL.createObjectURL(blob),
            width: nextWidth,
            height: nextHeight,
            format,
            quality,
          });
        })
        .catch((caught: unknown) => {
          if (cancelled) return;
          setResult(null);
          setProcessingError(
            caught instanceof Error ? caught.message : "We could not resize that image.",
          );
        })
        .finally(() => {
          if (!cancelled) setIsProcessing(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, widthInput, heightInput, format, quality]);

  const handleFile = async (file: File) => {
    setError(null);
    setProcessingError(null);

    if (!SUPPORTED_TYPES.includes(file.type)) {
      setError("Please choose a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("That file is over 20 MB. Choose a smaller image and try again.");
      return;
    }

    const requestId = ++loadRequestRef.current;
    const url = URL.createObjectURL(file);

    try {
      const image = await loadImage(url);
      if (requestId !== loadRequestRef.current) {
        URL.revokeObjectURL(url);
        return;
      }

      if (image.naturalWidth * image.naturalHeight > MAX_PIXELS) {
        URL.revokeObjectURL(url);
        setError("This image is too large to edit here. Try one under 40 megapixels.");
        return;
      }

      const nextFormat: OutputFormat = SUPPORTED_TYPES.includes(file.type)
        ? (file.type as OutputFormat)
        : "image/jpeg";

      setSource({
        file,
        url,
        width: image.naturalWidth,
        height: image.naturalHeight,
      });
      setWidthInput(String(image.naturalWidth));
      setHeightInput(String(image.naturalHeight));
      setFormat(nextFormat);
      setQuality(85);
      setActivePreset(100);
      setAspectLocked(true);
      setPreviewMode("resized");
      setResult(null);
    } catch {
      URL.revokeObjectURL(url);
      if (requestId === loadRequestRef.current) {
        setError("We could not read that image. Try a different JPG, PNG, or WebP file.");
      }
    }
  };

  const handleReset = () => {
    loadRequestRef.current += 1;
    setSource(null);
    setResult(null);
    setWidthInput("");
    setHeightInput("");
    setAspectLocked(true);
    setActivePreset(100);
    setFormat("image/jpeg");
    setQuality(85);
    setPreviewMode("resized");
    setError(null);
    setProcessingError(null);
    setIsProcessing(false);
  };

  const handleWidthChange = (value: string) => {
    const nextWidth = value.replace(/[^0-9]/g, "").slice(0, 5);
    setWidthInput(nextWidth);
    setActivePreset(null);

    if (aspectLocked && source) {
      const numericWidth = Number(nextWidth);
      setHeightInput(
        numericWidth > 0
          ? String(getDimensionsForWidth(source.width, source.height, numericWidth).height)
          : "",
      );
    }
  };

  const handleHeightChange = (value: string) => {
    const nextHeight = value.replace(/[^0-9]/g, "").slice(0, 5);
    setHeightInput(nextHeight);
    setActivePreset(null);

    if (aspectLocked && source) {
      const numericHeight = Number(nextHeight);
      setWidthInput(
        numericHeight > 0
          ? String(getDimensionsForHeight(source.width, source.height, numericHeight).width)
          : "",
      );
    }
  };

  const toggleAspectLock = () => {
    const nextLocked = !aspectLocked;
    setAspectLocked(nextLocked);

    if (nextLocked && source) {
      const numericWidth = Number(widthInput);
      if (numericWidth > 0) {
        setHeightInput(
          String(getDimensionsForWidth(source.width, source.height, numericWidth).height),
        );
      }
    }
  };

  const applyPreset = (percentage: number) => {
    if (!source) return;
    const dimensions = getScaledDimensions(source.width, source.height, percentage);
    setWidthInput(String(dimensions.width));
    setHeightInput(String(dimensions.height));
    setAspectLocked(true);
    setActivePreset(percentage);
  };

  const handleDownload = () => {
    if (!source || !currentResult) return;
    const link = document.createElement("a");
    link.href = currentResult.url;
    link.download = getOutputFileName(
      source.file.name,
      currentResult.width,
      currentResult.height,
      currentResult.format,
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const sizeChange = currentResult && source && source.file.size > 0
    ? Math.round((1 - currentResult.blob.size / source.file.size) * 100)
    : 0;
  const sizeChangeLabel = sizeChange > 0
    ? `${sizeChange}% smaller`
    : sizeChange < 0
      ? `${Math.abs(sizeChange)}% larger`
      : "Same size";
  const selectedFormat = OUTPUT_FORMATS.find((option) => option.value === format);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3" aria-label="Sizeable home">
            <span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <Maximize2 className="size-5" strokeWidth={2.5} />
            </span>
            <span className="font-display text-2xl font-extrabold tracking-[-0.06em]">
              sizeable<span className="text-primary">.</span>
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="size-4 text-primary" />
            <span className="hidden sm:inline">Your images stay on your device</span>
            <span className="sm:hidden">Private by design</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-12 sm:px-8">
        <section className="py-12 text-center sm:py-16">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <Sparkles className="size-3.5" />
            Free image resizer
          </div>
          <h1 className="mx-auto max-w-3xl text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-[-0.055em] sm:text-6xl">
            The right size.
            <br />
            <span className="text-primary">Every single time.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
            Resize your images in seconds. Set the exact dimensions, choose your format, and download — no uploads, no accounts, no fuss.
          </p>
        </section>

        <section
          aria-label="Image resizer"
          className="overflow-hidden rounded-[28px] border border-border bg-card shadow-xl shadow-foreground/5"
        >
          {!source ? (
            <div className="p-4 sm:p-8">
              <label
                data-testid="upload-dropzone"
                className={cn(
                  "group flex min-h-[340px] cursor-pointer flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-border bg-muted/35 px-6 py-12 text-center transition-colors",
                  "hover:border-primary/60 hover:bg-primary/5",
                  isDragging && "border-primary bg-primary/10",
                )}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  const file = event.dataTransfer.files[0];
                  if (file) void handleFile(file);
                }}
              >
                <input
                  data-testid="image-file-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void handleFile(file);
                    event.target.value = "";
                  }}
                />
                <div className="relative mb-6 grid size-20 place-items-center rounded-[24px] bg-primary text-primary-foreground shadow-lg shadow-primary/20 transition-transform group-hover:-translate-y-1">
                  <ImagePlus className="size-9" strokeWidth={1.8} />
                  <span className="absolute -right-2 -top-2 grid size-7 place-items-center rounded-full border-4 border-card bg-foreground text-background">
                    <ArrowUp className="size-3.5" strokeWidth={3} />
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Drop an image to get started
                </h2>
                <p className="mt-3 text-muted-foreground">
                  or <span className="font-semibold text-primary underline decoration-primary/30 underline-offset-4">browse your files</span>
                </p>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs font-medium text-muted-foreground">
                  <span>JPG, PNG, WebP</span>
                  <span className="size-1 rounded-full bg-border" />
                  <span>Up to 20 MB</span>
                  <span className="size-1 rounded-full bg-border" />
                  <span>No watermark</span>
                </div>
              </label>
              {error ? (
                <p role="alert" className="mt-4 text-center text-sm font-medium text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          ) : (
            <div data-testid="resizer-workspace">
              <div className="flex flex-col gap-4 border-b border-border p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                    <FileImage className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold" title={source.file.name}>
                      {source.file.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {source.width} × {source.height} px · {formatBytes(source.file.size)}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit rounded-lg"
                  onClick={handleReset}
                  data-testid="new-image-button"
                >
                  <RefreshCw />
                  New image
                </Button>
              </div>

              <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
                <div className="border-b border-border bg-muted/20 p-5 sm:p-6 lg:border-b-0 lg:border-r">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-xl border border-border bg-card p-1" role="group" aria-label="Image preview">
                      <Button
                        type="button"
                        variant={previewMode === "original" ? "secondary" : "ghost"}
                        size="sm"
                        className="rounded-lg"
                        onClick={() => setPreviewMode("original")}
                        aria-pressed={previewMode === "original"}
                      >
                        Original
                      </Button>
                      <Button
                        type="button"
                        variant={previewMode === "resized" ? "secondary" : "ghost"}
                        size="sm"
                        className="rounded-lg"
                        onClick={() => setPreviewMode("resized")}
                        aria-pressed={previewMode === "resized"}
                      >
                        Resized
                      </Button>
                    </div>
                    {isProcessing ? (
                      <span role="status" className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <LoaderCircle className="size-3.5 animate-spin" />
                        Updating preview
                      </span>
                    ) : currentResult ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Check className="size-3.5" />
                        Ready to download
                      </span>
                    ) : null}
                  </div>

                  <div className="checkerboard relative flex min-h-[320px] items-center justify-center overflow-hidden rounded-2xl border border-border/80 p-6 sm:min-h-[420px]">
                    {previewMode === "original" ? (
                      <img
                        src={source.url}
                        alt="Original image preview"
                        className="max-h-[380px] max-w-full object-contain shadow-lg"
                      />
                    ) : currentResult ? (
                      <img
                        data-testid="resized-preview"
                        src={currentResult.url}
                        alt="Resized image preview"
                        className="max-h-[380px] max-w-full object-contain shadow-lg"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 text-center text-muted-foreground">
                        <LoaderCircle className="size-7 animate-spin text-primary" />
                        <p className="text-sm">Creating your resized preview…</p>
                      </div>
                    )}
                    <span className="absolute bottom-3 left-3 rounded-full bg-foreground/85 px-3 py-1.5 text-xs font-medium text-background">
                      {previewMode === "original"
                        ? `${source.width} × ${source.height} px`
                        : currentResult
                          ? `${currentResult.width} × ${currentResult.height} px`
                          : "Working…"}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3" aria-live="polite">
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Original</p>
                      <p className="mt-1 text-sm font-semibold">{formatBytes(source.file.size)}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">New size</p>
                      <p data-testid="output-size" className="mt-1 text-sm font-semibold">
                        {currentResult ? formatBytes(currentResult.blob.size) : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-card p-3">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Change</p>
                      <p className="mt-1 text-sm font-semibold text-primary">
                        {currentResult ? sizeChangeLabel : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="mb-6">
                    <h2 className="font-display text-xl font-bold tracking-tight">Resize settings</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Make it fit, exactly.</p>
                  </div>

                  <div className="space-y-6">
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <Label>Quick resize</Label>
                        <span className="text-xs text-muted-foreground">of original</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Quick resize presets">
                        {PRESETS.map((preset) => (
                          <Button
                            key={preset}
                            type="button"
                            variant={activePreset === preset ? "default" : "outline"}
                            size="sm"
                            className="rounded-lg px-0"
                            onClick={() => applyPreset(preset)}
                            aria-pressed={activePreset === preset}
                          >
                            {preset}%
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <Label>Dimensions</Label>
                        <span className="text-xs text-muted-foreground">pixels</span>
                      </div>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
                        <div>
                          <Label htmlFor="width" className="mb-2 block text-xs text-muted-foreground">Width</Label>
                          <Input
                            id="width"
                            data-testid="width-input"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={widthInput}
                            onChange={(event) => handleWidthChange(event.target.value)}
                            className="h-11 rounded-xl text-center text-base font-semibold"
                            aria-label="Width in pixels"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className={cn("mb-0.5 rounded-xl", aspectLocked && "border-primary/30 bg-primary/10 text-primary")}
                          onClick={toggleAspectLock}
                          aria-label={aspectLocked ? "Unlock aspect ratio" : "Lock aspect ratio"}
                          aria-pressed={aspectLocked}
                          title={aspectLocked ? "Unlock aspect ratio" : "Lock aspect ratio"}
                        >
                          {aspectLocked ? <Link2 /> : <Unlink />}
                        </Button>
                        <div>
                          <Label htmlFor="height" className="mb-2 block text-xs text-muted-foreground">Height</Label>
                          <Input
                            id="height"
                            data-testid="height-input"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={heightInput}
                            onChange={(event) => handleHeightChange(event.target.value)}
                            className="h-11 rounded-xl text-center text-base font-semibold"
                            aria-label="Height in pixels"
                          />
                        </div>
                      </div>
                      {dimensionError ? (
                        <p role="alert" className="mt-2 text-xs leading-5 text-destructive">{dimensionError}</p>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {aspectLocked ? "Aspect ratio is locked." : "Width and height can be changed independently."}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="output-format" className="mb-3 block">Output format</Label>
                      <Select value={format} onValueChange={(value) => setFormat(value as OutputFormat)}>
                        <SelectTrigger id="output-format" className="h-11 rounded-xl" aria-label="Output format">
                          <SelectValue placeholder="Choose a format" />
                        </SelectTrigger>
                        <SelectContent>
                          {OUTPUT_FORMATS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label} <span className="text-muted-foreground">(.{option.extension})</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {format !== "image/png" ? (
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <Label htmlFor="quality">Quality</Label>
                          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">{quality}%</span>
                        </div>
                        <Slider
                          id="quality"
                          aria-label="Image quality"
                          min={10}
                          max={100}
                          step={5}
                          value={[quality]}
                          onValueChange={(values) => setQuality(values[0] ?? 85)}
                        />
                        <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                          <span>Smaller file</span>
                          <span>Best quality</span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">
                        PNG is lossless, so there is no quality setting. Choose JPG or WebP for a smaller file.
                      </div>
                    )}

                    {processingError ? (
                      <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-xs leading-5 text-destructive">{processingError}</p>
                    ) : null}

                    <div className="rounded-2xl bg-primary/5 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">Your resized image</p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {currentResult ? `${currentResult.width} × ${currentResult.height} px · ${selectedFormat?.label ?? "Image"}` : "Set your dimensions to continue"}
                          </p>
                        </div>
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                          <ImageIcon className="size-4" />
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="lg"
                        className="mt-4 h-12 w-full rounded-xl text-base font-semibold shadow-lg shadow-primary/20"
                        disabled={!currentResult || isProcessing || Boolean(dimensionError)}
                        onClick={handleDownload}
                        data-testid="download-button"
                      >
                        <Download />
                        Download image
                      </Button>
                    </div>

                    <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                      <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      Everything happens in your browser. Your image is never uploaded to a server.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <section className="grid gap-4 py-8 sm:grid-cols-3" aria-label="Why Sizeable">
          <article className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <div className="mb-4 grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <LockKeyhole className="size-4" />
            </div>
            <h2 className="font-display text-sm font-bold">Private by default</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Your images stay on your device. Nothing to upload, nothing to store.</p>
          </article>
          <article className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <div className="mb-4 grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <Zap className="size-4" />
            </div>
            <h2 className="font-display text-sm font-bold">Fast and precise</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">See the result as you edit, down to the very last pixel.</p>
          </article>
          <article className="rounded-2xl border border-border/70 bg-card/60 p-5">
            <div className="mb-4 grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <ImageIcon className="size-4" />
            </div>
            <h2 className="font-display text-sm font-bold">Your format, your call</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Export as JPG, PNG, or WebP with quality you control.</p>
          </article>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span>Made for the little details.</span>
          <span>No sign-up. No watermark. No nonsense.</span>
        </div>
      </footer>
    </div>
  );
}
