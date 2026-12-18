# Hitos

Antes de cada commit: `npm run lint && npm run typecheck && npm run build`.

## Sesiones (D-021)

Los hitos conservan su número, pero los de poca carga visual se agrupan. Cada
sesión cierra con un commit `feat:` y el tag del **último** hito que incluye.
Las sesiones de arte se trabajan con esfuerzo alto y se comparan con
`docs/references-img/` (D-022).

| Sesión | Hitos | Esfuerzo | Tag |
|---|---|---|---|
| 1 | H1 + H2 (+ audio básico de H8) | normal | `hito-2` |
| 2 | H3 flores (`/lab`) | **alto** | `hito-3` |
| 3 | H4 campos instanciados + viento | normal/alto | `hito-4` |
| 4 | H5 pasada de arte | **alto** | `hito-5` |
| 5 | H6 mano guante | **alto** | `hito-6` |
| 6 | H7 ramo + mensaje en el mundo (+ polen y reduced-motion de H8) | **alto** | `hito-8` |
| 7 | H9 + H10 móvil, rendimiento, pulido y despliegue ✅ | normal | `hito-10` |

Aprobación visual (H3, H5): se comparan capturas con las referencias; el autor da
el visto bueno final, sin bloquear la sesión siguiente.

---

## H0 — Andamiaje y contratos ✅

`create-next-app` (TS, ESLint, Tailwind, `src/`, App Router, Turbopack, alias
`@/*`), dependencias exactas, estructura de carpetas, tipos, config,
`validateConfig`, docs, `CLAUDE.md`, `README.md`, script `typecheck`.

- [x] `npm run lint && npm run typecheck && npm run build` en verde
- [x] `/` muestra una página vacía con `<html lang="es">` y `noindex, nofollow`
- [x] `validateConfig` verificado también en negativo (detecta rangos
      desordenados/solapados, `count <= 0`, `spread` invertido)
- [x] `git init`, commit `chore: hito 0`, tag `hito-0`

**Pendiente de H0:** nada.

### H0.1 — Paleta y tipografía definitivas ✅

Commit de datos (sin tag: los tags son por hito). Adopta la propuesta de
`docs/ART_PROPOSAL.md` — 7 tokens, 4 atmósferas, Fraunces + Newsreader — y corrige
el bug de `next/font` que traía (`weight` + `axes` rompía el build), el peso de
precarga (309.5 → 180.4 KB) y tres cifras de la tabla de contraste. Detalle en
`docs/DECISIONS.md` (D-016 a D-019).

- [x] `npm run lint && npm run typecheck && npm run build` en verde
- [x] `validateConfig` sigue pasando con las 4 atmósferas nuevas
- [x] H5 conserva su alcance: cielo procedural, niebla, `shadowTint` en la luz y
      transiciones de atmósfera. Ya no cambia la paleta.

---

## H1 — Blockout del mundo ✅ (sesión 1, tag `hito-2`)

- [x] Recorrido completo en ~54 s (117.7 m), un color y volumen de bloque por capítulo
- [x] Sin re-renders por frame: `progress`, `timeScale` y cámara en refs + `useFrame`
- [x] `?debug`: 6–10 draw calls, ≤ 34k triángulos, 60 FPS (Chrome con GPU)


Canvas cliente, cámara perspectiva, suelo, camino curvo, cubos grises por campo
colocados con `scatter` según `chapters`, niebla y luces básicas. La cámara avanza
sola por la curva.

- `engine/pathCurve.ts`: `CatmullRomCurve3` + tabla de longitudes de arco.
- `engine/prng.ts`: PRNG con semilla (determinista).
- `engine/scatter.ts`: dispersión lateral con exclusión del corredor del camino.
- `engine/quality.ts`: detección de tier.
- `hooks/useJourney.ts`: etapa y `progress` en refs.
- `components/experience/`: `FlowerJourney`, `FirstPersonRig`, `Path`, `Field`,
  `Sky`, `Lighting`.

**Hecho cuando:** se recorre el camino completo en ~54 s, con 3 colores de cubos
distintos por capítulo, sin re-renders de React por frame.

## H2 — Estados, UI y pausa ✅ (sesión 1, tag `hito-2`)

- [x] intro → hand → walking → handoff → bouquet → reinicio, 3 ciclos seguidos
      sin fugas (`gl.info.memory` estable en 10 geometrías / 3 texturas)
- [x] Espacio y mantener presionado; `timeScale` llega a 0 en ~0.7 s
- [x] Audio: una sola instancia, fade, silencio, `visibilitychange`
- Pendiente para H6/H7: la esfera es la mano y los bloques son el ramo; el
  mensaje sigue en overlay


