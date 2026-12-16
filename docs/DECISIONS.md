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

**Decisión (H0):** `src/app/fonts.ts` declara `variable: "--font-fraunces"`
explícitamente y `axes: ["SOFT", "WONK"]` (ejes no-`wght` que Fraunces sí expone).
Sin esto, `tsc` falla con `Property 'variable' does not exist on type 'NextFont'`.

**Actualizado en H0.1:** la conclusión sigue vigente —`variable` hay que
declararla—, pero el nombre pasó a `--ff-display` y ahora hay dos fuentes
(`--ff-display` + `--ff-text`). Ver D-018. No copies el `--font-fraunces` de
arriba: ese nombre ya no existe.

### D-010 · ~~`Fraunces` como tipografía provisional~~ — SUPERADA por D-016

**Motivo:** el autor la eligió. Cubre `¿ ¡ á é í ó ú ñ ü`, no es Inter/Roboto/Arial
ni una serif genérica de UI, y `SOFT`+`WONK` le dan carácter sin perder
legibilidad. Una sola familia (el máximo son 2). Marcado `PROVISIONAL(art)`;
definitivo en H5 con las referencias.

### D-011 · ~~Paleta provisional tomada de `journey.config.ts`~~ — SUPERADA por D-016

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

## 2026-09-27 · H0.1 — paleta y tipografía definitivas

Commit de datos, sin tag: los tags son por hito y H0 ya está cerrado con `hito-0`.
Deja H5 entero (shader del cielo, niebla exponencial, `shadowTint` en la luz,
transiciones de atmósfera).

### D-016 · Se adopta la propuesta de `docs/ART_PROPOSAL.md`

**Motivo:** el autor la aprobó y procesó las 6 imágenes de `docs/references-img/`
por colorimetría (k-means k=8, semilla 7). Se pega tal cual: los 7 tokens de
`ART_PROPOSAL.md` §3, las 4 atmósferas de §3b, y los tintes de `artFlowers`.

**Qué NO se tocó:** `range`, `count`, `spread`, `bouquetCount`, `timing`, `camera`,
`path` y `copy` de `journey.config.ts`. Es un commit de valores de color.

**Consecuencia:** H5 ya no tiene que intercambiar la paleta. Sigue teniendo todo
su trabajo (cielo, niebla, sombras, transiciones), pero la escena se construye
desde H1 con los colores finales, así que las revisiones visuales de H1–H4 son
reales. Marca de agua superada: D-010, D-011 y los `PROVISIONAL(art)` del código.

### D-017 · El bloque `fonts.ts` de la propuesta rompe el build; se quita `weight`

**Bug encontrado en `ART_PROPOSAL.md:159-175`.** La propuesta pasa a `Fraunces`
`axes: ["SOFT","WONK"]` **y** `weight: ["300"..."700"]` en la misma llamada.

**Evidencia** — `next/dist/compiled/@next/font/dist/google/validate-google-font-function-call.js:81`:

```js
if (axes) {
  if (weights[0] !== 'variable') {
    nextFontError('Axes can only be defined for variable fonts when the
                   weight property is nonexistent or set to `variable`.')
  }
}
```

Con `weight: ["300",...]` → `weights[0] === "300"` → `nextFontError` → build roto.
**TypeScript no lo detecta**: el `.d.ts` tipa `weight` y `axes` como campos
independientes y opcionales, así que el error sale del loader, no del compilador.

**Decisión:** quitar `weight` de las dos llamadas. Ambas familias son variables
(confirmado en `google-fonts-metadata.js`: Fraunces `wght 100-900` + `SOFT`/`WONK`;
Newsreader `wght 200-800` + `opsz`), así que sin `weight` se emite **un archivo
variable por subset en vez de 5 y 8 respectivamente**, y el eje `wght` sigue
disponible de forma continua. Medido sobre el build: 9 `@font-face` en total.

### D-018 · Las variables de fuente se llaman `--ff-*`, y `subsets` solo trae `latin`

Dos ajustes al bloque de la propuesta, ambos medidos sobre el build:

1. **`--ff-display` / `--ff-text` en vez de `--font-display` / `--font-text`.**
   Tailwind v4 reserva `--font-*` como namespace de `@theme` (registra el
   `font-family`). Con los mismos nombres, la variable de `next/font` y la del
   tema se pisan. Con `--ff-*` no hay colisión y `@theme` expone las utilidades
   `font-display` y `font-body` a `components/ui/`.

