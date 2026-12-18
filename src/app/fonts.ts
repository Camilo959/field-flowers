import { Fraunces, Newsreader } from "next/font/google";

/**
 * Display. Fraunces viene de la propuesta aprobada (`docs/ART_PROPOSAL.md` §5d).
 * NO declarar `weight`: el loader de next/font rechaza `axes` + `weight` de
 * lista (validate-google-font-function-call.js). Sin `weight` la fuente queda
 * variable y el eje `wght` sigue disponible de forma continua, con un archivo.
 *
 * Las variables se llaman `--ff-*` y no `--font-*` a propósito: `--font-*` es el
 * namespace que Tailwind usa en `@theme`, así que de llamarse igual se
 * pisarían. Ver `globals.css` y D-018 en `docs/DECISIONS.md`.
 *
 * `subsets: ["latin"]` a secas, sin `latin-ext`: `¿ ¡ á é í ó ú ñ ü` están todos
 * en U+0000-00FF, y Next precarga *todos* los subsets que le des. Medido sobre
 * el build: pedir `latin-ext` costaba 6 precargas / 309.5 KB; solo `latin`,
 * 3 precargas / 180.4 KB. Los demás subsets siguen en el CSS pero no se piden.
 */
export const fontDisplay = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-display",
  axes: ["SOFT", "WONK"],
});

/**
 * Texto. Newsreader sale de la Ref-2 del autor. Solo la redonda: la itálica del
 * mensaje vive en el 3D con su propio woff (D-069), y el fallback sin WebGL la
 * toma de ese mismo archivo (`--font-message` en globals.css), sin precarga (P-2, D-080).
 */
export const fontText = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-text",
  style: "normal",
});