Máquina de estados, `Intro` con "¿Me das la mano?", mano placeholder (esfera),
clic → `walking`, Espacio y mantener-presionado con suavizado, fin de camino →
`handoff` → `bouquet` placeholder, mensaje en overlay, "Volver a empezar" con
transición.

**Hecho cuando:** el ciclo completo se repite 3 veces seguidas sin fugas ni
estados rotos.

## H3 — Laboratorio de flores ✅ (sesión 2, tag `hito-3`)

- [x] Recetas de girasol, margarita y tulipán en `engine/flowers/` (TS puro): una
      `BufferGeometry` por flor con color por vértice, en variantes `field` y `hero`
- [x] Presupuesto medido (contador del `/lab`, cuadra con `gl.info`):

  | Flor | Campo | Tope | Héroe | Tope |
  |---|---|---|---|---|
  | Girasol | 234 | 250 | 1292 | 1500 |
  | Margarita | 112 | 120 | 1000 | 1500 |
  | Tulipán | 120 | 120 | 642 | 1500 |

- [x] `/lab` solo en dev (404 en producción), Leva generado desde las recetas, vista
      por flor y parcela a 10 m, fondo del capítulo 1 o neutro, sol orientable
- [x] dispose: 7 geometrías estables tras 5 cambios de parámetro y 10 de vista (D-037)
- [x] 6 rondas de comparación con las referencias; las hojas finales están en
      `docs/captures/h3/`
- [x] Aprobación visual del autor (2026-12-16), con la margarita en blanco
      (D-038) y el tulipán con la base de `sunflowerCenter` (D-039); antes/después
      en `docs/captures/h4/`
- [x] `FLOWER_BLOCKOUT` y los cubos de `Field.tsx` (D-035): eliminados en H4


`/lab` con Leva; recetas procedurales de girasol, margarita y tulipán; geometría
fusionada con colores por vértice.

**Hecho cuando:** el autor aprueba visualmente las 3 flores y cumplen el
presupuesto de triángulos.

## H4 — Campos instanciados ✅ (sesión 3, tag `hito-4`)

- [x] Cubos → `buildFlower(type, "field")` en un `InstancedMesh` por chunk de
      ~12 m (12 chunks), dispersión con semilla, escala ± 18 %, orientación y
      brillo por instancia, `computeBoundingSphere` por chunk (D-041)
- [x] P-6 cerrado: girasoles hacia el camino con desviación con semilla (D-040)
- [x] Viento con `onBeforeCompile` (+ `customDepthMaterial`: la sombra se mueve),
      peso por altura, fase por instancia, un único uniform de tiempo que sigue
      en pausa (D-042)
- [x] Tiers high 1.0 / medium 0.6 / low 0.35; `?debug&tier=` para medir (D-043)
- [x] Medido en producción con GPU real (D-044): high 22 draw calls, 290.618
      triángulos, 60 FPS; low 16 / 65.318 / 60 FPS. 3 ciclos sin fugas en high y
      low (`geo/tex` 10/3 y 10/1 estables)
- [x] Capturas desde el camino en los 3 capítulos: `docs/captures/h4/`
- Pendiente para H5: relleno de las caras a contraluz. Para H9: `medium` pasa
  del presupuesto móvil de triángulos (174k > 150k) (D-044)


Reemplazar cubos por `InstancedMesh` por chunk, dispersión con semilla, variación
de escala/rotación/tinte, viento en el vertex shader, tiers de calidad.

**Hecho cuando:** 60 FPS en escritorio, y `?debug` reporta números dentro del
presupuesto.

## H5 — Pasada de arte ✅ (sesión 4, tag `hito-5`)

- [x] Sol en cuadro (32° a la izquierda, disco a 14°, luz a 22°) (D-045)
- [x] Cielo procedural: degradado `skyHorizon → skyTop`, disco con corona y
      bruma que comparte función con la niebla; sin línea en el horizonte (D-046)
- [x] Luz: relleno y rebote derivados de la atmósfera, translucidez de pétalos y
      hojas, sombra con tinte de `shadowTint`; nada cae a negro (D-046, D-047)
- [x] Tone mapping Neutral (A/B frente a ACES) (D-049)
- [x] Transiciones: todo lee de `live` (`dampLiveAtmosphere`) + ráfaga de viento
      al cambiar de capítulo (D-053)
- [x] Densidad: relleno de matas de 9 triángulos en los mismos chunks, por tier,
      con semidisco tras el final y alfombra lejana en el terreno (D-050, D-052)
- [x] Suelo en valle suave y camino con borde irregular, todo por vértice, sin
      texturas (D-050, D-051)
- [x] Viñeta CSS y scrim difuminado en el mensaje final y en el título de la
      intro; contraste p5 ≥ 4.5 medido (D-054)
