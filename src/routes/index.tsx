import { createFileRoute } from "@tanstack/react-router";

import { ImageResizer } from "@/components/image-resizer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sizeable — Free, Private Image Resizer" },
      {
        name: "description",
        content: "Resize JPG, PNG, and WebP images online for free. Set exact dimensions, adjust quality, and download instantly — your images never leave your device.",
      },
      { property: "og:title", content: "Sizeable — Free, Private Image Resizer" },
      {
        property: "og:description",
        content: "The simple way to resize images in your browser. No uploads, no accounts, no watermark.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <ImageResizer />;
}
