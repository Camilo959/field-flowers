

## 0. Instrucciones para Claude Code (lee esto primero)

Tu tarea en esta sesión es la **Sesión 0 = Hito 0**. No implementes escena 3D, flores, mano, cámara ni audio. Solo:

1. Leer este archivo completo.
2. Entrar en **modo plan**. Antes de planear, verifica versiones reales con `npm view <paquete> version peerDependencies` (no confíes en tu memoria): `next`, `react`, `three`, `@types/three`, `@react-three/fiber`, `@react-three/drei`, `gsap`, `@gsap/react`, `leva`.
   - La major de `@react-three/fiber` debe corresponder a la major de `react` (R3F 9 ↔ React 19; R3F 8 ↔ React 18). La major de `drei` debe corresponder a la de `fiber`.
   - Instala con `--save-exact` (sin `^`).
3. Presenta un plan con: archivos a crear, versiones que fijarás, y **máximo 5 preguntas bloqueantes**. Espera mi aprobación.
4. Ejecuta el plan y cumple los entregables de la sección 13.

Si una decisión menor no está cubierta, decide, y regístrala en `docs/DECISIONS.md` (fecha, decisión, motivo). No me interrumpas por cosas menores.

---

## 1. Concepto

Un regalo para **Yuli**, la novia del autor. Es una **pequeña historia interactiva**, no una landing page.

1. Una mano flotante con guante estilo Disney me pregunta: **"¿Me das la mano?"**
2. Hago clic: la mano toma mi mano y me lleva, en primera persona, por un camino entre tres campos de flores amarillas (girasoles, margaritas, tulipanes) durante un atardecer cálido.
3. En cada campo, una flor se desprende y viaja hacia la mano.
4. Al final del camino la cámara se detiene, la mano me suelta y me entrega un **ramo con las flores de todos los campos**.
5. La cámara queda quieta. Puedo tocar, "oler" y girar el ramo. Mientras interactúo, un mensaje está visible en el mundo.
6. Un botón sutil permite **volver a empezar** con una transición limpia.

Principio rector: *"Menos una página web con flores, más una pequeña experiencia que alguien atraviesa y recuerda."*

Uso: **una sola persona, una sola vez por sesión**. No hay multiusuario, cuentas ni backend.

---

## 2. Decisiones cerradas (no reabrir sin avisarme)

| Tema | Decisión |
|---|---|
| Estilo | **Diorama 3D low-poly**, estilizado, `flatShading`, colores pastel-cálidos, formas geométricas limpias |
| Flores | **Procedurales** (geometría de Three.js con recetas paramétricas). `.glb` solo si más adelante hace falta |
| Cámara | **Perspectiva**, FOV ~55, **primera persona**, altura de ojos, ligera oscilación al caminar |
| Avance | **Automático** sobre una curva suave, velocidad constante por longitud de arco |
| Pausa | Escritorio: tecla **Espacio** (alterna). Táctil: **mantener presionado** (pausa mientras se sostiene). Siempre con **suavizado** de ~0.7 s, sin cortes. El ambiente (viento, polen, vaivén de la mano) sigue vivo en pausa |
| Mano | **Guante blanco estilo Disney**: palma redondeada, dedos gruesos con puntas redondas, puño con borde doblado. 3 dedos + pulgar (parámetro `fingerCount`). Procedural, sin `.glb` |
| Ramo | Flores "héroe" (unas 20–40 en total), no las flores instanciadas. Una flor por campo viaja a la mano durante el recorrido |
| Final | Cámara detenida, fondo de "resplandor tardío". Interacciones: hover/toque mece la flor; mantener toque = **oler** (la flor se inclina a la cámara, suelta polen, sonido suave opcional); arrastrar = girar el ramo con límites |
| Mensaje | Aparece al llegar el ramo y **permanece visible** durante la interacción. Integrado en el mundo, **sin tarjeta ni modal** |
| Reinicio | Botón sutil "Volver a empezar" con transición limpia, sin recargar la página ni dejar fugas |
| Duración | ~73 s: intro+mano ~9 s, campos 3×18 s = 54 s, entrega ~10 s |
| Plataforma | Prioridad **escritorio**; debe funcionar bien en móvil (vertical) |
| Idioma | Solo **español** (`<html lang="es">`) |
| Audio | Música ambiental **aportada por el autor** en `public/audio/ambient.ogg` (+ `ambient.m4a` opcional de respaldo; ver D-020). El código debe funcionar sin el archivo |
| Estado | `useState` para las etapas. **Sin Zustand/Redux** salvo justificación escrita en `DECISIONS.md` |
| Privacidad | Es un regalo privado: `robots: noindex, nofollow` |

