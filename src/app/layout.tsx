import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { StoreShell } from "@/components/StoreShell";

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: {
    default: "Thrift Culture | Buy • Wear • Repeat — Modern Circular Fashion India",
    template: "%s | Thrift Culture",
  },
  description:
    "Discover curated minimalist fashion, heavyweight streetwear, tailored linen, and circular wardrobe essentials across Women, Men, and Kids. Pan-India shipping.",
  keywords: [
    "Thrift Culture",
    "fashion ecommerce India",
    "minimalist clothing",
    "circular fashion",
    "streetwear India",
  ],
  applicationName: "Thrift Culture",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Thrift Culture",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col bg-white text-[#0A0A0A] antialiased">
        <StoreProvider>
          <StoreShell>{children}</StoreShell>
        </StoreProvider>
      </body>
    </html>
  );
}