2. **`subsets: ["latin"]`, sin `latin-ext`.** La propuesta justifica `latin-ext`
   diciendo que cubre `ñ á é í ó ú ü ¿ ¡`; en realidad esos están todos en
   U+0000-00FF, o sea el subset `latin`. Y Next precarga *todos* los subsets que
   le des. Medido:

   | `subsets` | Preloads | Peso por carga |
   |---|---|---|
   | `["latin", "latin-ext"]` | 6 | 309.5 KB |
   | `["latin"]` | 3 | **180.4 KB** |

   Ahorra 129.1 KB. Los subsets `latin-ext` y `vietnamese` siguen emitidos en el
   CSS, pero no se piden porque ningún carácter cae en su rango.

**Pendiente:** los 180.4 KB son 3 archivos variables (Fraunces latin, Newsreader
latin normal e italic). La itálica solo se usa en el mensaje final, al final de
un recorrido de 73 s. Si en H9 el peso molesta, se puede dejar de precargarla y
que llegue bajo demanda. No se optimiza antes de medir.

### D-019 · Corrección de la tabla de contraste de la propuesta

La tabla de `ART_PROPOSAL.md:62-65` se recalculó con la misma fórmula que la
propuesta declara usar (luminancia relativa + `(L1+.05)/(L2+.05)`). Tres de las
cuatro cifras no cuadran:

| Fondo | Propuesta | Recalculado | Δ |
|---|---|---|---|
| `skyHorizon` ch1 `#F7B267` | 7.89 | 7.89 | — |
| `skyHorizon` finale `#E8824F` | 5.64 | **5.30** | −0.34 |
| `ground` ch1 `#7E9648` | 4.24 | **4.35** | +0.11 |
| `ground` finale `#66763C` | 3.00 | **2.89** | −0.11 |

**La conclusión se sostiene**, y por una vía independiente: se verificó la opción
que la propuesta eligió (marfil `#FFFBF0` sobre el scrim `rgba(46,36,71,.55)`),
que da **5.08 / 6.47 / 7.22 / 8.83** en los cuatro fondos. Peor caso 5.08, con
margen sobre el 4.5 que pide la regla 12 del brief. El título marfil sobre el
cenit da 11.22 (esta sí coincide exacto con la propuesta).

Se adoptan la decisión y las cifras corregidas.

---

## 2026-12-15 · Reorganización

### D-020 · Audio con varias fuentes: `ambient.ogg` + respaldo `.m4a`

El autor aportó `public/audio/ambient.ogg` (Ogg Vorbis, 1.7 MB) en vez del
`ambient.mp3` del brief. Safari antiguo (iOS < 17) no reproduce Ogg Vorbis, así
que el contrato cambia de `audio.src: string` a `audio.sources: string[]`, en
orden de preferencia. En tiempo de ejecución se elige la primera fuente que
`HTMLAudioElement.canPlayType` acepte. Si la elegida no existe (p. ej. el `.m4a`
aún no está), la experiencia sigue en silencio. `validateConfig` exige al menos una
fuente con extensión `.ogg`, `.m4a` o `.mp3`. El archivo se pide **después** del
clic, así que no cuenta para el presupuesto de carga inicial.

### D-021 · Hitos fusionados: 7 sesiones en vez de 10

Aprobado por el autor. H1+H2 van juntos (lógica sin arte) y absorben el audio
básico de H8. El resto de H8 (polen, reduced-motion) va con H7. H9+H10 se juntan.
Los números de hito no cambian y el tag lleva el último hito de la sesión. Tabla en
`docs/MILESTONES.md`.

### D-022 · Las referencias son el criterio de arte para flores y look

El autor autoriza basar las flores (H3) y la pasada de arte (H5) en
`docs/references-img/`. Las recetas del brief (§10) siguen siendo el punto de
partida; donde las referencias contradigan un detalle no estructural (curvatura,
proporciones, número exacto de pétalos dentro del rango), mandan las referencias.
El autor da el visto bueno final sobre capturas.

## 2026-12-15 · Sesión 1 (H1 + H2)

