import type { Metadata } from "next";
import "./globals.css";
import { THEME_BOOT_SCRIPT } from "@/lib/theme-boot";

export const metadata: Metadata = {
  title: "Diagone",
  description:
    "Diagone vestibular diagnostics platform: clinic, doctor, technician and operations workspaces.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // The boot script sets data-theme before React hydrates, so the attribute differs on purpose.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies the saved light or dark choice before paint, so the page never flashes. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- App Router root layout applies to every route */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300..700;1,14..32,300&display=swap"
        />
      </head>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