---

## 3. Pendientes conocidos (no inventes)

- **Paleta y tipografía definitivas**: vendrán de imágenes de referencia (proceso aparte). Usa la paleta **provisional** de la sección 7 y una fuente provisional (`next/font/google`, no Inter). Marca todo lo provisional con `// PROVISIONAL(art)`.
- **Música**: la pone el autor. No descargues ni generes audio.
- **Mensaje final**: es un borrador. Solo se edita en `src/content/journey.config.ts`.

---

## 4. Storyboard y tiempos

Genera `docs/STORYBOARD.md` con estos momentos (t = segundos aprox.):

| # | t | Momento |
|---|---|---|
| 1 | 0 | **INTRO**: prado al atardecer, tranquilo, ligeramente desenfocado. Texto "¿Me das la mano?" aparece con suavidad. El guante flota frente a la cámara. Sin música todavía |
| 2 | — | **Hover** sobre la mano: se inclina hacia el cursor y los dedos se mueven. Es un `<button>` accesible |
| 3 | 0–9 | **Clic**: la música entra con fade, la mano se acerca a la cámara y "toma tu mano" (apretón suave, pequeño rebote, vibración corta en móvil si existe). El texto se desvanece, el mundo se aclara |
| 4 | 9–27 | **Campo 1: girasoles.** La mano guía desde abajo a la derecha del encuadre. Al final, un girasol se desprende y flota hacia la mano |
| 5 | ~27 | **Transición limpia**: el cielo, la niebla y la luz se interpolan hacia la atmósfera del siguiente capítulo; ráfaga de viento |
| 6 | 27–45 / 45–63 | **Campo 2: margaritas** y **Campo 3: tulipanes**, mismo patrón |
| 7 | 63–73 | **Entrega**: la cámara desacelera hasta detenerse en un claro. La mano suelta la tuya, se gira y ofrece el ramo |
| 8 | 73+ | **RAMO**: cielo en resplandor tardío. Interacción libre. El mensaje aparece y queda. Tras unos segundos surge el botón "Volver a empezar" |

---

## 5. Máquina de estados y progreso

```ts
type JourneyStage = "intro" | "hand" | "walking" | "handoff" | "bouquet";
```

- `intro`: espera el clic. Aquí se desbloquea el audio (política de autoplay).
- `hand`: animación de tomar la mano (~4–5 s), luego pasa a `walking`.
- `walking`: `progress` de 0 a 1 sobre la curva. **Los campos NO son estados**: se derivan de `progress` y de `chapter.range`.
- `handoff`: desaceleración, la mano suelta y entrega el ramo.
- `bouquet`: interactivo. Al pulsar "Volver a empezar" → transición → `intro`.

Reglas:
- `paused` es un booleano aparte, no una etapa.
- **`progress` y la velocidad viven en refs/objetos mutables, nunca en estado de React** (evita re-renders por frame).
- `activeChapter` se guarda en estado de React **solo cuando cambia**.

---

## 6. Arquitectura de carpetas

```
flower-journey/
├─ BRIEF.md                       # este archivo
├─ CLAUDE.md
├─ README.md
├─ docs/
│  ├─ ART_DIRECTION.md
│  ├─ STORYBOARD.md
│  ├─ MILESTONES.md
│  ├─ PERFORMANCE.md
│  └─ DECISIONS.md
├─ references/                    # imágenes de referencia (las pone el autor)
├─ public/
│  ├─ audio/                      # ambient.ogg / .m4a (lo pone el autor)
│  └─ models/                     # solo si algún día hay .glb
└─ src/
   ├─ app/
   │  ├─ layout.tsx  page.tsx  globals.css  fonts.ts
   │  └─ lab/page.tsx             # banco de pruebas de flores; solo en desarrollo
   ├─ content/
   │  └─ journey.config.ts        # ÚNICA fuente de contenido editable
   ├─ types/
   │  └─ journey.ts
   ├─ engine/                     # lógica pura de TS, sin React
   │  ├─ validateConfig.ts  pathCurve.ts  scatter.ts  prng.ts  quality.ts
   │  └─ flowers/  (recipes + constructores de geometría + registry)
   ├─ hooks/
   │  └─ useJourney.ts
   └─ components/
      ├─ experience/              # mundo 3D (R3F)
      │  ├─ FlowerJourney.tsx  FirstPersonRig.tsx  Path.tsx  Field.tsx
      │  ├─ Sky.tsx  Lighting.tsx  Pollen.tsx  GloveHand.tsx  Bouquet.tsx
      └─ ui/                      # interfaz 2D (Tailwind)
         ├─ Intro.tsx  FinalMessage.tsx  RestartButton.tsx
         ├─ PauseHint.tsx  MuteButton.tsx  Loader.tsx
```

