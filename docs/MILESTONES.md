# Hitos

Un hito = una sesión, un commit, un tag `hito-N`.
Antes de cada commit: `npm run lint && npm run typecheck && npm run build`.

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

## H1 — Blockout del mundo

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

## H2 — Estados, UI y pausa

Máquina de estados, `Intro` con "¿Me das la mano?", mano placeholder (esfera),
clic → `walking`, Espacio y mantener-presionado con suavizado, fin de camino →
`handoff` → `bouquet` placeholder, mensaje en overlay, "Volver a empezar" con
transición.

**Hecho cuando:** el ciclo completo se repite 3 veces seguidas sin fugas ni
estados rotos.

## H3 — Laboratorio de flores

`/lab` con Leva; recetas procedurales de girasol, margarita y tulipán; geometría
fusionada con colores por vértice.

**Hecho cuando:** el autor aprueba visualmente las 3 flores y cumplen el
presupuesto de triángulos.

## H4 — Campos instanciados

Reemplazar cubos por `InstancedMesh` por chunk, dispersión con semilla, variación
de escala/rotación/tinte, viento en el vertex shader, tiers de calidad.

**Hecho cuando:** 60 FPS en escritorio, y `?debug` reporta números dentro del
presupuesto.

## H5 — Pasada de arte

Cielo procedural (2 paradas + disco solar con halo), niebla exponencial, luz con
sombras de color, transiciones de atmósfera entre capítulos, viñeta, scrim del
texto. **La paleta y la tipografía ya están cerradas desde H0.1**; aquí solo se
implementa el look. Requiere la aprobación del autor sobre el resultado.

## H6 — Mano guante

Modelo procedural, flotación, reacción al hover, animación de tomar la mano,
acompañar durante el camino, recoger una flor por campo.

## H7 — Entrega y ramo interactivo

Ramo con flores "héroe", la mano lo ofrece, atmósfera de resplandor tardío,
hover/toque, mantener = oler (polen + sonido opcional), arrastre con límites,
mensaje en el mundo.

## H8 — Audio y ambiente

Música con fade, botón de silencio, polen, sonidos opcionales,
`prefers-reduced-motion`.

## H9 — Móvil y rendimiento

Encuadre vertical, gestos táctiles, tiers, auditoría de geometrías y carga,
prueba con CPU/GPU limitadas.

## H10 — Pulido y despliegue

Metadatos, favicon, pantalla de carga con `Suspense`, error boundary, README
final, GitHub + Vercel, `noindex`.
