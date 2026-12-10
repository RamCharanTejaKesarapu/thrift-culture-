import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Thrift Culture — Circular Fashion India",
    short_name: "Thrift Culture",
    description:
      "AI-powered circular fashion, streetwear, tailored linen, visual search, and loyalty circle across India.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: "#0A0A0A",
    background_color: "#0A0A0A",
    categories: ["shopping", "lifestyle", "fashion"],
    lang: "en-IN",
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
        src: "/icons/icon-maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Shop Archive",
        short_name: "Shop",
        description: "Browse curated Women, Men, Kids & Sale drops",
        url: "/shop",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "AI Fashion Stylist",
        short_name: "AI Stylist",
        description: "Chat & match garments with your camera",
        url: "/stylist",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Outfit Builder",
        short_name: "Outfits",
        description: "Build & share complete 3-piece looks",
        url: "/outfit-builder",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Loyalty Circle",
        short_name: "Rewards",
        description: "View points, tier perks & checkout vouchers",
        url: "/membership",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