Regla principal: **`components/experience` = 3D, `components/ui` = 2D.** No mezclar. Tailwind solo en `ui`.

**Para agregar un tipo de flor nuevo**: ampliar la unión `FlowerType`, crear su receta en `engine/flowers/`, registrarla en el `registry`. Sin tocar la lógica del recorrido.
**Para agregar/cambiar un paisaje**: editar `chapters` en `journey.config.ts`.

---

## 7. Contratos (créalos tal cual y ajusta solo lo necesario para que compile en `strict`)

### `src/types/journey.ts`

```ts
export type Vec3 = [number, number, number];

export type JourneyStage = "intro" | "hand" | "walking" | "handoff" | "bouquet";

/** Para agregar un tipo: ampliar esta unión + receta + registry. */
export type FlowerType = "sunflower" | "daisy" | "tulip";

export type QualityTier = "high" | "medium" | "low";

export interface Atmosphere {
  skyTop: string;
  skyHorizon: string;
  sun: string;
  fog: string;
  fogDensity: number;
  ground: string;
  path: string;
  /** Color de las sombras (NO negro): da el look no genérico. */
  shadowTint: string;
  sunIntensity: number;
  ambientIntensity: number;
}

export interface Chapter {
  id: string;
  flower: FlowerType;
  /** Rango de progreso [0..1] sobre la curva. Ordenados y sin solaparse. */
  range: [number, number];
  /** Cantidad objetivo en calidad alta/escritorio. Se escala por QualityTier. */
  count: number;
  /** Distancia lateral (m) al eje del camino donde se dispersan las flores. */
  spread: { min: number; max: number };
  atmosphere: Atmosphere;
  /** Flores "héroe" de este campo que terminan en el ramo. */
  bouquetCount: number;
  ambient?: { pollen?: number; wind?: number };
  /** Frase opcional en el mundo. Apagada por defecto. */
  caption?: string;
}

export interface JourneyConfig {
  recipient: { name: string };
  path: { controlPoints: Vec3[] };
  timing: { walkSec: number; handoffSec: number; transitionSec: number };
  camera: {
    fov: number;
    eyeHeight: number;
    bobAmplitude: number;
    lookAroundDeg: number;
  };
  glove: { fingerCount: 3 | 4; color: string; cuffColor: string };
  audio: {
    src: string;
    volume: number;
    fadeInSec: number;
    fadeOutSec: number;
  } | null;
  chapters: Chapter[];
  finale: { atmosphere: Atmosphere };
  copy: {
    introTitle: string;
    finalMessage: string;
    restartLabel: string;
    pauseHintDesktop: string;
    pauseHintTouch: string;
    muteLabel: string;
    unmuteLabel: string;
  };
}
```

### `src/content/journey.config.ts`

