# field-flowers — reglas del proyecto

Regla general: el contenido de negocio vive en `src/content/journey.config.ts`.
Si tienes que tocar lógica, no lo coloques ahí.

## Stack (versiones exactas, sin `^`)

| Paquete | Versión | Por qué esa |
|---|---|---|
| `next` | 16.3.6 | `latest`. Turbopack es el bundler por defecto |
| `react` / `react-dom` | 19.3.0 | **Techo duro: <19.4**, peer de `@react-three/fiber@9.8.1` |
| `three` | 0.186.1 | drei pide `>=0.159`; R3F `>=0.156` |
| `@types/three` | 0.186.0 | corresponde a `three@0.186.x` |
| `@react-three/fiber` | 9.8.1 | R3F 9 ↔ React 19 |
| `@react-three/drei` | 10.7.9 | peer real: `@react-three/fiber ^9.0.0` |
| `gsap` / `@gsap/react` | 3.15.0 / 2.1.2 | `@gsap/react` pide `gsap ^3.12.5` |
| `leva` | 0.10.1 | instalado en H0, se usa en H3 (`/lab`) |
| `typescript` | 5.9.3 | TS 7 (nativo) sin validar contra `eslint-config-next` |
| `tailwindcss` | 4.3.3 | v4 CSS-first: **no** hay `tailwind.config` |

**Ojo con drei**: no versiona en lockstep con fiber (drei 9 ↔ fiber 8, drei 10 ↔
fiber 9). Manda el peer dep real, no los números de major.

## Comandos

```bash
npm run dev        # Next 16 + Turbopack
npm run lint       # eslint (flat config)
npm run typecheck  # tsc --noEmit
npm run build      # gate obligatorio antes de cada commit
npm run start
```

Antes de cada commit: `npm run lint && npm run typecheck && npm run build`.

## Arquitectura

```
src/types/journey.ts            contratos. Cambiar aquí rompe todo a propósito
src/content/journey.config.ts   ÚNICA fuente de contenido editable
src/engine/                     lógica pura de TS, sin React
  validateConfig.ts               se ejecuta en dev desde src/app/page.tsx
  flowers/registry.ts             FlowerType → receta; `buildFlower` (H3)
src/hooks/useJourney.ts         máquina de estados (H1)
src/components/experience/      mundo 3D (R3F)
src/components/ui/              interfaz 2D (Tailwind)
```

Regla principal: **`experience` = 3D, `ui` = 2D.** No mezclar.
**Tailwind solo en `ui/`.** En 3D: materiales, geometría y refs.

Flor nueva: ampliar `FlowerType` → receta en `engine/flowers/` → registrarla en
`registry.ts` → su tarjeta plana lejana en `flat.ts` (si falta, no compila; D-089). Sin tocar la lógica del recorrido.
Paisaje nuevo o cambiado: editar `chapters` en `journey.config.ts`.

## Reglas técnicas duras

1. El `<Canvas>` es solo cliente (`'use client'` + `dynamic(..., { ssr: false })`); nada de `window`/`document` a nivel de módulo.
2. **Nada de valores por frame en estado de React.** Refs + `useFrame`. `progress` y velocidad en refs; `activeChapter` en estado solo cuando cambia.
3. Flores: receta → geometría fusionada con **colores por vértice** → `InstancedMesh` **por chunk** (~12 m) para que el culling funcione; nunca un componente por flor; dispersión con PRNG **con semilla**.
4. Viento en el vertex shader vía `onBeforeCompile` sobre `MeshStandardMaterial` (conserva luces y sombras): balanceo por altura, fase por instancia, un único uniform de tiempo.
5. Sombras: una direccional cuyo objetivo y frustum **siguen a la cámara**. Móvil: 1024 px o apagadas en `low`.
6. GSAP anima refs y uniforms, nunca estado. Usa `useGSAP` y mata las timelines al desmontar.
7. Pausa = interpolar `timeScale` hacia 0 con amortiguación (~0.7 s). No congeles el mundo: el ambiente sigue vivo.
8. StrictMode: sin doble audio ni doble timeline.
9. `dispose()` de geometrías, materiales y texturas al desmontar/reiniciar.
10. Texturas: preferir ninguna. Si hay, ≤ 1024², WebP/KTX2.
11. Audio (`ambient.ogg`, respaldo `.m4a`, elegido por `canPlayType`): arranca con el primer clic, tolera archivo ausente, fade in/out, silencio, pausa con `visibilitychange`.
12. Accesibilidad: la mano es un `<button>` con `aria-label`; respeta `prefers-reduced-motion`; contraste ≥ 4.5:1.
13. TypeScript `strict`, sin `any`.
14. `?debug` muestra FPS, draw calls (`gl.info`), tier y progreso. Desactivado por defecto.
15. `/lab` solo en desarrollo: `notFound()` en producción.
16. No agregues dependencias sin justificarlas en `docs/DECISIONS.md`.

