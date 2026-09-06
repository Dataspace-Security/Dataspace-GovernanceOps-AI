import type { Metadata } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "../globals.css";

/**
 * Bare document shell for public embed widgets (/embed/notice/…, /embed/consent/…, /embed/dpr/…).
 * Deliberately has NO app chrome (no navbar, sidebar or footer) so the iframe a
 * customer pastes on their site renders only the embedded governance content. The
 * root layout is a pass-through, so this supplies the <html>/<body> shell.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function EmbedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="light"
      className={`${inter.variable} ${geistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-transparent antialiased">{children}</body>
    </html>
  );
}
