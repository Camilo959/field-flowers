import type { Metadata } from "next";
import { fontDisplay, fontText } from "@/app/fonts";
import { artFlowers, journey } from "@/content/journey.config";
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
    <html lang="es" className={`${fontDisplay.variable} ${fontText.variable}`}>
      <body
        style={{
          backgroundColor: journey.finale.atmosphere.skyTop,
          color: artFlowers.textOnSky,
        }}
      >
        {children}
      </body>
    </html>
  );
}