```ts
import type { Atmosphere, JourneyConfig } from "@/types/journey";

// PROVISIONAL(art): reemplazar con la paleta derivada de las referencias.
const base: Atmosphere = {
  skyTop: "#5A4A86",
  skyHorizon: "#F7B267",
  sun: "#FFD98A",
  fog: "#F4C7A1",
  fogDensity: 0.018,
  ground: "#8FA35E",
  path: "#E2B98C",
  shadowTint: "#4A3552",
  sunIntensity: 2.4,
  ambientIntensity: 0.55,
};

export const journey: JourneyConfig = {
  recipient: { name: "Yuli" },

  // Avance hacia -Z. Longitud aprox. 115 m (≈ 2 m/s durante walkSec).
  path: {
    controlPoints: [
      [0, 0, 0],
      [4, 0, -25],
      [-4, 0, -55],
      [3, 0, -85],
      [0, 0, -115],
    ],
  },

  timing: { walkSec: 54, handoffSec: 10, transitionSec: 3 },

  camera: { fov: 55, eyeHeight: 1.6, bobAmplitude: 0.03, lookAroundDeg: 8 },

  glove: { fingerCount: 3, color: "#FFFFFF", cuffColor: "#F4EFE6" },

  // El archivo lo aporta el autor. Si no existe, la experiencia funciona en silencio.
  audio: { src: "/audio/ambient.mp3", volume: 0.5, fadeInSec: 3, fadeOutSec: 2 },

  chapters: [
    {
      id: "sunflowers",
      flower: "sunflower",
      range: [0.0, 0.333],
      count: 240,
      spread: { min: 2.2, max: 14 },
      atmosphere: base,
      bouquetCount: 5,
      ambient: { pollen: 0.6, wind: 0.5 },
    },
    {
      id: "daisies",
      flower: "daisy",
      range: [0.333, 0.667],
      count: 700,
      spread: { min: 2.2, max: 14 },
      atmosphere: {
        ...base,
        skyHorizon: "#F9B98A",
        fog: "#F6CDB0",
        ground: "#9BB068",
      },
      bouquetCount: 9,
      ambient: { pollen: 0.4, wind: 0.7 },
    },
    {
      id: "tulips",
      flower: "tulip",
      range: [0.667, 1.0],
      count: 420,
      spread: { min: 2.2, max: 14 },
      atmosphere: {
        ...base,
        skyTop: "#4E3F7A",
        skyHorizon: "#F29A5E",
        fog: "#EFB58C",
        ground: "#86995A",
        sunIntensity: 2.1,
      },
      bouquetCount: 7,
      ambient: { pollen: 0.5, wind: 0.4 },
    },
  ],

  finale: {
    atmosphere: {
      skyTop: "#2F2B5C",
      skyHorizon: "#E98F5D",
      sun: "#FFC978",
      fog: "#C99A95",
      fogDensity: 0.03,
      ground: "#6F8555",
      path: "#C9A27E",
      shadowTint: "#2E2447",
      sunIntensity: 1.4,
      ambientIntensity: 0.6,
    },
  },

  copy: {
    introTitle: "¿Me das la mano?",
    // BORRADOR — el autor lo edita. Alternativas:
    //  B: "Para Yuli: que nuestro amor siga floreciendo como un campo de girasoles, cada año más alegre, más fuerte y más lleno de vida."
    //  C: "Yuli, prometo cuidar lo nuestro como se cuidan los girasoles: buscando la luz juntos, año tras año."
    finalMessage:
      "Yuli, que lo nuestro sea como estas flores amarillas: que crezca, que siempre busque la luz y que siga floreciendo año tras año.",
    restartLabel: "Volver a empezar",
    pauseHintDesktop: "Espacio para pausar",
    pauseHintTouch: "Mantén presionado para pausar",
    muteLabel: "Silenciar",
    unmuteLabel: "Activar sonido",
  },
};
```

`engine/validateConfig.ts` debe validar en desarrollo (lanzar error claro): rangos ordenados, sin solapes y dentro de [0,1]; `count > 0`; `spread.min < spread.max`; `controlPoints.length >= 2`; cada `flower` existe en el registry.

---

## 8. Reglas técnicas duras (van a `CLAUDE.md`)

1. **El `<Canvas>` es solo cliente** (`'use client'` + carga dinámica sin SSR). Nada de `window`/`document` a nivel de módulo.
2. **Nada de valores por frame en estado de React.** Usa refs y `useFrame`.
3. **Flores**: receta → una única geometría fusionada con **colores por vértice** → un `InstancedMesh` **por chunk** (~12 m de camino) para que el frustum culling funcione. Nunca un componente por flor. Dispersión con **PRNG con semilla** (determinista) y exclusión del corredor del camino.
4. **Viento** en el vertex shader vía `onBeforeCompile` sobre `MeshStandardMaterial` (para conservar luces y sombras): balanceo ponderado por altura y fase por instancia; un solo uniform de tiempo compartido.
5. **Sombras**: una luz direccional cuyo objetivo y frustum de sombra **siguen a la cámara** (frustum pequeño). Móvil: 1024 px o sin sombras en `low`.
6. **GSAP** anima refs/uniforms, no estado de React. Usa `@gsap/react` (`useGSAP`) y mata las timelines al desmontar.
7. **Pausa** = interpolar `timeScale` hacia 0 con amortiguación. No congeles el mundo.
8. **StrictMode**: sin doble reproducción de audio ni doble timeline.
9. **Liberar** (`dispose`) geometrías, materiales y texturas al desmontar/reiniciar.
10. **Texturas**: preferir ninguna (colores por vértice + flat shading). Si hay, ≤ 1024², WebP/KTX2.
11. **Audio**: se inicia con el primer clic; tolera archivo ausente; fade in/out; botón de silencio; pausa con `visibilitychange`.
12. **Accesibilidad**: la mano es un `<button>` con `aria-label`; respeta `prefers-reduced-motion` (reduce oscilación y paralaje); contraste de texto ≥ 4.5:1.
13. **TypeScript `strict`**, sin `any`.
14. **`?debug`** muestra stats (FPS, draw calls vía `gl.info`, tier, progreso). Desactivado por defecto.
15. `/lab` solo existe en desarrollo (`notFound()` en producción).
16. No agregar dependencias sin justificarlas en `DECISIONS.md`.

