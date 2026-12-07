import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HDFC Statement Preview",
    short_name: "HDFC Preview",
    description:
      "100% private, offline-capable HDFC Bank .txt statement analyzer for day-wise spent, credit, debit, and closing balances.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f7f9",
    theme_color: "#0b192c",
    categories: ["finance", "utilities", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    file_handlers: [
      {
        action: "/",
        accept: {
          "text/plain": [".txt"],
          "text/csv": [".csv"],
        },
      },
    ],
  };
}
