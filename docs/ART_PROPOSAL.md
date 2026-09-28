# Propuesta de dirección de arte — Field Flowers

> Derivada de `docs/references-img/` (6 imágenes). No modifica `journey.config.ts`, recetas, `layout.tsx` ni `ART_DIRECTION.md`. Lista para aprobar y pegar.
>
> **Fue adoptada en el commit H0.1.** Antes de copiar cualquier bloque de aquí,
> lee la [ERRATA](#errata--leída-antes-de-usar-este-documento) del final: el
> bloque de `fonts.ts` de §5d rompe el build tal como está escrito.

## PASO 1 — Inventario (2 líneas por imagen)

1. **Ref-1 · Diorama Léo Parpeix (margarita gigante, día):** Lo atractivo es el lenguaje: volúmenes inflados mate, `flatShading` suave, sombras coloreadas y niebla que funde el fondo. NO copiar el daylight frío azulado ni la micro-tipografía de portfolio.
2. **Ref-2 · Sistema (Primary #E5A914 / Secondary #28583B / Tertiary #F89B6C / Neutral #FBF8F1, Newsreader + Plus Jakarta Sans):** Atractivo el sistema jerárquico display-serif + texto humanista y la lógica pétalo/hoja/acento. NO copiar cards, pills, search, iconografía UI ni Plus Jakarta Sans (genérica).
3. **Ref-3 · Valle amarillo nublado (foto):** Atractiva la masa amarilla como textura de campo y el valle en V que cierra el mundo. NO copiar luz fría difusa, verdes apagados ni fotorrealismo.
4. **Ref-4 · Rosas amarillas al atardecer (foto):** La referencia de luz: degradado dorado→melocotón, sol bajo con halo, filas en fuga. NO copiar el detalle fotorrealista del pétalo.
5. **Ref-5 · Girasoles a contraluz (foto):** Contraste centro oscuro vs pétalo amarillo quemado + horizonte rosa→naranja. NO copiar el cielo azul saturado ni los tallos negros.
6. **Ref-6 · Ramo amarillo/blanco en caja (foto):** Proporción amarillo:blanco ~70:30, verde oscuro como acento, dorado apagado del lazo. NO copiar caja, etiqueta ni foto de producto.

**Contradicción y prioridad (aprobada):** Ref-1 (mate/daylight/frío) contradice a Refs 3–5 (foto/sunset/cálido). Se prioriza **formas + sombreado mate de Ref-1** y **temperatura + atmósfera de Refs 4–5**. Ref-2 solo como pista tipográfica (Newsreader). Ref-6 solo como proporción del ramo.

## PASO 2 — Colorimetría (determinista, k-means k=8, ~200 px)

Script: `Pillow + scikit-learn`, instalado en `C:\Users\camil\AppData\Local\Temp\opencode\artlibs` (fuera del proyecto, sin tocar `package.json`). Semilla 7, `n_init=10`.

| Imagen | Dominantes (hex · peso) |
|---|---|
| Ref-1 diorama | `#DADCD8` 22.8 · `#99BCD8` 17.9 · `#C1C0AF` 13.2 · `#799C6F` 12.3 · `#9DA89D` 11.8 · `#517651` 11.6 · `#264C2A` 8.8 · `#AB8C3B` 1.6 |
| Ref-2 sistema | `#F1EEE7` 62.6 · `#DDD9D0` 16.1 · `#385740` 5.2 · `#F29E6F` 4.1 · `#E2A713` 3.8 (≃ Primary `#E5A914` declarado) · `#8D5A1D` 2.5 · `#201E11` 2.1 |
| Ref-3 valle | `#202614` 24.0 · `#49410B` 15.0 · `#ACA8A8` 14.5 · `#F1B00A` 10.3 · `#C08108` 9.6 · `#835F07` 10.5 · `#E2D8D3` 7.7 |
| Ref-4 rosas sunset | `#252811` 18.1 · `#4C401B` 17.5 · `#954D0A` 17.4 · `#CD770D` 14.6 · `#EAB573` 9.9 · `#AD8E68` 8.3 · `#FEE198` 6.1 |
| Ref-5 girasoles | `#2F250B` 17.7 · `#A1750D` 16.0 · `#D9A00E` 14.7 · `#9E998C` 13.1 · `#644D17` 13.0 · `#D8A864` 12.9 · `#5B80A0` 11.6 (cielo) |
| Ref-6 ramo | `#C3C4C2` 33.6 · `#D8DAD8` 27.8 (fondos) · `#1D2909` 8.3 · `#49581C` 8.1 (hojas) · `#E3B828` 7.0 (pétalo) · `#ECDA9B` 4.9 (luz) |

Lectura: los amarillos reales están en `#E2A713–#F1B00A–#D9A00E–#E3B828` → se colapsan en `Butter #FFC82E` (sol) y `Girasol #F2B705`. Los verdes reales `#517651–#49581C–#1D2909` → `Hoja #57702E` (oscuro para recortar sobre suelo). Los melocotones `#F29E6F–#EAB573–#D8A864–#FEE198` → `Ember/Haze`. El azul `#99BCD8/#5B80A0` se descarta (es el daylight frío que NO queremos).

## PASO 3 — Paleta final (6 base + sombra = 7 máx)

| Nombre | Hex | Rol (tokens) | Justificación |
|---|---|---|---|
| Dusk | `#4A4074` | `skyTop` (rampa por cap.) | Ciruela profundo aclarado: atardecer sin morado genérico; viene de oscurecer el daylight de Ref-1 hacia sunset |
| Ember | `#F0A058` | `skyHorizon` (rampa) | Melocotón quemado de Refs 4–5 (`#EAB573/#D8A864`); complementario exacto del verde oliva |
| Butter | `#FFC82E` | `sun` base + familia pétalo | Promedio de amarillos medidos; sol y flor comparten tinte = unidad mundo-flor |
| Haze | `#F6C79E` | `fog` (rampa) | Niebla cálida que funde el diorama (regla Ref-1); aclara sin blanquear |
| Olive | `#7E9648` | `ground` (rampa) | Verde oliva medido (`#799C6F/#517651` aclarado a sunset); contrasta con pétalo por luminosidad, no por saturación |
| Sand | `#DDB07D` | `path` (rampa) | Camino legible entre oliva y niebla; oscurece al finale para cerrar el claro |
| Shade | `#2E2447` | `shadowTint` + color de texto | Sombra ciruela fría (nunca `#000`): el contraste cálido/frío es lo no genérico; también es el texto sobre cielo |

Derivados flor/guante (no cuentan como base, son tintes de los anteriores):

| Token | Hex | De |
|---|---|---|
| girasol | `#F2B705` | Butter − luminosidad |
| girasol centro | `#6B3F10` | tierra medida `#4C401B/#644D17` |
| margarita | `#FFD84A` | Butter + luz |
| margarita centro | `#E07B1A` | Ember saturado (`#CD770D` Ref-4) |
| tulipán | `#FFBE1E` | entre girasol y margarita para distinguir silueta, no solo color |
| hoja / tallo | hoja `#57702E` / tallo `#4E6A2A` | verdes medidos oscurecidos para recortar sobre Olive |
| guante / puño | `#FFFBF0` / `#EDD9B4` | marfil cálido (no blanco quirúrgico): contrasta con amarillo sin vibrar |

**Por qué no es genérico:** (1) sombras ciruela frías vs luz ámbar — doble temperatura en cada frame; (2) cielo procedural de 2 paradas + niebla densa en vez de gradiente morado con estrellas; (3) amarillo único compartido sol-flor; (4) hoja oscura sobre suelo claro (profundidad por valor, no por saturación neón).

### 3a. Contraste WCAG (texto del mensaje final)

Texto real: "Yuli, que lo nuestro sea como estas flores amarillas: que crezca, que siempre busque la luz y que siga floreciendo año tras año."
Método: luminancia relativa + ratio `(L1+.05)/(L2+.05)`, calculado en Python.

| Texto | sobre skyH ch1 `#F7B267` | sobre skyH finale `#E8824F` | sobre ground `#7E9648` | sobre ground finale `#66763C` |
|---|---|---|---|---|
| `#2E2447` (propuesto) | **7.89 ✓** | **5.64 ✓** | 4.24 ✗ | 3.00 ✗ |
| `#FFFBF0` | 1.76 ✗ | 2.47 ✗ | 3.28 ✗ | 4.64 ✓ |

**Decisión:** el mensaje va en **marfil `#FFFBF0` sobre scrim oscuro** `rgba(46,36,71,.55)` difuminado (elíptico, solo tras el texto, sin caja ni bordes). El texto oscuro sobre el cielo medio del finale no pasaba ni se leía bien; el marfil sobre el scrim da ~8:1. El título "¿Me das la mano?" ya era marfil sobre el cenit (11.2:1) — ahora ambos van en claro y el sistema queda consistente. Tratamiento: `text-shadow: 0 1px 3px rgba(46,36,71,.8), 0 2px 24px rgba(46,36,71,.6)` + viñeta. Cumple "integrado en el mundo, sin modal" y ≥4.5:1 en su zona real de uso.

### 3b. Cuatro atmósferas (rampa suave, sin saltos)

Rampa continua: `skyTop #5B4D88→#554A82→#484074→#3D3357`, `skyHorizon #F7B267→#F6A76B→#EE9253→#E8824F`, `fogDensity .016→.018→.022→.030`, `sunIntensity 2.6→2.4→2.0→1.35`. Cada paso ≤ ~8% de cambio de tono: la transición de 3 s interpola linealmente sin salto.

```ts
import type { Atmosphere } from "@/types/journey";

export const artAtmospheres: {
  chapter1: Atmosphere; chapter2: Atmosphere; chapter3: Atmosphere; finale: Atmosphere;
} = {
  chapter1: {
    skyTop: "#5B4D88", skyHorizon: "#F7B267", sun: "#FFD666",
    fog: "#F4C7A1", fogDensity: 0.016,
    ground: "#7E9648", path: "#DDB07D", shadowTint: "#4A3552",
    sunIntensity: 2.6, ambientIntensity: 0.5,
  },
  chapter2: {
    skyTop: "#554A82", skyHorizon: "#F6A76B", sun: "#FFD166",
    fog: "#F1BE97", fogDensity: 0.018,
    ground: "#819A4C", path: "#D6A878", shadowTint: "#41314E",
    sunIntensity: 2.4, ambientIntensity: 0.55,
  },
  chapter3: {
    skyTop: "#484074", skyHorizon: "#EE9253", sun: "#FFCB66",
    fog: "#E6AC85", fogDensity: 0.022,
    ground: "#71813E", path: "#C79C6E", shadowTint: "#352948",
    sunIntensity: 2.0, ambientIntensity: 0.55,
  },
  finale: {
    skyTop: "#3D3357", skyHorizon: "#E8824F", sun: "#FFC978",
    fog: "#C99A95", fogDensity: 0.03,
    ground: "#66763C", path: "#B78D66", shadowTint: "#2E2447",
    sunIntensity: 1.35, ambientIntensity: 0.65,
  },
};

export const artFlowers = {
  sunflower: "#F2B705", sunflowerCenter: "#6B3F10",
  daisy: "#FFD84A", daisyCenter: "#E07B1A",
  tulip: "#FFBE1E",
  leaf: "#57702E", stem: "#4E6A2A",
  glove: "#FFFBF0", cuff: "#EDD9B4",
  textOnSky: "#FFFBF0",
  textScrim: "rgba(46,36,71,.55)",
} as const;
```

Pegar en `src/content/journey.config.ts`: `chapters[0].atmosphere = artAtmospheres.chapter1`, `[1] = chapter2`, `[2] = chapter3`, `finale.atmosphere = artAtmospheres.finale`, `glove = { fingerCount: 3, color: artFlowers.glove, cuffColor: artFlowers.cuff }`.

## PASO 4 — Lenguaje visual (verificable en captura)

1. **Hacer:** facetas planas visibles (`flatShading: true`, pétalo ≤ ~14 segmentos). **No hacer:** superficies lisas fotorrealistas ni `roughness < 0.8`.
2. **Hacer:** key cálida lateral-baja (azimut ~35°, elevación ~18°) color `sun` de la atmósfera activa. **No hacer:** luz cenital blanca ni 3+ luces.
3. **Hacer:** relleno frío desde el lado opuesto (`ambientIntensity` 0.5–0.65 con tinte `#6B6A9E` al 30%). **No hacer:** relleno blanco neutro.
4. **Hacer:** toda sombra con `shadowTint` del capítulo (ciruela). **No hacer:** sombras negras/grises (`#000`, `opacity` negra) — se comprueba con cuentagotas: el píxel de sombra debe tener R≠G≠B cálido-frío.
5. **Hacer:** cielo gradiente procedural de 2 paradas `skyTop→skyHorizon` + disco solar con halo. **No hacer:** imagen/HDRI/skybox o estrellas.
6. **Hacer:** niebla exponencial `fogDensity` 0.016→0.030 que oculta el borde del diorama a ~60 m. **No hacer:** horizonte recortado o mundo infinito visible.
7. **Hacer:** viñeta radial ≤15% en bordes + scrim oscuro difuminado `rgba(46,36,71,.55)` solo tras el texto claro. **No hacer:** tarjetas, glassmorphism, cajas, modales ni texto oscuro sobre cielo medio.
8. **Hacer:** polen escaso (≤400 escritorio / ≤150 móvil), puntos de 2–4 px color `sun` al 70%. **No hacer:** lluvia de partículas densa o bokeh fotográfico.
9. **Hacer:** siluetas gruesas redondeadas (tallo ≥0.06 m, pétalo con punta redonda) y 3 flores distinguibles por forma a 10 m. **No hacer:** pétalos finos grises ni flores solo distinguibles por color.
10. **Hacer:** variación por instancia: escala ±18%, rotación Y libre, tinte ±6% HSL con PRNG con semilla. **No hacer:** filas clonadas idénticas o simetría perfecta.
11. **Hacer:** camino de arena `path` de 1.6 m con borde irregular ±0.25 m y exclusión de flores <2.2 m del eje. **No hacer:** camino gris recto o flores pisando la senda.

## PASO 5 — Tipografía

### 5a. Texto en referencias
Ref-1: grotesca neutra pequeña ("Art director…", "Bringing depth…") — confianza **baja**, genérica de portfolio, no se adopta. Ref-2: **Newsreader** (Headline, conf. **alta**) + **Plus Jakarta Sans** (Body/Label, conf. **alta**) — se adopta Newsreader, se descarta Jakarta por genérica.

### 5b. Tres combinaciones (`next/font/google`, ES completo `¿¡áéíóúñü`, máx 2 familias, fuera de la lista prohibida)

| Combo | Display | Texto | Nota Typewolf |
|---|---|---|---|
| A | Fraunces variable (`SOFT`,`WONK`, 300–700) | Newsreader (+Italic 400) | Ambas en lista Typewolf 2026 ("newer releases really great"); editorial cálido |
| B | Instrument Serif 400 + Italic | Instrument Sans 400/500 | Pareja diseñada junta, pick Typewolf 2026; itálica muy expresiva |
| C | Bricolage Grotesque 500–700 | Alegreya 400/500 (+Italic) | Bricolage = pick Typewolf 2026 "wonky"; Alegreya humanista literaria, ES impecable |

Las tres cubren `latin + latin-ext` (verificado en Google Fonts: Fraunces, Newsreader, Instrument Serif/Sans, Bricolage Grotesque, Alegreya listan `latin-ext`, que incluye `ñ á é í ó ú ü ¿ ¡`).

### 5c. Cómo se ve cada uso

- **Título "¿Me das la mano?"** — Combo A: Fraunces 560, `SOFT 60, WONK 1`, `clamp(2.2rem, 6vw, 3.8rem)`, `line-height 1.05`, `letter-spacing -0.015em`, color `#FFFBF0` con sombra `0 2px 30px rgba(46,36,71,.6)`. B: Instrument Serif 400 `clamp(2.4rem,6.5vw,4rem)`. C: Bricolage 700 `clamp(2rem,5.5vw,3.2rem)` `tracking -0.01em`.
- **Mensaje final (~27 palabras, 2–3 líneas, sin caja):** Newsreader Italic 400 (A), `clamp(1.15rem, 2.6vw, 1.65rem)`, `line-height 1.4`, `max-width 34ch`, color `#FFFBF0` sobre scrim `rgba(46,36,71,.55)`; aparición por palabras (fade + rise 12 px, 550 ms, stagger 90 ms). B: Instrument Serif Italic. C: Alegreya Italic.
- **Botón "Volver a empezar":** texto 0.85rem, `letter-spacing .14em`, `uppercase`, pill outline `1px rgba(255,251,240,.7)`, sin fondo sólido; aparece con fade 800 ms tras 3 s del ramo.

### 5d. Recomendada: Combo A (Fraunces + Newsreader)

Porque: (1) Newsreader ya está en la referencia del autor; (2) Fraunces ya es la provisional de `src/app/fonts.ts` → fricción cero; (3) ejes `SOFT/WONK` dan lo artesanal del diorama sin infantilizar el guante Disney; (4) ambas variables = <80 KB con `display:swap`; (5) la itálica de Newsreader sostiene un mensaje de amor mejor que una sans geométrica.

```ts
// src/app/fonts.ts — reemplazar contenido actual
import { Fraunces, Newsreader } from "next/font/google";

export const fontDisplay = Fraunces({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-display",
  axes: ["SOFT", "WONK"],
  weight: ["300", "400", "500", "600", "700"],
});

export const fontText = Newsreader({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-text",
  style: ["normal", "italic"],
  weight: ["300", "400", "500", "600"],
});
```

## Vista previa

`docs/palette-preview.html` — standalone (solo `<link>` Google Fonts Fraunces+Newsreader): swatches con hex y rol, degradado `skyTop→skyHorizon` + niebla + sol del finale, franja suelo/camino, 3 flores + guante en SVG plano, mensaje final real sobre fondo finale.

## Decisiones clave (para aprobar)

1. Rampa ciruela→melocotón en 4 atmósferas + `fogDensity .016→.030`.
2. Amarillo único sol-flor; hoja oscura `#57702E` sobre suelo claro.
3. Texto marfil `#FFFBF0` sobre scrim oscuro (mensaje ~8:1, título 11.2:1).
4. Fraunces + Newsreader; nada de la lista prohibida.
5. Pegar bloques TS de arriba en `journey.config.ts` + `fonts.ts` (H5).

---

## ERRATA — leída antes de usar este documento

Este documento se escribió para proponer, no para ejecutarse tal cual. Al
implementarlo aparecieron **un bloqueante y dos desviaciones**. Si vas a copiar
el bloque de §5d, usa la versión corregida de abajo.

### 1. El bloque de `fonts.ts` de §5d rompe el build

§5d pasa a `Fraunces` `axes: ["SOFT", "WONK"]` **y** `weight: ["300"…"700"]` en
la misma llamada. `next/font` lo rechaza:

```js
// next/dist/compiled/@next/font/dist/google/validate-google-font-function-call.js:81
if (axes) {
  if (weights[0] !== 'variable') {
    nextFontError('Axes can only be defined for variable fonts when the
                   weight property is nonexistent or set to `variable`.')
  }
}
```

TypeScript **no lo detecta**: el `.d.ts` tipa `weight` y `axes` como campos
independientes. El error sale del loader, en build.

**Arreglo: quitar `weight` de las dos llamadas.** Ambas familias son variables,
así que queda un archivo variable por subset en vez de 5 (Fraunces) y 8
(Newsreader), y `wght` sigue disponible continuo. Medido: 9 `@font-face` totales.

### 2. `subsets: ["latin", "latin-ext"]` sobra

§5b dice que `latin-ext` cubre `ñ á é í ó ú ü ¿ ¡`. En realidad esos están todos
en U+0000-00FF, o sea el subset `latin`. Y Next precarga *todos* los subsets que
le des:

| `subsets` | Preloads | Peso por carga |
|---|---|---|
| `["latin", "latin-ext"]` | 6 | 309.5 KB |
| `["latin"]` | 3 | **180.4 KB** |

La proyección de "<80 KB" de §5d no se sostiene tal cual; el número real es
180.4 KB, y sigue cabiendo de sobra en el presupuesto de 5 MB.

### 3. Los nombres `--font-*` colisionan con Tailwind

§5d usa `variable: "--font-display"` / `"--font-text"`. Tailwind v4 reserva
`--font-*` como namespace de `@theme`, así que se pisan. Usa `--ff-display` y
`--ff-text`, y declara `@theme { --font-display: …; --font-body: …; }` para que
`components/ui/` tenga las utilidades `font-display` y `font-body`.

### 4. Tres cifras de la tabla de contraste de §3a no cuadran

Recalculadas con la misma fórmula que §3a declara usar:

| Fondo | Este doc | Recalculado | Δ |
|---|---|---|---|
| `skyHorizon` ch1 `#F7B267` | 7.89 | 7.89 | — |
| `skyHorizon` finale `#E8824F` | 5.64 | **5.30** | −0.34 |
| `ground` ch1 `#7E9648` | 4.24 | **4.35** | +0.11 |
| `ground` finale `#66763C` | 3.00 | **2.89** | −0.11 |

**La decisión de §3a se sostiene.** Verificada la opción elegida (marfil sobre el
scrim `rgba(46,36,71,.55)`): **5.08 / 6.47 / 7.22 / 8.83** en los cuatro fondos.
Peor caso 5.08, sobre el 4.5 que pide el brief. El título a 11.22 sí coincide.

### Versión corregida de `src/app/fonts.ts`

```ts
import { Fraunces, Newsreader } from "next/font/google";

export const fontDisplay = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-display",
  axes: ["SOFT", "WONK"],
});

export const fontText = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--ff-text",
  style: ["normal", "italic"],
});
```

Detalle completo en `docs/DECISIONS.md`: D-016 (adopción), D-017 (el bug),
D-018 (subsets y nombres), D-019 (contraste).