- [x] Textos de la margarita blanca en ART_DIRECTION §3/§4 y README (D-038)
- [x] 4 rondas comparadas con las refs. 3, 4 y 5 (D-055); hojas en
      `docs/captures/h5/`
- [x] Medido en producción (D-057): high 41 draw calls / 385.520 triángulos /
      60 FPS; low 33 / 96.680 / 60 FPS; 3 ciclos sin fugas en cada tier
- [x] Visto bueno del autor sobre las hojas de `docs/captures/h5/` (sesión 5)
- Para H9: medir `medium` (D-057)

Cielo procedural (2 paradas + disco solar con halo), niebla exponencial, luz con
sombras de color, transiciones de atmósfera entre capítulos, viñeta, scrim del
texto. **La paleta y la tipografía ya están cerradas desde H0.1**; aquí solo se
implementa el look. Requiere la aprobación del autor sobre el resultado.

## H6 — Mano guante ✅ (sesión 5, tag `hito-6`)

- [x] Guante procedural de caricatura: palma de almohada, 3 dedos + pulgar de
      punta redonda, puño con borde doblado y costuras. 1272 triángulos
      (≤ 3000), sin `.glb` ni esqueleto (D-058)
- [x] Poses por direcciones en el espacio de la cámara: `float`, `beckon`,
      `open`, `shake`, `grip`, `catch`, `hold`, `offer` (D-059)
- [x] Material del mundo con `lift`: el marfil no cae a gris a contraluz (D-060)
- [x] Intro: flota con el reloj real. Con hover o foco se inclina hacia el
      cursor y saluda. El botón accesible sigue en `ui/Intro` (D-063)
- [x] `hand`: se acerca, gira la palma, aprieta con rebote y tira hacia el hueco
      de caminar (D-062)
- [x] `walking`: va abajo a la derecha y tira al ritmo del paso del rig. En
      pausa el paso se detiene y la flotación sigue (D-063)
- [x] Una flor héroe por campo: se desprende, el guante la atrapa, la guarda en
      el puño y te vuelve a tomar la mano. El manojo (1 → 3) asoma del puño
      (D-061)
- [x] `handoff`/`bouquet`: saca el manojo y lo ofrece. La costura `HandSeam`
      queda lista para H7 (D-061)
- [x] GSAP: timelines en pausa, arrastradas por `stageTime` o por metros, solo
      sobre refs, con `useGSAP` y revert. Con reduced-motion: flotación × 0.3,
      sin saludo ni rebotes y transiciones × 0.6 (D-062)
- [x] `/lab` → vista `guante`, con la receta y la pose en Leva (D-058, D-059)
- [x] `?debug&at=hand:t|handoff:t` y línea `gsap` en el panel (D-064)
- [x] 3 rondas en `/lab` y 3 en el recorrido (D-065). Hojas en
      `docs/captures/h6/`
- [x] Medido en producción (D-066):
  - high: 68 draw calls, 391.918 triángulos, 60 FPS;
  - low: 47 draw calls, ~101k triángulos, 60 FPS;
  - 3 ciclos sin fugas en cada tier (`geo/tex` y `gsap` estables).
- [x] Visto bueno del autor sobre las hojas de `docs/captures/h6/` (sesión 6)

Modelo procedural, flotación, reacción al hover, animación de tomar la mano,
acompañar durante el camino, recoger una flor por campo.

## H7 — Entrega y ramo interactivo ✅ (sesión 6, tag `hito-8`)

- [x] Ramo de 21 flores héroe (5 girasoles, 9 margaritas, 7 tulipanes, desde
      `bouquetCount`), en una cúpula con los tipos mezclados, corona de 8 hojas
      y tallos que se juntan en el puño. Son 3 `InstancedMesh` + corona (D-067)
- [x] Entrega al centro y más cerca. Las 3 flores recogidas pasan del manojo a
      su hueco y las otras 18 brotan del puño. Va con resplandor tardío (`lift`)
      y soplo de polen (D-068)
- [x] Pendientes de H6: la flor plantada destaca (más grande, `lift`, halo de
      polen), el `tuck` va erguido y las ya guardadas no se tumban mientras el
      guante se abre (D-068)
- [x] Interacción:
  - hover y toque mecen la flor bajo el puntero;
  - mantener = oler (el guante acerca el ramo, con polen);
  - arrastrar o usar las flechas = girar, con límites de ±40° / ±12°.

  Es un `<button>` con `aria-label` en `ui/`, con teclado (D-071)