## Presupuesto (detalle en docs/PERFORMANCE.md)

Escritorio: 60 FPS, <120 draw calls, <400k triángulos, sombras 2048, `pixelRatio` ≤2.
Móvil: ≥30 FPS, <80 draw calls, <150k triángulos, sombras 1024, `pixelRatio` ≤1.5,
sin post-proceso, ≤150 partículas.
Triángulos por flor: girasol ≤250, margarita ≤120, tulipán ≤120; tarjeta plana lejana ≤4
(D-089); flores héroe ≤1500; mano ≤3000; pájaros 2 cada uno, <100 en total y 1 draw call (D-095). Multiplicador de cantidad: high 1.0 / medium 0.5 / low 0.35
(medium sin sombras de flores de campo, D-077).

## Flujo de trabajo

- Una sesión por fila de la tabla de sesiones en `docs/MILESTONES.md` (D-021); tag con el último hito incluido.
- Empieza cada hito en **modo plan**.
- Commits convencionales: `feat:`, `fix:`, `chore:`, `docs:`.
- Al terminar un hito: resumen de 5 líneas, cómo probarlo, qué sigue.
- No toques `content/` ni `docs/ART_DIRECTION.md` salvo que lo pida el autor.
- Si el brief choca con la realidad técnica, **avisa con evidencia** antes de desviarte, y anótalo en `docs/DECISIONS.md`.
- Skills opcionales de R3F/Three.js: no las instales sin preguntar.

## No hacer

- **No** Zustand ni Redux para estado de la app. `useState` + refs. (`zustand` es dependencia transitiva de R3F; no lo uses tú.)
- **No** Tailwind dentro de `components/experience/`.
- **No** estado de React que cambie por frame, ni re-renders desde `useFrame`.
- **No** colores hex sueltos en componentes: todo sale de `journey.config.ts` o de las recetas. Paleta total: 5–7 colores.
- **No** estética genérica: nada de tarjetas, glassmorphism, degradados morados, botones enormes, Inter/Roboto/Arial, layouts de dashboard.
- **No** `.glb` de la mano ni de las flores: son procedurales.
- **No** box-model ni modal para el mensaje final: va integrado en el mundo.

## Dónde está cada cosa

| Necesito | Buscar en |
|---|---|
| cambiar textos, paleta, capítulos, timings | `src/content/journey.config.ts` |
| cambiar tipos/contratos | `src/types/journey.ts` |
| una flor nueva | `src/engine/flowers/` + `registry.ts`; afinarla en `/lab` (dev) |
| lógica pura (curva, scatter, PRNG, calidad) | `src/engine/` |
| mundo 3D | `src/components/experience/` |
| botones, mensaje, loader | `src/components/ui/` |
| reglas de arte | `docs/ART_DIRECTION.md` |
| presupuesto y tiers | `docs/PERFORMANCE.md` |
| por qué se decidió X | `docs/DECISIONS.md` |

Paleta y tipografía ya están **cerradas** (H0.1, derivadas de las referencias).
No queda ningún `PROVISIONAL(art)` en el código (los metadatos se cerraron en H10).

Despliegue: repo **público** de GitHub (decisión del autor) conectado a Vercel;
cada push a `main` publica producción (H10, D-081).
