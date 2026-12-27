import type { Metadata } from "next";
import type { Viewport } from "next";
import type { ReactNode } from "react";
import { SpeedInsights } from "@vercel/speed-insights/next";

import { ACCENT_BOOT_SCRIPT } from "@/lib/ui/accent";
import { HIDE_VALUES_BOOT_SCRIPT } from "@/lib/ui/privacy";
import { STATUS_BAR_COLOR, THEME_BOOT_SCRIPT } from "@/lib/ui/theme";

import { fontVariables } from "./fonts";
import Providers from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "SiteOps",
  description: "SiteOps mobile-first construction operations app",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    // Translucent so the installed PWA's status bar takes the dark app colour
    // (viewportFit: cover + the header's safe-area padding already make room).
    statusBarStyle: "black-translucent",
    title: "SiteOps",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icons/icon-512.png", type: "image/png", sizes: "512x512" },
      { url: "/icons/icon-192.svg", type: "image/svg+xml", sizes: "192x192" },
      { url: "/icons/icon-512.svg", type: "image/svg+xml", sizes: "512x512" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
    ],
  },
};

export const viewport: Viewport = {
  // One colour in both themes; see STATUS_BAR_COLOR.
  themeColor: STATUS_BAR_COLOR,
  // The keyboard shrinks the page, so a sheet's buttons stay above it.
  interactiveWidget: "resizes-content",
  // Extend content under the notch / home indicator so the safe-area-inset env()
  // vars resolve to real values in standalone PWA mode (PWA1).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    // suppressHydrationWarning: the boot script adds data-theme, data-accent and data-privacy to
    // <html> before React hydrates. Applies to this element only, not its children.
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT + ACCENT_BOOT_SCRIPT + HIDE_VALUES_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
        <SpeedInsights />
      </body>
    </html>
  );
}
