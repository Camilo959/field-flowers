import type { Metadata } from "next";
import { fontFraunces } from "@/app/fonts";
import { journey } from "@/content/journey.config";
import "./globals.css";

// PROVISIONAL(art): metadatos finales en H10.
export const metadata: Metadata = {
  title: "Para Yuli",
  description:
    "Una pequeña historia interactiva: un camino entre tres campos de flores amarillas al atardecer.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={fontFraunces.variable}>
      <body
        style={{
          backgroundColor: journey.finale.atmosphere.skyTop,
          color: journey.chapters[0].atmosphere.sun,
        }}
      >
        {children}
      </body>
    </html>
  );
}
