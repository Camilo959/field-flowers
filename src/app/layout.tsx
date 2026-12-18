import type { Metadata, Viewport } from "next";
import { fontDisplay, fontText } from "@/app/fonts";
import { artFlowers, journey } from "@/content/journey.config";
import "./globals.css";

/** Regalo privado: nada se indexa (meta, `robots.ts` y cabecera `X-Robots-Tag`). */
const NO_INDEX = { index: false, follow: false, nocache: true } as const;

export const metadata: Metadata = {
  title: "Para Yuli",
  description: "Un camino entre tres campos de flores amarillas al atardecer, y un ramo al final.",
  robots: { ...NO_INDEX, googleBot: NO_INDEX },
  // Iconos: `icon.tsx` y `apple-icon.tsx` (procedurales, colores de la config).
};

export const viewport: Viewport = {
  // La barra del navegador toma el cielo de la intro.
  themeColor: journey.chapters[0].atmosphere.skyTop,
  colorScheme: "dark",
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
