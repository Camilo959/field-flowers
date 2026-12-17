# field-flowers

> Una pequeña historia interactiva para **Yuli**. No es una landing page: es un
> camino que alguien atraviesa y recuerda.

Una mano flotante con guante pregunta *"¿Me das la mano?"*. Al hacer clic, te
toma de la mano y te lleva en primera persona por un camino entre tres campos de
flores —girasoles y tulipanes amarillos, margaritas blancas— durante un atardecer cálido.
En cada campo, una flor se desprende y viaja a la mano. Al final, te entrega un
ramo con las flores de los tres campos, y te quedas con él: puedes tocarlo,
olerlo y girarlo.

Una sola persona, una sola vez por sesión. Sin cuentas, sin backend, sin
multiusuario. Es un regalo privado (`noindex, nofollow`).

## Estado del proyecto

**Hito 0 de 11 — andamiaje y contratos.** El proyecto compila y `/` sirve una
página vacía con el andamiaje listo. **Todavía no hay escena 3D, ni flores, ni
mano, ni cámara, ni audio**: eso empieza en H1.

| Hito | Contenido | Estado |
|---|---|---|
| H0 | Andamiaje y contratos | ✅ |
| H0.1 | Paleta y tipografía definitivas (datos) | ✅ |
| H1 | Blockout del mundo (cámara, suelo, camino, niebla) | ✅ |
| H2 | Estados, UI y pausa | ✅ |
| H3 | Laboratorio de flores (`/lab`) | ✅ |
| H4 | Campos instanciados, viento, tiers | ✅ |
| H5 | Pasada de arte (cielo, niebla, sombras) | ⏳ |
| H6 | Mano guante | ⏳ |
| H7 | Entrega y ramo interactivo | ⏳ |
| H8 | Audio y ambiente | ⏳ |
| H9 | Móvil y rendimiento | ⏳ |
| H10 | Pulido y despliegue | ⏳ |

Detalle en [`docs/MILESTONES.md`](docs/MILESTONES.md).

## Stack

Versiones **exactas** (sin `^`). Ver `CLAUDE.md` para el porqué de cada una.

| | |
|---|---|
| Framework | `next@16.3.6` (App Router, Turbopack, React Compiler desactivado) |
| UI | `react@19.3.0` / `react-dom@19.3.0` — **techo duro `<19.4`** (peer de R3F) |
| 3D | `three@0.186.1` + `@react-three/fiber@9.8.1` + `@react-three/drei@10.7.9` |
| Tipos 3D | `@types/three@0.186.0` |
| Animación | `gsap@3.15.0` + `@gsap/react@2.1.2` (vía `useGSAP`) |
| Estilos 2D | `tailwindcss@4.3.3` (CSS-first, sin `tailwind.config`) |
| Controles | `leva@0.10.1` (solo en `/lab`, a partir de H3) |
| Lenguaje | `typescript@5.9.3` en `strict`, sin `any` |

> **Ojo:** `drei` no versiona en lockstep con `fiber`. La relación real es
> **drei 10 ↔ fiber 9**; la que manda es el peer dep, no el número de major.
> Detalle y evidencia en [`docs/DECISIONS.md`](docs/DECISIONS.md) (D-004).

## Estados

```ts
type JourneyStage = "intro" | "hand" | "walking" | "handoff" | "bouquet";
```

| Etapa | Qué pasa |
|---|---|
| `intro` | Prado al atardecer, el guante flota, "¿Me das la mano?". Aquí se desbloquea el audio |
| `hand` | La mano toma la tuya (~9 s) |
| `walking` | Avance automático por la curva, 54 s, 3 capítulos |
| `handoff` | Desaceleración, la mano suelta y ofrece el ramo (10 s) |
| `bouquet` | Cámara quieta. Interacción libre con el ramo |

Dos reglas que no se rompen:

- `paused` es un **booleano aparte**, no una etapa.
- **Los campos no son estados**: se derivan de `progress` y de `chapter.range`.

## Tipos de flores

**Procedurales**: geometría de Three.js con recetas paramétricas. Sin `.glb`.
Para agregar una: ampliar `FlowerType` → receta en `engine/flowers/` →
registrarla en `registry.ts`. La lógica del recorrido no se toca.

| Flor | Descripción | Triángulos |
|---|---|---|
| Girasol | Disco central con relieve, 2 anillos de 16–21 pétalos, cabeza inclinada al sol, tallo grueso, 2 hojas | ≤ 250 |
| Margarita | 12–16 pétalos blancos radiales, centro amarillo en cúpula, tallo corto (D-038) | ≤ 120 |
| Tulipán | Copa de 6 pétalos semiabiertos, 2 hojas largas | ≤ 120 |

## Arquitectura

