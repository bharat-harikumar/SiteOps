import { Outfit } from "next/font/google";
import localFont from "next/font/local";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  // No weight list: Outfit is variable, so one file covers every weight.
});

// Outfit has no ₹. This file holds only that glyph (Figtree, licence in OFL.txt).
const rupee = localFont({
  src: "./rupee.woff2",
  weight: "400 700",
  variable: "--font-rupee",
  display: "swap",
  declarations: [{ prop: "unicode-range", value: "U+20B9" }],
  // A generated fallback would sit between this font and Outfit and take every letter.
  adjustFontFallback: false,
});

export const fontVariables = `${outfit.variable} ${rupee.variable}`;