### D-023 · `timing.handSec` (4.5 s) se añade al contrato

El brief fija la etapa `hand` en ~4–5 s, pero `timing` no la tenía. Es un tiempo
de contenido, así que va en `journey.config.ts` y no como constante en el código.
`validateConfig` exige que todos los `timing` sean > 0.

### D-024 · `components/JourneyApp.tsx` orquesta fuera de `experience/` y `ui/`

Une `useJourney`, el audio, el `<Canvas>` (con `dynamic(..., { ssr: false })`) y
la UI. No dibuja nada propio: no es 3D ni 2D, así que no va en ninguna de las dos
carpetas. Tampoco usa Tailwind: solo `style`. Los colores llegan a `ui/` como
variables CSS `--c-*` derivadas de `journey.config.ts`.

### D-025 · Las props de refs se llaman `*Ref` (`runtimeRef`)

`eslint-plugin-react-hooks@7` (compilador de React) solo permite mutar una prop
en `useFrame` si su nombre la delata como ref. `runtime` daba error
`react-hooks/immutability`; `runtimeRef` no.

### D-026 · Sombras `"percentage"` (PCF), no `true`

En three 0.186, `PCFSoftShadowMap` ya no existe y el renderer avisa
(`three.module.js:9152`). `shadows={true}` en R3F lo pide. `"percentage"` pide
directamente `PCFShadowMap`.

### D-027 · Avisos conocidos que no son nuestros

- `THREE.Clock: This module has been deprecated`: lo emite R3F 9.8.1 por dentro.
  Se va cuando R3F migre a `THREE.Timer`. No se parchea.
- `useFrame` limita el delta a 0.1 s. Por debajo de 10 FPS, el recorrido va más
  lento en vez de saltar. Es intencional; en Chrome headless con SwiftShader
  (~3 FPS) el recorrido se nota a cámara lenta.

## 2026-12-15 · Sesión 2 (H3)

### D-028 · Constructor de geometría propio en vez de `mergeGeometries`

`engine/flowers/builder.ts` acumula triángulos sueltos (posición + color por
vértice) y devuelve una `BufferGeometry` no indexada con `position`, `color` y
`normal`. Con `flatShading` no hace falta compartir vértices. A cambio, el conteo de
triángulos es exacto (el presupuesto se mide, no se estima), no hay tapas de
cilindro que nadie ve y cada cara lleva su color. No se usa `BufferGeometryUtils`.

### D-029 · Pétalos de una cara en campo, "almohada" en héroe

Pétalos y hojas de campo son una sola superficie con material `DoubleSide`: con
`flatShading`, three saca la normal de las derivadas de pantalla y el reverso se
ilumina igual que el anverso. Los héroes (`petalThickness > 0`) añaden una cara
trasera con el mismo contorno: pétalo cerrado con volumen, como la margarita de la
ref. 1. El material común está en `engine/flowers/material.ts` (`roughness` 0.86,
`metalness` 0) y H4 lo amplía con `onBeforeCompile`.

### D-030 · Margarita: pétalos anchos de punta redonda, no "finos" — color SUPERADO por D-038

`ART_DIRECTION.md` §4 pide "12–16 pétalos finos radiales". La ref. 1 y la regla 9
de `ART_PROPOSAL.md` ("pétalo con punta redonda… No hacer: pétalos finos") piden lo
contrario. Es un detalle no estructural, así que manda la referencia (D-022). Se
quedan 14 pétalos (16 en héroe), el centro naranja en cúpula y el amarillo de la
paleta.

### D-031 · No hay tulipán en las referencias

Las refs. 4 y 6 son rosas. De ellas salen el volumen de copa, el degradado cálido
hacia la base y la punta algo abierta; la estructura sigue el brief (3 + 3
pétalos, 2 hojas largas). En campo, los pétalos exteriores llevan 3 columnas y los
interiores 1 (`innerCols`), con el mismo total de 120. Con 2 columnas, la arista
central de cada pétalo pintaba franjas oscuras con sol lateral, y los interiores
apenas se ven.

### D-032 · Tintes derivados; el tulipán usa `daisyCenter` como base cálida — base ACTUALIZADA por D-039

