# Decisiones

Registro de decisiones con fecha, decisión y motivo.
Toda desviación del brief va aquí con su evidencia.

---

## 2026-09-27 · H0

### D-001 · `next@16.3.6` (latest) en vez de `15.5.26`

**Motivo:** el autor aprobó la recomendación. `16.3.6` es el tag `latest`; Turbopack
ya es el bundler por defecto, así que el requisito "Turbopack" del brief se cumple
sin flag. `15.5.26` es una rama de parche. Coste aceptado: Next 16 endureció tipos
y deprecó APIs de Next 13.

### D-002 · `typescript@5.9.3` en vez de `7.0.2`

**Motivo:** TS 7 es el compilador nativo y ya está en `latest`, pero
`eslint-config-next@16.3.6` solo declara `typescript >=3.3.1` — no dice nada de la
serie 7 — y ni el plugin de Next ni la generación de tipos de Next 16 están
validados contra él. Fijar 5.9.3 es reversible; migrar después también. **Revisar
en H9** si hace falta.

### D-003 · `react@19.3.0` con techo duro en `<19.4`

**Motivo:** peer dep real de `@react-three/fiber@9.8.1`: `react: ">=19 <19.4"`.
`19.3.0` es la última versión válida. **No subir React a 19.4+ sin actualizar
fiber primero**, o `npm install` rompe con conflicto de peer deps.

### D-004 · La regla "la major de drei debe corresponder a la de fiber" del brief es incorrecta

**Evidencia:** `npm view @react-three/drei@10.7.9 peerDependencies` →
`{ react: "^19", three: ">=0.159", react-dom: "^19", "@react-three/fiber": "^9.0.0" }`.
Y `@react-three/fiber@9.8.1` declara `react: ">=19 <19.4"`.

**Decisión:** se usa la **relación de peer deps real**, no los números de major.
`drei` no versiona en lockstep con `fiber`: la correspondencia real hoy es
drei 9 ↔ fiber 8, **drei 10 ↔ fiber 9**. Consecuencia: fijamos `drei@10.7.9` +
`fiber@9.8.1` + `react@19.3.0`, que es el único combo coherente. Avisado al autor
antes de desviarme, según la regla 12 del brief.

### D-005 · Sin React Compiler

**Motivo:** no aparece en el brief y `create-next-app` no lo activa por defecto.
Además, R3F ya gestiona su propio ciclo de render; el compilador introduce memoización
automática que complica el debugging de `useFrame` sin beneficio medible aquí.
Activable en H9 si se measura una mejora.

### D-006 · `leva@0.10.1` instalado en H0 pero sin usar hasta H3

**Motivo:** el brief lo lista entre las versiones a verificar en Sesión 0, pero su
único consumidor es `/lab` (H3). Fijarlo ahora cumple el entregable de "versiones
verificadas"; instalar en H3 habría dejado H0 incompleta.

### D-007 · `zustand` es dependencia transitiva de R3F, y no se usa

**Evidencia:** `@react-three/fiber@9.8.1 dependencies` incluye `zustand: "^5.0.3"`
(lo usa su store interno de reconciliación). `@react-three/drei@10.7.9` también.

**Decisión:** la prohibición de Zustand/Redux del brief sigue **intacta** para el
estado de la aplicación. `useState` para etapas + refs para `progress` y velocidad.
Que el paquete exista en `node_modules` no es permiso para usarlo.

### D-008 · `docs/references-img/` se queda donde está

**Motivo:** el árbol del brief (§6) prevé `references/` para las imágenes que pone
el autor, pero las 6 referencias ya estaban en `docs/references-img/`. Moverlas
rompería la ruta que el autor conoce. Se documenta la ruta real en `CLAUDE.md` y
en `ART_DIRECTION.md`. `references/` queda creada y vacía por si acaso.

### D-009 · En Next 16, `variable` hay que declararla en `next/font`

