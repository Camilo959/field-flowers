import type { Metadata, Viewport } from "next";
import { fontDisplay, fontText } from "@/app/fonts";
import { artFlowers, journey } from "@/content/journey.config";
import "./globals.css";

/** Regalo privado: nada se indexa (meta, `robots.ts` y cabecera `X-Robots-Tag`). */
const NO_INDEX = { index: false, follow: false, nocache: true } as const;

const TITLE = "Para Yuli";
const DESCRIPTION = "Un camino entre tres campos de flores amarillas al atardecer, y un ramo al final.";

/**
 * Base de las URL absolutas de la vista previa (`og:image`, pulido 1, D-086).
 * Vercel expone el dominio de producción en el build (variable de sistema, sin
 * configurar nada); en local, `next start` en el puerto por defecto.
 */
const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  robots: { ...NO_INDEX, googleBot: NO_INDEX },
  // Vista previa al compartir: la imagen sale de `opengraph-image.jpg` y
  // `twitter-image.jpg` (una captura real de la intro, sin el ramo ni el mensaje).
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", locale: "es_ES" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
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