Las recetas no introducen colores: todo sale de `artFlowers` con mezclas y escalas
de brillo. Así salen la oclusión falsa en la base del pétalo y del tallo, el anillo
trasero más oscuro y el dorso de la cabeza entre tallo y hoja. El tulipán no tiene
token de centro: su base mezcla `tulip` con `daisyCenter` al 22 %.

### D-033 · `/lab`: solo en desarrollo, Leva generado desde las recetas

- `app/lab/page.tsx` llama a `notFound()` en producción (comprobado: 404 con
  `next start`) y lleva `robots: noindex`.
- El panel de Leva se genera desde `recipe.ranges`, así que una flor nueva aparece
  sola. "copiar parámetros" deja el JSON en el portapapeles para pasarlo a los
  `defaults`.
- El fondo "neutro" es la atmósfera del capítulo 1 desaturada (gris de igual
  luminancia, sin niebla): sirve para juzgar valores sin el tinte del atardecer y
  no añade colores.
- `Lighting` acepta un `sunOffset` opcional (por defecto, el de siempre) y el lab
  gira el sol con "sol °". El sol del recorrido (≈ 77°, a la izquierda) deja de
  perfil las caras que miran a +Z, así que las capturas de comparación usan 30°.
- URL: `?view=overview|sunflower|daisy|tulip|patch&bg=neutral&sun=30&wire&spin&clean&bare`.
- `components/LabApp.tsx` orquesta igual que `JourneyApp` (D-024).

### D-034 · Capturas y build en una copia aislada del proyecto

Next 16 toma `.next/dev/lock` en `next dev`: un segundo dev en la misma carpeta sale
con "Another next dev server is already running". `next build` toma `.next/lock`,
que el dev no ve, y si corre con el dev abierto le borra las rutas (sesión 1). En
esta sesión, dev, build y `next start` corrieron en una copia con su propio
`npm ci`, en los puertos 3317 y 3318 (el 3100 lo ocupaba otro proceso). El `:3000`
y el `.next` del autor no se tocaron. Las capturas son de Chrome headless por CDP
con GPU real (`--use-angle=d3d11`, Intel UHD por ANGLE), nunca SwiftShader.

### D-035 · `FLOWER_BLOCKOUT` se queda hasta H4 — CERRADA en H4 (eliminado)

`Field.tsx` todavía dibuja cubos con él, y quitarlo obligaba a tocar el recorrido,
que es trabajo de H4. El registro ya ofrece `buildFlower(type, detail, overrides?)`.

### D-036 · Girasoles hacia la cámara en el lab; la orientación final, en H4/H5 — CERRADA por D-040

Según el brief, los girasoles miran al sol. Con el sol del recorrido, a la
izquierda, se verían de perfil desde el camino, mientras que la ref. 5 los muestra
de frente y a contraluz. En la parcela del lab miran a la cámara ± 0.45 rad. Queda
abierto como P-6.

### D-037 · Las geometrías se liberan dentro del `<Canvas>`

La primera versión construía y liberaba las geometrías en `LabApp` (árbol de
react-dom). La prueba de dispose (5 cambios de un parámetro en Leva) dio +6
geometrías vivas por cambio. El `<Canvas>` es otro reconciliador y aplica las props
nuevas después que react-dom. Mientras tanto, three dibuja un frame con la
geometría ya liberada, la vuelve a subir a la GPU y ya nadie la libera. Ahora
`LabApp` construye (la tabla necesita los conteos) y `FlowerLab` libera desde
dentro del Canvas con `hooks/useDisposeOnChange`. Con eso quedan 7 geometrías
estables tras 5 cambios de parámetro y 10 de vista. **Regla para H4 en adelante:**
lo que dibuja el Canvas se libera dentro del Canvas.

### Notas para H4

- Cada flor tiene el origen en la base del tallo (y = 0), +Y arriba y la cara
  mirando a +Z. El viento puede ponderar el balanceo por `position.y`; las alturas
  son girasol 1.55 m, tulipán 0.5 m y margarita 0.36 m.
- Hay una geometría de campo por tipo, compartida por los `InstancedMesh` de todos
  los chunks. La variación (escala ± 18 %, guiñada, tinte) va por instancia.
- El torcido del disco (`twist`) solo se aplica con más de 2 anillos: con 2 dejaba
  astillas oscuras.
- `petalInset` hunde la base de los pétalos bajo el disco; sin él se ve el cielo
  entre pétalos.
