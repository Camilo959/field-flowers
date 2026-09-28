import { Fraunces } from "next/font/google";

// PROVISIONAL(art): tipografía pendiente de las referencias (H5).
// Fraunces es variable: cubre á é í ó ú ñ ü ¿ ¡.
// En next/font (Next 16) `variable` debe declararse para que exista `.variable`.
export const fontFraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
  axes: ["SOFT", "WONK"],
});