---

## 9. Presupuesto de rendimiento (`docs/PERFORMANCE.md`)

| | Escritorio | Móvil (gama media ~2022) |
|---|---|---|
| FPS objetivo | 60 | ≥ 30 estables |
| Draw calls | < 120 | < 80 |
| Triángulos en pantalla | < 400k | < 150k |
| Multiplicador de flores por tier | high 1.0 | medium 0.6 / low 0.35 |
| Sombras | 2048 px | 1024 px o apagadas (`low`) |
| `pixelRatio` máx. | 2 | 1.5 |
| Post-processing | bloom suave opcional | ninguno |
| Luces | 1 direccional + 1 ambiental/hemisférica | igual |
| Partículas | ≤ 400 | ≤ 150 |
| Carga inicial | < 5 MB transferidos | < 5 MB |

Presupuesto de triángulos por flor instanciada: girasol ≤ 250, margarita ≤ 120, tulipán ≤ 120. Versiones "héroe" del ramo ≤ 1500. Mano ≤ 3000.

El tier se decide con `PerformanceMonitor` de Drei y con `pointer: coarse`, y puede bajar en caliente.

---

## 10. Dirección de arte (reglas fijas; los valores finales vienen de las referencias)

**Reglas no negociables**
- Diorama low-poly con `flatShading`, siluetas gruesas y redondeadas, sin brillos plásticos ni metálicos.
- **Sombras con color** (`shadowTint`), nunca negras. Luz cálida de atardecer + relleno frío.
- Cielo con gradiente procedural (no imagen), niebla para ocultar el fin del mundo, viñeta suave.
- **Cero** estética genérica: nada de tarjetas, glassmorphism, degradados morados genéricos, botones enormes, Inter/Roboto/Arial, layouts de dashboard.
- El mensaje va **integrado en la escena** (tipografía con carácter, aparición suave, sombra o viñeta para legibilidad). **Sin caja ni modal.**
- Todo color sale de tokens (`journey.config.ts` o recetas). Sin hex sueltos en componentes.
- Paleta total: **5–7 colores** base.

**Recetas de flores** (los detalles se afinan en `/lab`, con mi aprobación visual)
- *Girasol*: disco central oscuro con relieve, 2 anillos de ~16–21 pétalos planos y ligeramente curvados, cabeza inclinada hacia el sol, tallo grueso, 2 hojas.
- *Margarita amarilla*: 12–16 pétalos finos radiales, centro naranja en cúpula, tallo corto.
- *Tulipán amarillo*: copa de 6 pétalos (3 exteriores + 3 interiores) semiabiertos, 2 hojas largas.

**Mano (guante)**: blanco, redondeada, con puño de borde doblado. Animación por jerarquía de grupos rotados (curl por dedo), sin esqueleto GLB.

**Paleta provisional**: la de `journey.config.ts`. Colores de flor provisionales: girasol `#F5B81C` (centro `#5A3A1A`), margarita `#FFD84A` (centro `#E8891C`), tulipán `#FFC21F`, hoja `#6E9A4B`. Todo marcado `PROVISIONAL(art)`.

**Tipografía**: pendiente (viene de las referencias). Debe soportar `¿ ¡ á é í ó ú ñ ü`, cargarse con `next/font/google` y ser máximo 2 familias.

---

## 11. Hitos (`docs/MILESTONES.md` — cópialos y refínalos)

Cada hito = una sesión, un commit, `git tag hito-N`.

**H0 — Andamiaje y contratos**
- `create-next-app` (TS, ESLint, Tailwind, `src/`, App Router, Turbopack, alias `@/*`), dependencias exactas, estructura de carpetas, tipos, config, `validateConfig`, docs, `CLAUDE.md`, `README.md`, scripts `typecheck`.
- *Hecho cuando*: `npm run lint && npm run typecheck && npm run build` pasan y `/` muestra una página vacía con `<html lang="es">` y `noindex`.

