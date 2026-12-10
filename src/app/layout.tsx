import type { Metadata } from "next";
import "./globals.css";
import { StoreProvider } from "@/context/StoreContext";
import { StoreShell } from "@/components/StoreShell";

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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-white text-[#0A0A0A] antialiased">
        <StoreProvider>
          <StoreShell>{children}</StoreShell>
        </StoreProvider>
      </body>
    </html>
  );
}