```
src/
├─ app/          layout.tsx · page.tsx · globals.css · fonts.ts · lab/ (solo dev)
├─ content/      journey.config.ts   ← ÚNICA fuente de contenido editable
├─ types/        journey.ts          ← contratos
├─ engine/       lógica pura de TS, sin React
│  └─ flowers/   recetas + geometría + registry
├─ hooks/        useJourney.ts
└─ components/
   ├─ experience/   mundo 3D (R3F)
   └─ ui/           interfaz 2D (Tailwind)
```

Regla que no se cruza: **`experience` = 3D, `ui` = 2D.** Tailwind solo en `ui`.

El contenido (paleta, capítulos, timings, textos) se edita **solo** en
`src/content/journey.config.ts`, y se valida en desarrollo con
`engine/validateConfig.ts`, que lanza un error claro con la ruta exacta del campo.

## Dirección de arte

Diorama 3D **low-poly** con `flatShading`, atardecer cálido, siluetas gruesas y
redondeadas. Sombras **con color** (`shadowTint`), nunca negras. Cielo con
gradiente procedural, niebla para esconder el fin del mundo.

- Paleta de **5–7 colores** base, todos desde tokens. Sin hex sueltos en
  componentes.
- Sin texturas: colores por vértice + `flatShading`.
- El mensaje final va **integrado en el mundo**, sin tarjeta ni modal.
- Cero estética genérica: nada de glassmorphism, degradados morados, botones
  enormes, Inter/Roboto/Arial.

> **Paleta cerrada desde H0.1:** 6 colores base + `shadowTint`, derivados de las
> 6 imágenes de `docs/references-img/` por colorimetría. Rampa ciruela→melocotón
> en 4 atmósferas, un único amarillo compartido entre sol y flor, hoja oscura
> sobre suelo claro. Tipografía: **Fraunces** (display) + **Newsreader** (texto,
> en itálica para el mensaje). Ver [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md)
> y [`docs/ART_PROPOSAL.md`](docs/ART_PROPOSAL.md).

## Reglas de rendimiento

| | Escritorio | Móvil (gama media ~2022) |
|---|---|---|
| FPS objetivo | 60 | ≥ 30 estables |
| Draw calls | < 120 | < 80 |
| Triángulos en pantalla | < 400k | < 150k |
| Sombras | 2048 px | 1024 px o apagadas (`low`) |
| `pixelRatio` máx. | 2 | 1.5 |
| Post-proceso | bloom suave opcional | ninguno |
| Partículas | ≤ 400 | ≤ 150 |
| Carga inicial | < 5 MB | < 5 MB |

Cómo se llega ahí, y por qué el `InstancedMesh` va **por chunk** y no global:
[`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).

Reglas duras que no se saltan (las 16 están en `CLAUDE.md`): nada de estado de
React que cambie por frame, `useFrame` + refs para todo lo animado, flores
instanciadas por chunk con PRNG de semilla, viento en el vertex shader, `dispose()`
de todo al desmontar, GSAP solo sobre refs y uniforms, pausa por amortiguación de
`timeScale` en vez de congelar.

## Desarrollo

```bash
npm install
npm run dev        # Next 16 + Turbopack
```

Antes de cada commit:

```bash
npm run lint && npm run typecheck && npm run build
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run lint` | ESLint (flat config) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Build de producción (gate obligatorio) |
| `npm run start` | Sirve el build |

Utilidades:

- `/?debug` muestra FPS, draw calls, tier, `progress` y etapa. Desactivado por
  defecto. Lo implementa H2.
- `/lab` es el banco de pruebas de flores con Leva. **Solo existe en
  desarrollo** (`notFound()` en producción). Lo implementa H3.

Audio: `public/audio/ambient.ogg` (y opcionalmente `ambient.m4a` como respaldo
para Safari antiguo) lo aporta el autor. **Si no está, la
experiencia funciona en silencio** — no hay que hacer nada.

## Despliegue

Next.js estándar, pensado para Vercel:

```bash
npm run build
npm run start
```

En Vercel: importar el repo, framework detectado automáticamente (Next.js),
deploy. El proyecto es `private: true` y lleva `noindex, nofollow` en los
metadatos: es un regalo privado, no está pensado para indexarse. Si prefieres
GitHub + Vercel, el orden de hitos es H10.

## Documentación

| Archivo | Contenido |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Reglas del proyecto para cualquier agente. **Fuente única.** |
| [`docs/STORYBOARD.md`](docs/STORYBOARD.md) | Los 8 momentos con sus tiempos |
| [`docs/MILESTONES.md`](docs/MILESTONES.md) | H0–H10 con su criterio de "hecho" |
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | Reglas de arte, paleta y recetas |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Presupuestos y tiers |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Por qué se decidió cada cosa |
| [`BRIEF.md`](BRIEF.md) | El brief original. Fuente de verdad del proyecto. |
