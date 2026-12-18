import { ImageResponse } from "next/og";
import { journey } from "@/content/journey.config";

/**
 * Icono procedural (H10): el sol de la intro sobre su cielo, con los colores de
 * la config. Lo comparten `icon.tsx` y `apple-icon.tsx`; se genera en el build.
 */
export function renderSiteIcon(size: number, rounded: boolean): ImageResponse {
  const sky = journey.chapters[0].atmosphere;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          borderRadius: rounded ? size * 0.22 : 0,
          background: `linear-gradient(180deg, ${sky.skyTop} 0%, ${sky.skyHorizon} 100%)`,
        }}
      >
        <div
          style={{
            width: size * 0.56,
            height: size * 0.56,
            marginBottom: -size * 0.18,
            borderRadius: "50%",
            background: sky.sun,
          }}
        />
      </div>
    ),
    { width: size, height: size },
  );
}