**H1 — Blockout del mundo**
- Canvas cliente, cámara perspectiva, suelo, camino curvo, cubos grises por campo colocados con `scatter` según `chapters`, niebla y luces básicas. La cámara avanza sola por la curva.
- *Hecho cuando*: se recorre el camino completo en ~54 s, con 3 colores de cubos distintos por capítulo, sin re-renders de React por frame.

**H2 — Estados, UI y pausa**
- Máquina de estados, `Intro` con "¿Me das la mano?", mano placeholder (esfera), clic → `walking`, Espacio y mantener-presionado con suavizado, fin de camino → `handoff` → `bouquet` placeholder, mensaje en overlay, "Volver a empezar" con transición.
- *Hecho cuando*: el ciclo completo se repite 3 veces seguidas sin fugas ni estados rotos.

**H3 — Laboratorio de flores**
- `/lab` con Leva; recetas procedurales de girasol, margarita y tulipán; geometría fusionada con colores por vértice.
- *Hecho cuando*: el autor aprueba visualmente las 3 flores y cumplen el presupuesto de triángulos.

**H4 — Campos instanciados**
- Reemplazar cubos por `InstancedMesh` por chunk, dispersión con semilla, variación de escala/rotación/tinte, viento, tiers de calidad.
- *Hecho cuando*: 60 FPS en escritorio, y el modo `?debug` reporta números dentro del presupuesto.

**H5 — Pasada de arte** *(requiere referencias listas)*
- Paleta y tipografía finales, cielo procedural, niebla, luz con sombras de color, transiciones de atmósfera entre capítulos.

**H6 — Mano guante**
- Modelo procedural, flotación, reacción al hover, animación de tomar la mano, acompañar durante el camino, recoger una flor por campo.

**H7 — Entrega y ramo interactivo**
- Ramo con flores "héroe", la mano lo ofrece, atmósfera de resplandor tardío, hover/toque, mantener = oler (polen + sonido opcional), arrastre con límites, mensaje en el mundo.

**H8 — Audio y ambiente**
- Música con fade, silencio, polen, sonidos opcionales, `prefers-reduced-motion`.

**H9 — Móvil y rendimiento**
- Encuadre vertical, gestos táctiles, tiers, auditoría de geometrías y carga, prueba con CPU/GPU limitadas.

**H10 — Pulido y despliegue**
- Metadatos, favicon, pantalla de carga con `Suspense`, error boundary, README final, GitHub + Vercel, `noindex`.

---

## 12. Forma de trabajo

- Un hito por sesión. Empieza siempre en **modo plan**.
- Antes de cada commit: `npm run lint && npm run typecheck && npm run build`.
- Commits convencionales (`feat:`, `fix:`, `chore:`, `docs:`).
- No toques `content/` ni `docs/ART_DIRECTION.md` salvo que te lo pida.
- Al terminar cada hito, entrega: resumen de 5 líneas, cómo probarlo, y qué sigue.
- Si algo del brief entra en conflicto con la realidad técnica (versiones, APIs), avísame con evidencia antes de desviarte.
- Skills opcionales de R3F/Three.js: **no las instales sin preguntarme**.

---

## 13. Entregables de la Sesión 0

1. Proyecto Next.js creado y compilando.
2. Dependencias fijadas con versiones exactas y compatibles (documenta las peer deps que verificaste).
3. `CLAUDE.md` (**≤ 120 líneas**): stack y versiones, comandos, arquitectura, reglas de la sección 8, resumen del presupuesto, flujo de trabajo, dónde está cada cosa y "no hacer" (no Zustand, no Tailwind en 3D, no estado por frame).
4. `docs/ART_DIRECTION.md` (esqueleto con la sección 10 y marcas `TODO(refs)`), `docs/STORYBOARD.md`, `docs/MILESTONES.md`, `docs/PERFORMANCE.md`, `docs/DECISIONS.md`.
5. `src/types/journey.ts`, `src/content/journey.config.ts`, `src/engine/validateConfig.ts`.
6. `README.md` con: concepto, stack, estados, tipos de flores, arquitectura, dirección de arte, reglas de rendimiento, desarrollo y despliegue.
7. `git init`, primer commit `chore: hito 0`, tag `hito-0`.

Al terminar, muéstrame el árbol de archivos, las versiones fijadas y las dudas que hayan quedado.