- La luz es oscura en general: la cara en sombra de tallos y hojas queda casi
  negra. Es tarea de H5 (hemisférica y ambiente), no de las recetas.

## 2026-12-16 · Sesión 3 (H4)

### D-038 · Margarita blanca

Decisión del autor. Supera a D-030 **en el color**; la forma (14/16 pétalos
anchos de punta redonda, cúpula) no cambia. En `journey.config.ts`:
`daisy` = `#FFFBF0` (el marfil del guante y del texto) y `daisyCenter` = `#FFD84A`
(el amarillo que tenían los pétalos). La paleta no crece: `#E07B1A` deja de
usarse en las flores.

En `daisy.ts` se quita el oscurecimiento falso de la punta del pétalo
(`petal × (1 ± 0.04)`): con blanco, todo lo que baja de 1 se lee gris. Ahora la
variación entre pétalos solo los acerca hasta un 5 % al centro amarillo
(`PETAL_WARM_JITTER`). La base sigue con un 8 % de `center`. Con fondo neutro los
pétalos se leen blancos; con la luz del capítulo 1 se ven crema, que es el color
del sol, no el de los vértices. Antes/después en
`docs/captures/h4/h4-margarita-antes-despues.jpg`.

`ART_DIRECTION.md` §4 y su tabla de tintes siguen diciendo "margarita amarilla" y
"centro naranja": no se tocan sin que lo pida el autor (regla de `CLAUDE.md`).

### D-039 · Tulipán: base cálida con `sunflowerCenter` al 11 %

Con `daisyCenter` ahora amarillo claro, mezclarlo al 22 % (D-032) **aclaraba**
la base de la copa en vez de calentarla. Se usa otro token ya existente,
`sunflowerCenter` (`#6B3F10`), al 11 % (`WARM_BASE_MIX` en `tulip.ts`):
`#EDAF1C` frente al `#F8AF1D` anterior, con el mismo verde, así que la base queda
igual de cálida y algo más tostada. La captura antes/después es prácticamente
idéntica (`docs/captures/h4/h4-tulipan-antes-despues.jpg`).

### D-040 · P-6 cerrado: los girasoles miran al camino, cada uno a su manera

Decisión del autor. Cada girasol orienta la cara (+Z de la receta) hacia un punto
del camino 8 m por detrás de su posición: mira a quien llega. Sobre eso, con la
semilla de variación del capítulo, ± 0.5 rad de guiñada, ± 0.12 rad de cabeceo y
± 0.08 rad de alabeo. Margaritas y tulipanes: guiñada libre y ± 0.06 rad de
inclinación. Todo en `FIELD_ORIENTATION` (`engine/fieldLayout.ts`).

Consecuencia visible: con el sol a la izquierda, los girasoles de la izquierda
quedan a contraluz (cabeza oscura, como en la ref. 5) y los de la derecha de cara
al sol. Ver D-044.

### D-041 · Chunks por progreso del camino, una dispersión por capítulo

- `scatterAlongPath` devuelve también `u` (`SCATTER_STRIDE` 4 → 5) y la escala
  pasa de 0.8–1.25 a ± 18 % (`SCATTER_SCALE_JITTER`, la nota de H3).
- `engine/fieldLayout.ts` dispersa **una vez** por capítulo
  (`count × multiplicador del tier`) y reparte por `u` en
  `ceil(largo / 12 m)` chunks: 4 por capítulo (~9.8 m), 12 en total. Cada chunk
  trae sus matrices y su color por instancia en buffers empaquetados.
- Tinte por instancia: un brillo escalar 0.90–1.0 en `instanceColor`, que three
  multiplica por el color por vértice. Solo baja: subir no cambia el blanco y
  satura el resto. No introduce colores.
- `Field.tsx`: una geometría (`buildFlower(type, "field")`) y un material por
  campo, compartidos por sus chunks. `computeBoundingSphere()` por chunk + el
  alcance máximo del viento como margen.
- **`dispose={null}` en cada chunk.** El `dispose` de R3F 9.8.1
  (`events-*.esm.js:207`) llama a `dispose()` en **todas las propiedades** del
  objeto: al desmontar un chunk liberaría la geometría y los materiales que usan
  los demás. Cada chunk libera solo sus buffers de instancia
  (`InstancedMesh.dispose()`), y el campo libera geometría y materiales con
  `useDisposeOnChange` dentro del Canvas (D-037).