**Evidencia:** `node_modules/next/dist/compiled/@next/font/dist/types.d.ts` define
`NextFont` (solo `className` y `style`) y `NextFontWithVariable` (añade
`variable`). La firma de cada fuente es
`<T extends CssVariable | undefined>(options?: { variable?: T; ... }): T extends undefined ? NextFont : NextFontWithVariable`.
Es decir: **`.variable` no existe en el tipo salvo que se pase `variable: "--nombre"`.**

**Decisión:** `src/app/fonts.ts` declara `variable: "--font-fraunces"` explícitamente
y `axes: ["SOFT", "WONK"]` (ejes no-`wght` que Fraunces sí expone). Sin esto,
`tsc` falla con `Property 'variable' does not exist on type 'NextFont'`.

### D-010 · `Fraunces` como tipografía provisional, con los ejes `SOFT`/`WONK`

**Motivo:** el autor la eligió. Cubre `¿ ¡ á é í ó ú ñ ü`, no es Inter/Roboto/Arial
ni una serif genérica de UI, y `SOFT`+`WONK` le dan carácter sin perder
legibilidad. Una sola familia (el máximo son 2). Marcado `PROVISIONAL(art)`;
definitivo en H5 con las referencias.

### D-011 · Paleta provisional tomada de `journey.config.ts`, tal cual

**Motivo:** el brief prohíbe inventar la paleta. Se usa la del §7 sin tocar ningún
hex, marcada `PROVISIONAL(art)`, y se documenta en `ART_DIRECTION.md` con el aviso
de que al incorporar las referencias hay que **collapsar a 5–7 colores reales**, no
acumularlos.

### D-012 · Proyecto creado en la carpeta actual, no en un subdirectorio

**Motivo:** el árbol del brief pone `flower-journey/` como raíz del proyecto, junto a
`BRIEF.md` y `CLAUDE.md` — es el nombre de la raíz, no una carpeta anidada. Como
`BRIEF.md` ya estaba en `field-flowers/`, el proyecto vive ahí. El nombre del
paquete es `field-flowers`. El autor lo aprobó.

### D-013 · `devDependencies` también fijadas exactas, y `@types/node` a 24

**Motivo:** el brief solo exige `--save-exact` para las 10 bibliotecas 3D, pero un
regalo tiene que seguir compilando dentro de un año. Además `create-next-app`
instala `@types/node@^20` mientras el runtime es Node **24.12.0**; se sube a
`@types/node@24.19.0` para que los tipos coincidan con el runtime real.

### D-014 · `AGENTS.md` es un puntero a `CLAUDE.md`

**Motivo:** el brief exige el contenido en `CLAUDE.md` (≤120 líneas, hoy 118).
`create-next-app@16` genera además un `AGENTS.md` propio. Mantener **dos** fuentes
de reglas invites a que se contradigan, así que `AGENTS.md` solo dice que lea
`CLAUDE.md`. Sirve igual en Claude Code y en agentes que leen `AGENTS.md`.

### D-015 · `validateConfig` se ejecuta en `src/app/page.tsx`, solo en dev

**Motivo:** el brief pide validar "en desarrollo (lanzar error claro)". Se llama a
nivel de módulo en `page.tsx` (componente servidor) para que un `npm run dev` o un
build de desarrollo fallen **al importar**, no cuando alguien conecte el `<Canvas>` en
H1. Verificado en positivo y en negativo: con `count: 0`, `spread: {min: 20, max: 14}`
y un rango solapado lanza `ConfigError` con los 3 problemas y la ruta exacta del
campo, y responde 500 en dev.

---

## Pendiente de decisión

| # | Tema | Se decide en |
|---|---|---|
| P-1 | Paleta y tipografía definitivas | H5 (requiere referencias) |
| P-2 | Sonido opcional de "oler" (¿o solo polen?) | H7 |
| P-3 | Post-proceso: ¿bloom en `high` de escritorio? | H9 |
| P-4 | ¿Migrar a TypeScript 7? | H9 |
