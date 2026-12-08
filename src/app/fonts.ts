import { Noto_Sans, Noto_Sans_Georgian, Noto_Serif, Noto_Serif_Georgian } from "next/font/google";

export const sansGeorgian = Noto_Sans_Georgian({
  subsets: ["georgian"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans-georgian",
  display: "swap",
});
export const sansLatin = Noto_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});
export const serifGeorgian = Noto_Serif_Georgian({
  subsets: ["georgian"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-georgian",
  display: "swap",
});
export const serifLatin = Noto_Serif({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif",
  display: "swap",
});

export const fontVars = [sansGeorgian.variable, sansLatin.variable, serifGeorgian.variable, serifLatin.variable].join(" ");
