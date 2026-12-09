import { Noto_Sans, Noto_Sans_Georgian, Noto_Serif, Noto_Serif_Georgian } from "next/font/google";

// Variable fonts (one file per family instead of one per weight). Only the Georgian body font is preloaded:
// it carries most text on the default locale. The others swap in from the system fallback when they arrive.
// German needs only ä ö ü ß, which are in the "latin" subset.
export const sansGeorgian = Noto_Sans_Georgian({
  subsets: ["georgian"],
  variable: "--font-noto-sans-georgian",
  display: "swap",
});
export const sansLatin = Noto_Sans({
  subsets: ["latin"],
  variable: "--font-noto-sans",
  display: "swap",
  preload: false,
});
export const serifGeorgian = Noto_Serif_Georgian({
  subsets: ["georgian"],
  variable: "--font-noto-serif-georgian",
  display: "swap",
  preload: false,
});
export const serifLatin = Noto_Serif({
  subsets: ["latin"],
  variable: "--font-noto-serif",
  display: "swap",
  preload: false,
});

export const fontVars = [sansGeorgian.variable, sansLatin.variable, serifGeorgian.variable, serifLatin.variable].join(" ");
