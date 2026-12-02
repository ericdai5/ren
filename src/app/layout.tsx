import type { Metadata } from "next";
import { Newsreader } from "next/font/google";
import "./globals.css";

const newsreader = Newsreader({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Ren",
  description: "A design and technology studio",
  // The icons live in public/ and are linked here, because Next kept serving an old
  // app/favicon.ico from its build cache. Browsers hold on to tab icons too, so raise
  // the version whenever the artwork changes.
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "16x16 32x32 48x48" },
      { url: "/icon.png?v=2", type: "image/png", sizes: "512x512" },
    ],
    apple: { url: "/apple-icon.png?v=2", sizes: "180x180" },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={newsreader.className}>{children}</body>
    </html>
  );
}
