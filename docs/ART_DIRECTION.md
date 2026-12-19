# Dirección de arte

> Estado: **paleta y tipografía aprobadas**. Derivadas de las 6 imágenes de
> `docs/references-img/` por colorimetría y análisis tipográfico. El razonamiento,
> la colorimetría cruda y la vista previa están en `docs/ART_PROPOSAL.md`; las
> correcciones de implementación, en `docs/DECISIONS.md` (D-016 a D-019).
> Este archivo no se edita sin que lo pida el autor.

## 1. Norte

> *"Menos una página web con flores, más una pequeña experiencia que alguien
> atraviesa y recuerda."*

Diorama 3D **low-poly**, estilizado, `flatShading`, formas geométricas limpias.
Siluetas gruesas y redondeadas. Un atardecer cálido que va del dorado al violeta.

## 2. Reglas no negociables

- `flatShading` siempre. Sin brillos plásticos ni metálicos.
- **Sombras con color** (`shadowTint`), nunca negras. Luz cálida de atardecer +
  relleno frío.
- Cielo con **gradiente procedural** (nunca imagen), niebla para esconder el fin
  del mundo, viñeta suave.
- **Cero** estética genérica: nada de tarjetas, glassmorphism, degradados morados
  genéricos, botones enormes, Inter/Roboto/Arial, layouts de dashboard.
- El mensaje va **integrado en la escena**: tipografía con carácter, aparición
  suave, sombra o viñeta para legibilidad. **Sin caja ni modal.**
- Todo color sale de tokens (`journey.config.ts` o recetas). **Sin hex sueltos en
  componentes.**
- Paleta total: **5–7 colores** base.

## 3. Paleta

**6 colores base + `shadowTint`.** Todos salen de `artAtmospheres` y
`artFlowers` en `src/content/journey.config.ts` — de ahí hay que leerlos, nunca
escribirlos en un componente.

| Nombre | Hex | Rol (token) | Por qué |
|---|---|---|---|
| Dusk | `#2E4B93` | `skyTop` (rampa) | Índigo profundo: el cielo alto de las refs. 4/5; contra el naranja da la doble temperatura sin pasar por malva (D-082) |
| Ember | `#FB9D47` | `skyHorizon` (rampa) | Naranja-dorado intenso; complementario del verde oliva y del índigo (D-082) |
| Butter | `#FFC82E` | `sun` + familia pétalo | Sol y flor comparten tinte = unidad mundo-flor |
| Haze | `#F3BB86` | `fog` (rampa) | Niebla dorada que funde el diorama; aclara sin blanquear ni rosar (D-082) |
| Olive | `#7E9648` | `ground` (rampa) | Contrasta con el pétalo por **luminosidad**, no por saturación |
| Sand | `#DDB07D` | `path` (rampa) | Camino legible entre oliva y niebla; oscurece en el final |
| Shade | `#2E2447` | `shadowTint` | Sombra ciruela fría, **nunca `#000`**: doble temperatura en cada frame. Ya no se usa detrás del texto (D-092) |

Derivados de flor y guante. No cuentan como base, son tintes de los anteriores:

| Token | Hex | De |
|---|---|---|
| girasol / centro | `#F2B705` / `#6B3F10` | Butter − luminosidad / tierra medida |
| margarita / centro | `#FFFBF0` / `#FFD84A` | marfil del guante y del texto / Butter + luz (D-038) |
| tulipán | `#FFBE1E` | entre girasol y margarita: se distingue por silueta, no solo por color |
| hoja / tallo | `#57702E` / `#4E6A2A` | verdes medidos oscurecidos para recortar sobre Olive |
| guante / puño | `#FFFBF0` / `#EDD9B4` | marfil cálido, no blanco quirúrgico |
| texto sobre cielo | `#FFFBF0` | — |
| scrim de texto | `rgba(36,48,106,.65)` | azul noche: `skyTop` del final al 65% (D-092) |
| halo de las letras | `#24306A` (`textShade`) | el mismo `skyTop` del final, por referencia; no es un color nuevo (D-092) |

**Por qué no es genérico:** (1) sombras ciruela frías contra luz ámbar — doble
temperatura en cada frame; (2) cielo procedural de 3 paradas (horizonte → banda de
sol → índigo, mezcladas en lineal) y niebla densa en vez de degradado morado con
estrellas; (3) un único amarillo compartido sol-flor; (4) hoja oscura sobre suelo
claro: profundidad por valor.

### 3a. Rampa de atmósfera

Rampa continua, sin saltos. Cada paso cambia el tono ≤ ~8%, así que la
transición de 3 s interpola linealmente sin salto perceptible.

| | cap. 1 | cap. 2 | cap. 3 | finale |
|---|---|---|---|---|
| `skyTop` | `#30509A` | `#2E4B93` | `#2A4487` | `#24306A` |
| `skyHorizon` | `#FDA74A` | `#FB9D47` | `#F58C40` | `#EE7A3E` |
| `sun` | `#FFD45E` | `#FFD05E` | `#FFC95C` | `#FFC56A` |
| `fog` | `#F6C58E` | `#F3BB86` | `#ECA87A` | `#D99A7E` |
| `fogDensity` | 0.016 | 0.018 | 0.022 | 0.030 |
| `sunIntensity` | 2.6 | 2.4 | 2.0 | 1.35 |

### 3b. Legibilidad del texto

Contraste verificado (WCAG, luminancia relativa). **Texto oscuro NO sirve**: falla
contra el suelo.

Texto `#FFFBF0` sobre el scrim azul noche `rgba(36,48,106,.65)`, medido en
pantalla (p5, producción; D-092):

