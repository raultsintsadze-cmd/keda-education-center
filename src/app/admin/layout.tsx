import type { Metadata } from "next";
import { fontVars } from "../fonts";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "ადმინ პანელი", template: "%s · ადმინ პანელი" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ka" className={fontVars}>
      <body className="min-h-dvh bg-[#f3f1ea] text-ink">{children}</body>
    </html>
  );
}