### D-042 · Viento: desplazamiento en el mundo, aplicado en local

`engine/flowers/wind.ts`, con `onBeforeCompile` sobre `MeshStandardMaterial`
(luces, sombras y niebla intactas). Se inyecta después de `#include <begin_vertex>`:

- peso por altura `h²` con `h = position.y / altura de la receta`;
- fase por instancia a partir de `instanceMatrix[3].xz`, sin atributo extra;
- dos senos y una ráfaga que recorre el campo en la dirección del viento;
- el desplazamiento se calcula en el mundo (todas se inclinan hacia el mismo lado)
  y se pasa a local con `Mᵀ / s²` (la matriz de instancia es rotación × escala
  uniforme). Así lo heredan la proyección, las coordenadas de sombra y el
  `customDepthMaterial`, que lleva la misma inyección: **la sombra se mueve con la
  flor**.

Un único uniform `uWindTime`, creado por `<Canvas>` y compartido por todos los
materiales. `WindClock` lo avanza con el delta **real**: en pausa el recorrido se
para y el campo sigue moviéndose (regla 7; medido: 3–10 % de píxeles cambian en
0.7 s con `timeScale` 0). Amplitud = 11 % de la altura × `chapter.ambient.wind`
(girasol ~9 cm con 0.5, margarita ~3 cm con 0.7). Con `prefers-reduced-motion` se
multiplica por 0.25: el campo no se congela, pero apenas se mueve.

### D-043 · `?debug&tier=low|medium|high` fuerza el tier

Para medir los tiers en escritorio. Solo funciona junto a `?debug`
(`tierOverride` en `engine/quality.ts`); sin él, siempre `detectTier`. La bajada
en caliente con `PerformanceMonitor` sigue pendiente para H9.

### D-044 · Medición de H4 y avisos para H5 y H9

Producción (`next start` en la copia aislada, D-034), Chrome headless con GPU real
(Intel UHD por ANGLE D3D11), 1600 × 1000, `dpr` 1. Muestreo cada 0.5 s durante el
recorrido completo:

| Tier | Ciclos | Draw calls máx. | Triángulos máx. | FPS caminando (mediana / p5) | `geo / tex` |
|---|---|---|---|---|---|
| high | 3 | 22 | 290.618 | 60 / 60 | 7/3 → 10/3, estable |
| medium | 1 | 22 | 173.758 | 60 / 60 | 7/3 → 10/3 |
| low | 3 | 16 | 65.318 | 60 / 60 | 7/1 → 10/1, estable |

El paso de 7 a 10 geometrías es el ramo placeholder de H2 (las mismas 10 que en la
sesión 1). El FPS mínimo puntual (36–42) coincide con las capturas de pantalla
de CDP; p5 = 60. Los triángulos incluyen la pasada de sombras.

- **Para H5:** las flores que dan la espalda al sol (margaritas giradas, girasoles
  de la izquierda) se ven casi negras o ciruela: el relleno ambiental es muy bajo
  (ya anotado en H3). Es luz, no receta ni orientación.
- **Para H9:** `medium` llega a 174k triángulos y el presupuesto móvil es
  < 150k. Extrapolando desde `low` (sin sombras, × 0.35 → 65k), sin sombras
  `medium` rondaría 112k, así que el exceso parece venir de la pasada de sombras
  (estimación, no medida). En H9 se decide si `medium` deja de proyectar sombras
  de flores o baja el multiplicador.

---

## Pendiente de decisión

| # | Tema | Se decide en |
|---|---|---|
| P-1 | ~~Paleta y tipografía definitivas~~ → cerradas en D-016 | — |
| P-2 | ¿Precargar o no la itálica de Newsreader (180.4 KB actuales) | H9 |
| P-3 | Sonido opcional de "oler" (¿o solo polen?) | H7 |
| P-4 | Post-proceso: ¿bloom en `high` de escritorio? | H9 |
| P-5 | ¿Migrar a TypeScript 7? | H9 |
| P-6 | ~~Girasoles: ¿miran al sol o a la cámara?~~ → cerrado en D-040 | — |
