import type { MetadataRoute } from "next";

// Lets people "Add to Home Screen": the app gets its own icon and opens full-screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Haircut Coach",
    short_name: "Haircut Coach",
    description: "AI checks for fades, box-ups, line-ups and scissor work.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#07070a",
    theme_color: "#07070a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