- [x] Mensaje en el mundo: troika (Newsreader Italic 400 en woff, D-069). Aparece
      por palabras, con halo y bruma de `textScrim`. Contraste medido: caja p5
      4.63 y glifos p5 7.90 (D-070). `FinalMessage` queda `sr-only`
- [x] 2 rondas de composición, 2 de interacción y 4 del mensaje (D-074). Hojas
      en `docs/captures/h7/`
- [x] Medido en producción (D-075):
  - high: 69 draw calls, 392.718 triángulos, 60 FPS;
  - low: 48 draw calls, 101.106 triángulos, 60 FPS;
  - 3 ciclos con hover, oler y girar antes de reiniciar, sin fugas.
- [x] Visto bueno del autor sobre las hojas de `docs/captures/h7/` (sesión 7)

## H8 — Audio y ambiente (repartido) ✅ (sesiones 1 y 6, tag `hito-8`)

Música con fade, botón de silencio y `visibilitychange` → **sesión 1**.
Polen, sonidos opcionales y `prefers-reduced-motion` → **sesión 6**, con H7.

- [x] Polen instanciado, una draw call, todo en el vertex shader (D-072):
  - tres grupos: ambiente por capítulo, halo de la flor que toca y ramo;
  - se intensifica al oler y al brotar;
  - 400 partículas en high y 150 en medium/low.
- [x] Sonido de oler opcional (P-3 cerrado, D-071): si falta el archivo, hay
      silencio.
- [x] `prefers-reduced-motion` en toda la experiencia (D-073).

## H9 — Móvil y rendimiento ✅ (sesión 7, tag `hito-10`)

- [x] Vertical (D-078): con `portraitFraming`, la mano y el ramo se alejan por
      su línea de visión y el lateral se acerca al centro.
  - El ramo deja aire a los lados y la mano de `walking` queda en cuadro.
  - La pista y «Volver a empezar» van en una línea, bajo el guante, y
    «Silenciar» va arriba en vertical.
  - Hojas en 390 × 844 y 360 × 780: `docs/captures/h9/`.
- [x] Gestos táctiles por CDP: mantener = pausa (el viento sigue); en el ramo,
      un toque mece, mantener huele y deslizar gira.
- [x] Mínimos del primer ciclo (D-077):
  - eran sobre todo las capturas de CDP; el tirón real eran 100–117 ms al
    llegar al final;
  - `Precompile` lo elimina (0 frames de más de 50 ms en el A/B).
- [x] `medium` medido y dentro del presupuesto móvil (D-077):
  - sin sombras de flores de campo y multiplicador 0.5;
  - 136.7k / 61 en escritorio; 131.6k / 55 en móvil con CPU × 4, p5 52.
- [x] Auditoría de carga (D-080):
  - 614 KB antes del clic; el audio (1.7 MB), solo tras el clic;
  - la itálica ya no se precarga (P-2, 180.4 → 118.0 KB);
  - geometrías estables en 3 ciclos por tier.
- [x] Bruma del horizonte (D-079): la niebla se mezcla hacia el cielo bajo y el
      muro rosado desaparece. Antes y después en `docs/captures/h9/h9-bruma`.
- [x] `dpr` en caliente con `PerformanceMonitor` (pendiente desde D-043).
- Fuera: `smell.ogg`/`.m4a` (opcional del autor).

Pendientes que dejó la sesión 6 (D-075, D-076), ya resueltos:

- **Vertical**:
  - el ramo llena el ancho;
  - «Volver a empezar» cae sobre el guante;
  - la pista ocupa dos líneas.

  El mensaje ya se adapta (≈ 20 px a 390 × 844, caja p5 5.16).
- **Bruma del horizonte**: se lee como un muro rosado en el capítulo 2 y en el
  final (opcional de H7, no hecho).
- **Mínimos de FPS aislados** en el primer ciclo de high (15 y 33): precompilar
  programas.
- **Archivos de audio**: `smell.ogg`/`.m4a`, si el autor quiere sonido de oler.

## H10 — Pulido y despliegue ✅ (sesión 7, tag `hito-10`)

- [x] Metadatos: «Para Yuli», descripción, `theme-color` del cielo de la
      intro. Iconos procedurales con `next/og` desde la config. `noindex` en
      meta, `robots.txt` y `X-Robots-Tag` (D-081)
- [x] Pantalla de carga: `LoadingSky`, el cielo de la intro con el sol que
      respira, hasta que el mundo precompila. La mano no responde antes (D-080)
- [x] Error boundary y detección de WebGL: el mensaje final en 2D sobre el
      cielo de la intro, probado sin WebGL (D-080)
- [x] README final: qué es, cómo correrlo, cómo cambiar texto y colores, cómo
      desplegar
- [x] GitHub (privado) + Vercel: cada push a `main` despliega (D-081)