| Texto | Escritorio (high) | 390 × 844 (low) |
|---|---|---|
| Título de la intro | 4.83 | 4.65 |
| Mensaje final | 6.30 | 7.39 |
| Frases del ramo (al azar) | 5.22–11.37 | 5.70–9.51 |
| «Cultivando flores…» (carga, D-093) | 4.80 | 4.58 |
| `#FFFBF0` directo sobre `skyTop` del final | 11.91 (cálculo) | — |

Regla: **el texto va en marfil, nunca oscuro.** El scrim es elíptico, solo tras
el texto, difuminado, sin caja ni bordes. El halo de las letras es azul noche
(`textShade`), no `Shade`: contra el cielo índigo, el berenjena anterior se leía
como una mancha morada (D-092). Las etiquetas pequeñas («Volver a empezar»,
silencio, pausa y pista del ramo) todavía usan `Shade`.
La versión anterior (berenjena `rgba(46,36,71,.55)`) está en D-019 y D-087. En
pantalla manda la medición sobre la captura (p5 ≥ 4.5).

## 4. Recetas de flores

Los detalles se afinan en `/lab` (H3) con aprobación visual del autor.

- **Girasol**: disco central oscuro con relieve, 2 anillos de 16–21 pétalos planos
  y ligeramente curvados, cabeza inclinada hacia el sol, tallo grueso, 2 hojas.
  Presupuesto: ≤250 triángulos.
- **Margarita blanca** (D-038): 12–16 pétalos finos radiales, centro amarillo en cúpula,
  tallo corto. Presupuesto: ≤120 triángulos.
- **Tulipán amarillo**: copa de 6 pétalos (3 exteriores + 3 interiores)
  semiabiertos, 2 hojas largas. Presupuesto: ≤120 triángulos.

Todas procedurales (geometría de Three.js con recetas paramétricas). `.glb` solo
si más adelante hace falta.

## 5. Mano (guante)

Blanco, redondeada, guante estilo Disney: palma redondeada, dedos gruesos con
puntas redondas, puño con borde doblado. 3 dedos + pulgar (`fingerCount`). 3D pero
sin `.glb` de la mano: se anima por jerarquía de grupos rotados (curl por dedo),
sin esqueleto. Presupuesto: ≤3000 triángulos.

## 6. Ramo

Flores "héroe" (20–40 en total, uno por campo = 21 con los valores actuales de
`bouquetCount`), **no** las instanciadas del campo. Una flor por campo se
desprende y viaja a la mano durante el recorrido. Presupuesto: ≤1500 triángulos
por flor héroe.

## 7. Tipografía

**Aprobado: 2 familias, el máximo que permite el brief.**

| Rol | Familia | Origen | Cómo se usa |
|---|---|---|---|
| Display | **Fraunces** | Propuesta del autor, variable con `SOFT` + `WONK` | Título "¿Me das la mano?" |
| Texto | **Newsreader** | Ref-2 del autor, confianza alta | Cuerpo y mensaje final, en **itálica** |

Ambas vía `next/font/google` en `src/app/fonts.ts`, variables y con
`subsets: ["latin"]`. Los ejes `SOFT`/`WONK` de Fraunces le dan lo artesanal del
diorama sin infantilizar el guante. La itálica de Newsreader sostiene un mensaje
de amor mejor que una sans geométrica.

Se descartó **Plus Jakarta Sans** (Ref-2) por genérica, y con ella toda la lista
prohibida: Inter, Roboto, Arial, y cualquier serif genérica de UI.

Tratamiento, por uso:

- **Título** — Fraunces 560 con `SOFT 60, WONK 1`, `clamp(2.2rem, 6vw, 3.8rem)`,
  `line-height 1.05`, `letter-spacing -0.015em`, marfil con sombra en `Shade`.
- **Mensaje final** — Newsreader *italic* 400, `clamp(1.15rem, 2.6vw, 1.65rem)`,
  `line-height 1.4`, `max-width 34ch`, marfil sobre el scrim. Aparece por palabras
  (fade + rise 12 px, 550 ms, stagger 90 ms).
- **Botón "Volver a empezar"** — 0.85rem, `letter-spacing .14em`, `uppercase`,
  pill outline `1px rgba(255,251,240,.7)`, sin fondo sólido; aparece con fade
  800 ms tras 3 s del ramo.

Detalle de implementación: **no declarar `weight` en `next/font` junto a `axes`**
(revisa `docs/DECISIONS.md`, D-017). Las variables CSS son `--ff-display` y
`--ff-text`; Tailwind las expone como `font-display` y `font-body`.

## 8. Atmósfera por capítulo

Cada capítulo tiene su `Atmosphere` completa (`skyTop`, `skyHorizon`, `sun`,
`fog`, `fogDensity`, `ground`, `path`, `shadowTint`, `sunIntensity`,
`ambientIntensity`). Entre capítulos se interpolan todos los valores, con ráfaga
de viento en la transición. `fogDensity` sube en el final (0.018 → 0.03) para
cerrar el claro.

## 9. Checklist antes de dar por bueno un hito visual

- [ ] ¿Se lee el texto sin caja ni tarjeta?
- [ ] ¿Algún hex suelto en un componente?
- [ ] ¿Sombras negras en vez de `shadowTint`?
- [ ] ¿Se siente low-poly o "asset de stock"?
- [ ] ¿La paleta se sostiene en 5–7 colores?
- [ ] ¿Los FPS están dentro de `docs/PERFORMANCE.md`?
