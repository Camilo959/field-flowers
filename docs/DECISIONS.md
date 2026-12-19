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

## 2026-12-16 · Sesión 4 (H5)

### D-045 · Sol en cuadro, delante a la izquierda

Decisión del autor (opción recomendada). `engine/sun.ts`:

- disco a 32° a la izquierda del rumbo (−Z) y 14° sobre el horizonte, en cuadro
  como en las refs. 4 y 5;
- la luz direccional, con el mismo azimut, a 22° (`LIGHT_ELEVATION_DEG`). A 14°
  el suelo recibe sen 14° ≈ 0.24 de la luz y las sombras de los tallos cruzan el
  campo como rayas; a 22° recibe un 55 % más. Los 8° de diferencia con el disco no
  se perciben (A/B de la ronda 1).

Una sola fuente para la luz, el disco, el resplandor de la niebla y la
translucidez. El camino gira, así que el sol se mueve en el encuadre: se ve en
los capítulos 1 y 3; en el 2 queda fuera, a la izquierda, y solo se ve su
resplandor. El `/lab` usa las mismas constantes: `JOURNEY_SUN_AZIMUTH` (148) se
deriva de `SUN_AZIMUTH_DEG`, y su luz y su disco van a las mismas alturas que en
el recorrido.

### D-046 · Cielo procedural y relleno derivados de la atmósfera

**Cielo** (`engine/shading/sky.ts` + `Sky.tsx`). Esfera interior de 200 m que
sigue a la cámara (`depthTest` y `depthWrite` apagados, se dibuja primero):

- degradado `skyHorizon → skyTop` con curva 0.45;
- banda de bruma (seno ≤ 0.09) con el color de `fog`;
- disco de 1.5° con borde de 0.35°: el token `sun` acercado un 45 % al blanco
  (núcleo que quema);
- corona de 6° en mezcla *screen*;
- tramado de ±½ nivel contra las bandas.

**Horizonte sin línea.** Three mezcla la niebla *después* del tone mapping y en
sRGB (`fogColor` llega en el espacio de salida). Por eso el cielo se calcula en
sRGB, sin tone mapping, y comparte con la niebla de los materiales la misma
función GLSL `ffHaze`: el color de la niebla aclarado en pantalla hacia el sol.
En el horizonte, el suelo con niebla total y el cielo dan el mismo color a la
fuerza.

**Relleno.** Hemisférica (PERFORMANCE: 1 direccional + 1 hemisférica). Los dos
colores se derivan de la atmósfera viva:

- cielo: `skyTop` con un 30 % de `shadowTint`, a valor pleno, un 55 % hacia el
  neutro;
- suelo (rebote): `ground × sun` a valor pleno, un 40 % hacia el neutro, × 0.45.

La intensidad es `ambientIntensity × 0.55π`. En three ≥ r155 tanto la luz
directa como la indirecta pasan por Lambert (÷π). En H4 el color de suelo de la
hemisférica era `shadowTint` (~0.05 en lineal), así que una cara a contraluz
recibía ~8 % de su albedo y caía a negro (D-044).

En la ronda 1 se probó π: el relleno era 2.5 veces la luz directa sobre el suelo
y la imagen salió lechosa y lila. Con 0.55π, el suelo en sombra queda a ~0.45
del valor del suelo al sol (sRGB, cuentagotas en D-057).

### D-047 · Sombreado del mundo: translucidez, sombra con tinte, niebla con resplandor

`engine/shading/worldShading.ts`, inyectado con `onBeforeCompile` sobre
`MeshStandardMaterial` (luces, sombras y niebla siguen siendo las de three).
Los uniforms se comparten, uno por `<Canvas>`. Se incrusta `lights_fragment_begin`
de three 0.186.1 con el bucle direccional parcheado; si el patrón no aparece
(por ejemplo, tras subir three), lanza un `Error` en vez de pintar mal en
silencio.

- **Translucidez** (pétalos, hojas, briznas; `FLOWER_TRANSLUCENCY` 0.85, relleno
  1.0): con `flatShading` la normal mira siempre a la cámara, así que la cara a
  contraluz es `dot(n, l) < 0`. La luz que llega por detrás la atraviesa, con
  más fuerza mirando hacia el sol. Se relee la luz **sin sombra** y la sombra
  solo la atenúa hasta un 60 %: una lámina fina tapa su propia cara trasera en
  el mapa de sombras.
- **Sombra con tinte**: lo que la sombra proyectada oscurece gira hacia el tono
  de `shadowTint` con la misma luminancia, un 18 %. En materiales translúcidos
  baja al 35 % de eso: con más, un pétalo dorado en sombra vira a salmón
  (tulipanes de la ronda 2).
- **Niebla**: la exp² de three sin cambios; solo el color pasa a
  `ffHaze(fogColor, dir)` (D-046).
- **Caja de sombras ajustada** (`Lighting.tsx`). Con el sol bajo y de frente, la
  caja cúbica de 40 × 40 × 90 m se alineaba con el camino y metía ~80 m de flores
  en el pase de sombras: en el capítulo 1 había 147k triángulos solo de sombras.

  Ahora la caja cubre 16 m de suelo alrededor de un foco 12 m por delante de la
  cámara, más la sombra más larga que puede llegar desde el lado del sol
  (3 m / tan e). `top`, `bottom`, `near` y `far` se calculan a partir de
  `lightDirection`. Cerca del borde de la caja la sombra se desvanece (12 %), así
  que no se ve la línea donde se acaban las sombras.

### D-048 · Tonos derivados, sin hex nuevos

La paleta no crece (sigue en 6 colores base + `shadowTint`, D-016). Todo lo nuevo
son mezclas y escalas de tokens existentes. "Neutro" es la operación de
desaturar hacia gris de igual valor, no un color de la paleta.

| Uso | Derivación |
|---|---|
| relleno del cielo | `skyTop` + 30 % `shadowTint`, valor pleno, 55 % hacia el neutro |
| rebote del suelo | `ground × sun`, valor pleno, 40 % hacia el neutro, × 0.45 |
| tono de la sombra | `shadowTint` a valor pleno |
| resplandor y corona | `sun` × fuerza × `sunIntensity` relativa |
| disco solar | `sun` un 45 % hacia el blanco (núcleo sobreexpuesto) |
| suelo por vértice | multiplicadores `leaf/ground`, `path/ground`, `pétalo/ground` |
| alfombra lejana | el mismo suelo, un 60 % hacia `pétalo/ground` del capítulo |
| franja del camino | el tinte del terreno en ese punto × `ground/path` |
| matas de relleno | `stem → tint(leaf, pétalo)`; florecilla con `flowerPalette` del capítulo |
| viñeta y scrims | `Shade` (`shadowTint` del final), 15 % y 55 % |

### D-049 · Tone mapping Neutral en vez de ACES

A/B de la ronda 1 con el mismo encuadre: ACES vira los amarillos saturados hacia
naranja y aplana las sombras. Neutral (Khronos PBR Neutral, three 0.186) conserva
el tono de los tokens. Una constante compartida, `TONE_MAPPING` en
`components/experience/renderSettings.ts`, la usan el recorrido y el `/lab`.

### D-050 · Terreno: valle suave y alfombra lejana

Decisión del autor (valle suave). `engine/terrain.ts`, TS puro.

**Forma.**

- Llano hasta 16 m de la polilínea del camino. Las flores llegan a 14 m, así que
  todas quedan en llano.
- Sube 4.5 m en una rampa de 60 m, más 9 m entre 70 y 170 m, con ruido de semilla
  (± 40 %).
- Hacia el claro el corredor llano se alarga, así que el valle se cierra delante
  del final.

**Rejilla.** No uniforme y alineada al mundo: densa junto al camino (2 m) y
gruesa lejos (hasta 25 m). Son ~14.8k triángulos en 1 draw call, y no proyecta
sombra. `heightAt` interpola el triángulo exacto dibujado: las matas no flotan.

**Color.** Multiplicadores por vértice sobre `live.ground`, así la transición de
atmósfera sigue aplicándose:

- manchas de brillo (± 7 %) y grano (± 3 %);
- zonas hacia `leaf` y calvas hacia `path`;
- un velo de pétalo del 15 % a 7–28 m del camino.

**Alfombra lejana.** Un segundo atributo, `ffCarpet`: el mismo suelo girado un
60 % hacia el pétalo del capítulo dentro del valle. El vertex shader mezcla de
uno a otro entre 14 y 34 m **de la cámara**. De lejos, donde el relleno ya no se
dibuja, el campo se lee lleno de flores, como en las refs. 3 y 4.

### D-051 · Camino y claro con borde irregular

`buildPathStrip` (`engine/pathCurve.ts`) sustituye a la cinta de H1:

- 6 vértices a lo ancho y borde irregular ± 0.2 m (ruido con semilla,
  ART_PROPOSAL §4.11);
- una franja de 0.4 m que funde el color con el del terreno en ese punto;
- centro un 6 % más claro, borde un 10 % más oscuro y grano de ± 5 % a lo largo.

Son multiplicadores sobre `live.path`. El claro final es un disco de 40 lados
con el mismo contorno irregular y la misma franja. Todo es color por vértice,
sin texturas.

### D-052 · Densidad: relleno barato en los mismos chunks

H5 pedía subir la densidad o añadir un relleno bajo. Se eligió el **relleno**, y
los `count` de `journey.config.ts` **no cambian**: el pico medido en producción
ya es de 385k triángulos de 400k (D-057), así que no queda margen para más
flores.

**La mata** (`engine/flowers/cover.ts`) tiene 9 triángulos, ≤ 10 de
presupuesto: 3 briznas, un tallito y una florecilla de 5 triángulos con los
tokens del capítulo (`flowerPalette`). Viento, translucidez 1.0, recibe sombra y
no la proyecta.

**Reparto** (`layoutCover`, `engine/fieldLayout.ts`). Usa la misma partición en
chunks que las flores (`chunkPartition`) y el multiplicador del tier:

- banda cercana, de 1.15 a 6.5 m del eje: 3.2 matas/m² en high;
- banda lejana, de 6.5 a 24 m: 1.1/m²;
- en el último capítulo, un semidisco delante del final en 4 sectores. Sin él,
  el final mira a un prado vacío (ronda 1).

**Subchunks**: por chunk del camino, cercano, lejano izquierdo y lejano derecho.
Entero, un chunk de relleno (12 × 48 m) tenía una esfera de culling de ~25 m y
casi nunca quedaba fuera.

**Desvanecido por distancia en el vertex shader**: la mata encoge de 24 a 36 m
de la cámara. Un `useFrame` oculta los subchunks que quedan enteros más allá, sin
saltos.

### D-053 · Ráfaga de viento en el cambio de capítulo

ART_DIRECTION §8. Hay un uniform nuevo, `uWindGust`, en `WindUniforms`.
`WindClock` detecta el cambio de `chapterIndex` y lo lleva de 0 a 1 y de vuelta a
0 en `transitionSec`. La amplitud se multiplica por `1 + 1.2 × ráfaga`, y el
margen de culling (`reach`) incluye ese máximo. Un reinicio (`resetCount`) no
dispara la ráfaga. El cielo, la luz, el suelo y el relleno leen de `live`, así
que la transición sigue siendo la de `dampLiveAtmosphere`, sin duplicarla.

### D-054 · Viñeta y scrims del texto (2D)

- **Viñeta** (`ui/Vignette.tsx`). Degradado radial CSS en `Shade`, transparente
  hasta el 52 % y al 15 % en las esquinas. Va debajo del texto, con
  `pointer-events-none`. No es post-proceso, así que también va en móvil.
- **Mensaje final** (ART_DIRECTION §3b). Elipse de `--c-scrim` (`Shade` al 55 %)
  del tamaño del párrafo más 3 × 2 rem, difuminada 34 px: la meseta queda detrás
  de todo el texto, sin borde visible. `text-shadow` doble de ART_PROPOSAL §3a con
  `color-mix` sobre `Shade`.

  El primer intento, un `radial-gradient` con meseta al 58 %, se leía como una
  mancha oscura (ronda 1).
- **Título de la intro**. Con el cielo en degradado, detrás del título ya no está
  el cenit oscuro sino el tramo medio: daba p5 1.74 y mediana 3.30. Lleva el
  mismo scrim y queda en p5 4.75 y mediana 6.23.

  El contraste se mide con el texto oculto, sobre los píxeles reales de su caja.

### D-055 · Rondas de la pasada de arte

Las capturas son de `?debug&at=` (D-056), a 1600 × 1000, con GPU real. La hoja
`docs/captures/h5/h5-rondas-ch1.jpg` muestra las rondas una al lado de otra.

**Ronda 0 (base H4).**

- Cielo plano y suelo plano.
- Las flores a contraluz salen negras.
- Línea dura en el horizonte.
- Campo vacío más allá de 14 m.

**Ronda 1 (estructura).**

- Cambios: cielo, disco, valle, camino irregular, relleno, translucidez y
  `FILL_GAIN = π`.
- Resultado: lechoso y lila, pétalos de girasol rosados, 450k triángulos.

**Ronda 2 (equilibrio).**

- Relleno a 0.55π y tinte de sombra de 0.35 a 0.18.
- Translucidez sin la autosombra y luz a 22°.
- Tone mapping Neutral.
- Disco más blanco con corona.
- Relleno de 4/1.6 a 3.2/1.1 matas/m² y desvanecido de 28–42 a 24–36 m.
- Semidisco del final y scrim difuminado.

**Ronda 3 (presupuesto).**

- Caja de sombras ajustada y desvanecida.
- Subchunks del relleno.
- Alfombra lejana.

**Ronda 4 (detalle).**

- Tinte reducido en materiales translúcidos: los tulipanes dejan de verse
  salmón.
- Scrim en el título de la intro.

### D-056 · `?debug&at=0.16|0.5|0.84|fin` para capturas

`engine/debugParams.ts`. En el primer frame, `JourneyDirector` salta a ese punto:

- con un progreso: etapa `walking`, `progress`, capítulo, pausa con
  `timeScale` 0;
- con `fin`: etapa `bouquet`.

En los dos casos hace `resetCount++` para que la atmósfera y la cámara se
ajusten al instante. Espacio reanuda la marcha, que es como se grabó la tira de
transición. Sin `?debug` no hace nada.

### D-057 · Medición de H5 y avisos para H6 y H9

Producción (`next start` en la copia aislada, D-034), con `drive.mjs` como en
D-044: Chrome headless con GPU real (Intel UHD por ANGLE D3D11), 1600 × 1000,
`dpr` 1, muestreo cada 0.5 s durante el recorrido completo:

| Tier | Ciclos | Draw calls máx. | Triángulos máx. | FPS caminando (mín. / mediana / p5) | `geo / tex` | Viento en pausa |
|---|---|---|---|---|---|---|
| high | 3 | 41 | 385.520 | 27 / 60 / 60 | 10/3 → 14/3, estable | 11.7–13.6 % |
| low | 3 | 33 | 96.680 | 24 / 60 / 60 | 10/1 → 14/1, estable | 4.7–6.2 % |

Por punto en high (`?debug&at=`):

| Punto | Draw calls | Triángulos |
|---|---|---|
| intro | 37 | 330.9k |
| cap. 1 | 40 | 372.9k |
| cap. 2 | 37 | 322.3k |
| cap. 3 | 24 | 153.2k |
| final | 15 | 66.7k |

En low: 31/92.6k, 28/76.5k, 19/41.2k y 25.5k en el final.

En el capítulo 1, antes de los ajustes de la ronda 3, se desglosó así: relleno
51k, pase de sombras 147k, resto 205k.

**Contraste.** Texto marfil sobre los píxeles reales de su caja:

| Texto | p5 | Mediana |
|---|---|---|
| mensaje final (high) | 7.99 | 8.31 |
| mensaje final (low) | 7.18 | 8.31 |
| título de la intro | 4.75 | 6.23 |

**Cuentagotas de sombras** (cap. 1). Las sombras tienen color, son frías
(azul/rojo 0.22 → 0.51 en el suelo) y no caen a negro.

| | Al sol | En sombra |
|---|---|---|
| suelo | (101, 88, 22) | (43, 45, 22) |
| camino | (158, 105, 48) | (80, 48, 45) |
| suelo en H4 | — | (55, 48, 3) |

El mínimo de FPS es una muestra aislada de 448 y 456 (p5 = 60). En H4 era de
36–42. No está atribuido: queda para H9.

- **Para H6/H7:** la esfera de la mano y el ramo siguen siendo los placeholders
  de H1/H2, sin tocar. La mano y las flores héroe nuevas deberían usar
  `createWorldMaterial` (o `patchWorldShader`) para recibir la misma niebla, el
  mismo tinte y, los pétalos, la translucidez.
- **Para H9:**
  - `medium` no se midió en esta sesión. En H4 ya pasaba del presupuesto móvil
    (174k > 150k), y ahora suma el relleno (× 0.6) y el pase de sombras ajustado.
    Se decide ahí: sombras de flores fuera, o bajar el multiplicador.
  - El pico de high (385k) deja un 4 % de margen. Si H6/H7 suman la mano
    (≤ 3000) y las flores héroe (≤ 1500 × 3), cabe; si hace falta más, lo primero
    que se recorta es el alcance de las sombras (`SHADOW_REACH_M`).

## 2026-12-16 · Sesión 5 (H6)

### D-058 · Guante: receta procedural, una geometría por pieza

`engine/hand/glove.ts` tiene la misma forma que las recetas de flor: valores por
defecto, rangos con etiqueta en español para Leva y presupuesto (3000).

- **Forma.** Todo sale de un torno (`addLathe`) con secciones superelípticas:
  - palma de "almohada" que se estrecha hacia la muñeca;
  - puño con el borde doblado y la cara interior oscura;
  - falanges en cápsula, la distal con la punta algo bulbosa;
  - 3 costuras en el dorso.

  Colores por vértice y `flatShading`, como las flores.
- **Dedos.** 3 + pulgar (`journey.glove.fingerCount`). **1272 triángulos**.
  Cada falange es su propia geometría: palma y puño + 9 falanges + 2 del pulgar
  = 12 mallas.
- **Paleta.** `glove` y `cuff` de `journey.glove`. El interior del puño es
  `cuff` teñido hacia el `shadowTint` del final, y la costura es `glove` hacia
  `cuff`, algo más oscura. Sin hex nuevos (D-048).
- **Sin esqueleto ni `.glb`.** `experience/hand/GloveRig.tsx` monta grupos
  muñeca → nudillo → falanges y aplica la pose desde un ref en `useFrame`.
- **Coste.** 12 mallas × 2 (color y sombra) = +24 draw calls. Cabe (68 < 120).
  Si H9 lo necesita, se pueden fusionar la palma y las falanges que no se mueven
  entre sí.

### D-059 · Poses por direcciones, no por ángulos de Euler

El primer intento con Euler daba orientaciones difíciles de razonar: `offer`
salía de lado. `engine/hand/poses.ts` describe cada pose en el espacio de la
cámara:

- `fingers` (+Y local) y `palm` (+Z local). Se ortogonalizan y el pulgar queda
  en −X. `twist` es un Euler pequeño, solo para retoques.
- Curl por dedo de 0 a 1, repartido entre las falanges (máx. 78°/92°/64°),
  abanico, curl y oposición del pulgar, y `offset` respecto a la cámara.
- 8 poses con nombre: `float`, `beckon`, `open`, `shake`, `grip`, `catch`,
  `hold`, `offer`.
- `blendPose`, `blendFingers` y `blendPlacement` escriben en un objeto de
  salida, sin asignar nada por frame.

### D-060 · `lift`: el marfil a contraluz

El sol está en cuadro (D-045), así que la mano queda a contraluz. Con solo el
relleno frío se leía gris-lavanda, como ya pasaba con la esfera en H5.

`patchWorldShader` acepta una opción nueva, `lift`, que suma
`diffuseColor.rgb × uLift` a la emisiva (0.35 en el guante):

- Conserva el color del puño y de las costuras; una emisiva plana los habría
  igualado.
- La mano sigue recibiendo la niebla, el tinte de sombra y la luz del mundo
  (D-057).
- `lift` entra en la clave del programa.

### D-061 · Coreografía: atrapa y guarda en el puño (elegida por el autor)

- **Flor héroe.** Una por capítulo, con `buildFlower(type, "hero")`: girasol
  1292, margarita 1000 y tulipán 642 triángulos.
  - Se planta al 0.72 del rango del capítulo, a 1.35 m del eje, en el borde
    derecho del camino.
  - Proyecta sombra mientras está plantada y se mece leyendo `uWindTime`.
  - Termina antes de la ráfaga de transición (D-053).
- **Recogida.** Ocurre en una ventana medida en metros de cámara relativos a la
  flor (−8 → +0.6 m):
  1. el guante te suelta y gira la palma (`catch`);
  2. la flor se desprende y vuela en arco (0.9 m; 0.25 m con reduced-motion);
  3. el guante la atrapa;
  4. la mete en el borde doblado del puño;
  5. te vuelve a tomar la mano.
- **Manojo.** Mientras se camina, el manojo (1 → 3) asoma del puño. En
  `handoff` el guante abre, lo saca y lo ofrece al centro, más grande
  (× 1.25). En `bouquet` se queda estable.
- **Determinista.** `collectedAt` se calcula desde la distancia, así que los
  saltos de `?debug&at=` y el reinicio salen bien.
- **Diferencias con STORYBOARD.** Allí cada capítulo sube `bouquetCount`
  (5/9/7) flores al ramo. En H6 el guante lleva una por campo; el ramo
  completo es de H7, que se cuelga de `HandSeam` (`gloveRoot`, `gripSocket`,
  `bunchSocket`, `collected`, `offered`). STORYBOARD dice `hand` ≈ 9 s y la
  config, `handSec: 4.5`: no se tocó ninguno de los dos.

### D-062 · Timelines de GSAP en pausa, arrastradas con `seek`

- `useGSAP` crea tres timelines en pausa (`hand`, `pick`, `offer`) que solo
  animan objetos de canales guardados en refs.
- `useFrame` las mueve con `tl.seek()`:
  - `hand`, por el `stageTime` de la etapa `hand`;
  - `pick`, por metros (1 s de timeline = 1 m);
  - `offer`, por el `stageTime` de `handoff`.
- Así respetan la pausa (`timeScale`) sin código extra, y tanto los saltos de
  `?debug` como el reinicio son deterministas.
- El saludo del hover es el único tween en tiempo real (`contextSafe`): la
  intro no tiene reloj de recorrido.
- **Reduced-motion.** Las timelines se reconstruyen (`revertOnUpdate`):
  `hand` y `offer` duran × 0.6, sin `back.out`, y el arco de la flor es más
  bajo. Además, la flotación va a × 0.3, el hover solo inclina (sin saludo) y
  la amortiguación es más rápida.
- **Montaje doble de StrictMode.** El contexto de `useGSAP` revierte lo que crea
  el primer montaje, así que no quedan timelines dobles.
- **Medido en producción.** El panel muestra `gsap 3` en la intro, durante el
  recorrido, en el final y tras 3 reinicios, en los dos tiers.

### D-063 · Runtime: `distance`, `stridePhase` y `cue`

- `FirstPersonRig` escribe `distance` y `stridePhase` en el runtime (refs). El
  guante tira al ritmo del paso; en pausa el paso se detiene, pero la flotación
  sigue (regla 7).
- `ui/Intro` pasa hover, foco y apuntado por `actions.cue`, sin estado de
  React. En táctil, `pointerdown` cuenta como hover.
- Se quita el anillo de hover del botón, porque ahora reacciona el guante. El
  de `focus-visible` se mantiene.

### D-064 · `?debug&at=hand:t|handoff:t` y línea `gsap`

Amplía D-056. `at=hand:1.8` y `at=handoff:6` saltan a esa etapa y a ese
`stageTime`, en pausa. Se usaron para las tiras de "tomar la mano" y de
"entrega".

`DebugProbe` añade `gsap N`: el número de animaciones vivas de primer nivel
(`globalTimeline.getChildren(false, true, true)`). Sirve para comprobar que no
quedan timelines huérfanas.

### D-065 · Rondas visuales de H6

Hojas en `docs/captures/h6/`.

**/lab** (`h6-lab-rondas`):

1. **Silueta correcta, con tres fallos.** Se veía gris a contraluz, el puño
   tenía forma de trompeta y `offer` salía de lado.
   - Ajustes: poses por direcciones (D-059), `lift` de 0.2 a 0.35 (D-060), y
     en el puño `wristRatio` 0.78, `cuffFlare` 1.25 y `cuffLength` 0.04.
2. **`catch` y `hold` correctos** (se ve el dorso con las costuras).
   - Ajustes: el manojo entra en el puño (anclaje interior, `tuck` 0.3), y
     `open`, `grip` y `offer` suben en el encuadre.
3. **Validación.** Las 8 poses leen bien a contraluz.

**Recorrido** (`h6-intro`, `h6-tomar`, `h6-caminando`, `h6-recoger`,
`h6-final`, `h6-low`):

1. La intro y el capítulo 1 se ven bien, y la recogida funciona.
   - Problemas: el apretón se leía como un pulgar arriba, y el manojo final era
     pequeño.
2. **Ajustes.** `shake` más suelto, y el manojo final más grande (× 1.25), en
   un abanico más ancho.
3. **Validación**, sin cambios:
   - hover (llamar + saludo);
   - recogidas de margarita y tulipán;
   - caminando en los 3 capítulos;
   - tier `low`;
   - reduced-motion.

**Abierto:**

- La flor héroe plantada no destaca mucho entre las del campo.
- Durante el `tuck` la flor sale de lado un instante.

Los dos se pueden revisar en H7, cuando el ramo crezca.

### D-066 · Medición de H6

Mismo método que D-057: producción (`next start` en la copia aislada, D-034),
`drive.mjs`, Chrome headless con GPU real (ANGLE D3D11), 1600 × 1000, `dpr` 1.

| Tier | Ciclos | Draw calls máx. | Triángulos máx. | FPS caminando (mín. / mediana / p5) | `geo / tex` | `gsap` | Viento en pausa |
|---|---|---|---|---|---|---|---|
| high | 2 pasadas × 3 | 68 | 391.918 | 11 y 26 / 60 / 59 | 25/3, estable | 3, estable | 11.8–15.1 % |
| low | 3 | 47 | ~101k | 39 / 60 / 60 | 24/1 → 25/1, estable | 3, estable | 5.1–7.4 % |

- **Margen.** El pico de high es 391.9k: el capítulo 1, con la flor plantada y
  el guante proyectando sombra. Queda un 2 % por debajo del tope de 400k, así
  que no hizo falta recortar `SHADOW_REACH_M`.
- **Mínimos de FPS.**
  - Son muestras aisladas. Con desglose por ciclo (2.ª pasada de high y low),
    el mínimo cae en el primer ciclo, y los siguientes quedan en 39–52.
  - El 11 de la primera pasada de high no tiene ciclo asignado.
  - Hipótesis, sin atribuir: compilación de programas la primera vez, por
    ejemplo el pase de profundidad de la flor héroe, que no es instanciada.
  - En H5 el mínimo era 27. Queda para H9, por ejemplo precompilar con
    `gl.compile`.
- **Por punto en high** (`?debug&at=`, dev):

  | Punto | Draw calls | Triángulos |
  |---|---|---|
  | intro | 64 | 337.6k |
  | cap. 1 | 67 | 379.6k |
  | cap. 2 | 64 | 328.7k |
  | cap. 3 | 50 | 158.6k |
  | final | 38 | 72.1k |

- **Para H7.** El final está en 72k triángulos, porque al llegar al claro ya
  quedan pocos campos en cuadro. Así que el ramo cabe si se suma ahí y sus
  flores no proyectan sombra. Si en algún punto pasa de 400k, lo primero que
  se recorta sigue siendo `SHADOW_REACH_M`.

## 2026-12-17 · Sesión 6 (H7 + polen y reduced-motion de H8)

### D-067 · Ramo: cúpula de 21 flores héroe, 4 draw calls

`engine/bouquet/layout.ts` (TS puro) + `experience/bouquet/Bouquet.tsx`.

- **Cantidad**: `Σ bouquetCount` de la config (5 + 9 + 7 = 21). Todas son
  `buildFlower(type, "hero")` con dos ajustes por tipo, `height` y `headTilt`
  (`bouquetRecipeOverrides`). Así los tallos llegan al puño y las caras miran
  hacia ti.
- **Composición**:
  - Las cabezas van en puntos de Fibonacci dentro de una elipse (0.125 ×
    0.105 m) y se relajan 80 iteraciones para no solaparse.
  - La profundidad sale de una cúpula (`dome` 0.1, `back` 0.035): el centro
    sobresale y los bordes se van atrás.
  - Los 5 girasoles se reparten por muestreo del punto más lejano. Margaritas y
    tulipanes se intercalan con un Bresenham, así que no hay manchas de un
    solo tipo.
  - Cada flor tiene el tallo de su cabeza al puño (+Y), y la cara (+Z) hacia la
    cámara con un 75 % hacia fuera y un giro con semilla.
- **Corona** (`collar.ts`): 8 hojas con `addBlade`, solo a los lados y detrás
  (hueco delantero de 130°), para que el puño se vea. Colores `leaf`/`stem`.
- **Dibujo**: un `InstancedMesh` por tipo + la corona, sin sombra proyectada.
  Material `createWorldMaterial` con translucidez y `lift` 0.16, el resplandor
  tardío.
  - El brillo por instancia (`setColorAt`) da la reacción al hover sin
    materiales extra.
  - Geometrías y materiales se liberan con `useDisposeOnChange`, dentro del
    Canvas.

### D-068 · Entrega y pendientes de H6

- **`OFFER`** pasa de `[0.07, -0.24, -0.8]` a `[0.07, -0.205, -0.7]`: más
  cerca y más arriba. La cúpula queda en el centro y deja libre el tercio
  superior.
  - `OFFER_WINDOW.bloom` = [3.0, 6.2] s y `MESSAGE_START_SEC` = 6.4.
  - Se eliminan `OFFER_SLOTS`, `OFFER_SCALE`, `OFFER_GRAB` y
    `holdMatrices().offer`.
- **Continuidad**:
  - Las 3 flores recogidas mezclan de su matriz del manojo (`bunchMatrix`, con
    la geometría del ramo) a su hueco según `seam.offered`, con un arco leve.
  - Las otras 18 brotan del centro hacia fuera. Es una timeline de GSAP en
    pausa (`back.out`, 1.15 s cada una), arrastrada por el `stageTime` como en
    D-062.
  - `JourneyHand` oculta sus flores en `handoff`/`bouquet`.
- **Flor plantada legible** (D-065):
  - escala de plantada por tipo (`PLANT_SCALE`): girasol × 1.15, margarita
    × 2.1 y tulipán × 1.6. Con × 1.6 la margarita seguía sin distinguirse a
    9 m;
  - `lift` 0.12 en su material;
  - un halo de polen que orbita su cabeza desde 30 m antes. Las motas pasaron de
    2–3.4 cm a 4.5–7.5 cm, porque a 9 m no se veían.
- **`tuck` de lado** (D-065):
  - La mezcla se parte en dos tramos: `held` → erguida en el borde del puño
    (orientación de la cámara con −0.25 rad de giro) → `bunch`, según
    `regrip`. El slerp ya no pasa por la horizontal.
  - Además, mientras el guante se abre para atrapar la siguiente flor, las ya
    guardadas se mezclan hacia esa misma orientación erguida. Antes se tumbaban
    a la derecha del puño (se vio en la recogida de la margarita).
- **Mirada en el final**: el look-around del puntero va a × 0.2 en
  `handoff`/`bouquet` (`ENDING_LOOK_AROUND`). A × 1, pasar el puntero por el
  ramo inclinaba la cámara y sacaba el mensaje del cuadro.

### D-069 · Fuente del mensaje en 3D: woff estático generado de la misma Newsreader

troika-three-text 0.52.5 (dentro de drei 10.7.9) **no lee woff2**
(`throw 'woff2 fonts not supported'`), y `next/font` solo sirve woff2.

- La caché de `next/font` ya tiene la Newsreader Italic variable (latin).
  fontTools (Python local) la instancia a `wght` 400 y la guarda como `.woff`:
  `public/fonts/newsreader-italic-400.woff`, 32 KB, 224 glifos, con ñ, ¿ y
  ligaduras.
- Licencia OFL 1.1 junto al archivo (`OFL-Newsreader.txt`).
- Es un asset, no una dependencia: no hay nada nuevo en `package.json`.
- Se descartaron dos alternativas:
  - descargar la fuente de Google Fonts, porque sería otra versión y otra red;
  - SDF propio, porque ya hay troika.

### D-070 · Mensaje en el mundo: troika, por palabras, halo y bruma

`experience/bouquet/SkyMessage.tsx`. `ui/FinalMessage.tsx` queda como `<p>`
`sr-only` con `aria-live`.

- **Colocación**:
  - fijo en el mundo, a 9 m de la pose final de la cámara y 17° sobre el
    horizonte, mirando al ojo;
  - `fontSize` = 3.1 % del alto visible, `maxWidth` ≈ 15.5 em (~34 caracteres)
    y como mucho el 80 % del ancho.
  - En vertical se escala por el aspecto, con un mínimo de × 0.76 (≈ 20 px a
    390 × 844) y el 88 % del ancho. Con el × 1.15 inicial el párrafo se iba a
    6 líneas, se cortaba arriba y lo tapaba el ramo.
- **Aparición por palabras** (ART_DIRECTION §7):
  - `colorRanges` codifica el índice de palabra en R por carácter (troika
    respeta las ligaduras). Un `onBeforeCompile` del material base, que troika
    encadena, calcula el fundido y la subida en el vertex shader.
  - El color real sale de un uniform. `uTroikaUseGlyphColors` distingue el
    relleno del pase de contorno.
  - Stagger 0.13 s, fundido 0.9 s y subida de 0.3 em. Con reduced-motion:
    0.05 s, 0.5 s y sin subida.
- **Material**: `MeshBasicMaterial` marfil (`textOnSky`), sin tone mapping ni
  niebla. Halo con `outlineBlur` 45 % en `shadowTint` del final, al 55 %.
- **Bruma**: un plano sin textura detrás del párrafo, el scrim de §3b llevado
  al mundo.
  - Color y opacidad salen del token `textScrim`, que se usa al 62 %.
  - Caída radial con meseta 0.3 y márgenes de 3.4 × 3 em.
  - Aparece al ritmo de las palabras (75 % de la aparición completa). Si se
    adelanta, con medio párrafo encendido se lee como una mancha.
- **Contraste**: texto marfil frente a los píxeles reales de su caja, con
  `?debug&msg=bg` (oculta el relleno y conserva halo y bruma), a 1600 × 1000:

  | Variante | Caja p5 | Caja mediana | Bajo glifos p5 |
  |---|---|---|---|
  | solo halo | 3.73 | 5.61 | 5.89 |
  | bruma al 100 % | 7.19 | 11.93 | 11.26 (se leía como mancha) |
  | bruma × 0.55, meseta 0.15 | 4.22 | 7.82 | 7.10 |
  | **final** × 0.62, meseta 0.3 (high / low) | **4.63 / 4.62** | 8.61 | 7.90 |
  | final, 390 × 844, low | 5.16 | 8.64 | 8.45 |

- `?debug` imprime `message x y w h` (caja en pantalla) para medir.

### D-071 · Interacción con el ramo y sonido de oler (P-3 cerrado)

- **`ui/BouquetControls.tsx`**: un `<button>` circular sobre el ramo, con
  `aria-label` (`copy.bouquetLabel`) y foco visible. Solo existe en `bouquet`.
  - Puntero: el hover escribe NDC. Mantener 260 ms sin moverse = oler. Arrastrar
    más de 6 px = girar (con `setPointerCapture`). En táctil, un toque mece y
    mantener huele.
  - Teclado: con foco, la flor central reacciona. Enter/Espacio mantenido =
    oler, flechas = ±15° y Home = centrar.
  - Debajo hay una pista (`bouquetHintDesktop`/`Touch`) que se va al primer
    gesto.
- **Runtime**: `bouquet = { hover, focus, x, y, pokes, smelling, turnYaw,
  turnPitch }` + `actions.bouquetCue`. No hay estado de React por frame. En el
  3D se amortigua `smell`, y el giro pasa por un límite suave (`tanh`): ±40° de
  yaw y ±12° de pitch. Con ±50° el ramo de perfil se leía plano.
- **Reacción**:
  - se proyectan las 21 cabezas y la más cercana al puntero recibe energía de
    balanceo (0.15 rad, 1.1 Hz), que decae;
  - un toque = 1 y el foco mece la del centro;
  - al oler, el guante acerca el ramo (`SMELL_REACH` [0, −0.035, 0.1] m) y lo
    inclina hacia ti, y el polen sopla. Al principio subía el ramo sobre el
    mensaje, así que se cambió la subida por una bajada.
- **Sonido (P-3)**: `hooks/useCueSound.ts`, con
  `audio.smell = ["/audio/smell.ogg", "/audio/smell.m4a"]`.
  - Se crea en el primer gesto y elige la fuente con `canPlayType`.
  - Si falta el archivo, hay silencio (no se incluye ninguno).
  - Hace fade in 0.35 s / out 0.9 s, respeta el silencio y se pausa con
    `visibilitychange`.
  - Es seguro en StrictMode: nada corre al montar.

### D-072 · Polen: un `InstancedBufferGeometry`, todo en el shader

`engine/pollen.ts` + `experience/Pollen.tsx`.

- Quads con billboard en el espacio de vista y un disco suave en el fragment,
  sin textura. Material `ShaderMaterial` sin tone mapping (sRGB crudo, como el
  cielo), en los tokens `daisyCenter` y `sun`. La niebla se los come con la
  distancia.
- **Tres grupos**, por uniforms:
  1. **ambiente**: una caja de 18 × 4.2 × 18 m que envuelve a la cámara con
     wrap y deriva con el viento. La densidad sale de `chapter.ambient.pollen`;
     en el final es el 75 % del último capítulo.
  2. **halo**: orbita la flor héroe que toca (D-068).
  3. **ramo**: sale de la cúpula hacia ti. Con `seam.pollenBurst` (oler o
     brotar) salen más, más rápidas y más lejos.
- El tiempo es el reloj del viento, que sigue vivo en pausa (regla 7).
- Cantidades en PERFORMANCE.md. En GLSL, `active` es palabra reservada: la
  variable se llama `lit`.

### D-073 · `prefers-reduced-motion` en toda la experiencia

Lo de antes se mantiene: el rig sin bob ni look-around, la mano (D-062) y el
viento. Lo nuevo:

- **polen**: ambiente × 0.5, velocidad × 0.4 y soplo × 0.5;
- **brote del ramo**: sin rebote (`power2.out`) y × 0.6 de duración;
- **hover**: balanceo × 0.3, inclinación al oler × 0.3 y acercamiento × 0.5;
- **mensaje**: solo fundido, más corto;
- **2D**: velo de transición de 300 ms, y `motion-reduce:` en `Intro`,
  `RestartButton`, `PauseHint` y la pista del ramo.

### D-074 · Rondas visuales de H7

Hojas en `docs/captures/h7/` (`h7-rondas` las compara).

**Composición:**

1. **Ronda 1.** Funcionaba de punta a punta, pero tenía cinco problemas:
   - el ramo, demasiado grande, tapaba «de vida y»;
   - la cúpula iba pegada al puño;
   - el guante apenas se veía;
   - las caras formaban una pared plana;
   - dominaban los girasoles.
2. **Ronda 2.** Cúpula menor y más alta, tallos largos (1.58 / 0.95 / 0.9),
   caras hacia fuera, cúpula con profundidad y corona abierta por delante.
   - `OFFER` más arriba y el mensaje a 17°, para que la pista y «Volver a
     empezar» no caigan sobre el guante.

**Interacción:**

1. **Ronda 1.** El look-around inclinaba la cámara al pasar por el ramo, oler
   subía el ramo sobre el texto y el giro a 50° se leía plano.
2. **Ronda 2.** Look-around × 0.2, oler con bajada y acercamiento, yaw ±40° y
   balanceo más visible.
   - Píxeles que cambian en el área del ramo: reposo frente a hover 12.9 %,
     entre dos hovers 16.9 % y reposo frente a toque 20.0 %.

**Mensaje**: 4 rondas de contraste (D-070).

**Recoger** (`h7-recoger`): validado con el girasol (tira del `tuck` de −2.6 a
−0.9 m, siempre erguida), la margarita y el tulipán.

**No hecho**: la bruma del horizonte que se lee como muro rosado (el opcional
7). Queda para H9 (D-076).

### D-075 · Medición de H7

Mismo método que D-066: producción (`next start` en la copia aislada),
`drive.mjs`, Chrome headless con GPU real, 1600 × 1000. Cada ciclo incluye
ahora hover, oler 2.2 s y arrastrar antes de «Volver a empezar».

| Tier | Ciclos | Draw calls máx. | Triángulos máx. | FPS caminando (mín. / mediana / p5) | `geo / tex` | `gsap` | Viento en pausa |
|---|---|---|---|---|---|---|---|
| high | 3 | 69 | 392.718 | 15, 33, 58 por ciclo / 60 / 59 | 25/3 → 32/4 en el 1.er final, estable | 4, estable | 5.5–15.4 % |
| low | 3 | 48 | 101.106 | 43, 48, 44 / 60 / 60 | 25/1 → 32/2 en el 1.er final, estable | 4, estable | 5.9–6.7 % |

- **Final**: high 43 draw calls / 90.5k triángulos, low 29 / 47.4k.
  - Antes del ramo eran 38 / 72.1k.
  - El ramo, la corona, el polen, el texto (relleno + contorno) y la bruma
    suman ~18k triángulos y 5 draw calls.
  - Oler y girar no cambian las cifras.
- **`geo/tex`**: sube una vez en el primer final (ramo, corona, polen, bruma y
  el atlas SDF de troika) y no vuelve a subir en los ciclos 2 y 3. El texto
  queda montado toda la sesión, así que el atlas se genera una vez.
- **Pico**: sigue en el capítulo 1 (392.7k, un 1.8 % bajo el tope), igual que
  en H6. No hizo falta recortar `SHADOW_REACH_M`.
- **Mínimos de FPS**: muestras aisladas en los dos primeros ciclos de high, el
  mismo patrón que D-066. Queda para H9.

### D-076 · Pendientes para H9

- **Vertical**:
  - el ramo llena el ancho;
  - «Volver a empezar» cae sobre el guante;
  - la pista ocupa dos líneas.

  El mensaje ya escala (D-070).
- **Bruma del horizonte**: se lee como muro rosado en el capítulo 2 y en el
  final. Idea, sin hacer: que la niebla tome el color del cielo en esa
  dirección (la misma función que `sky.ts`) en vez de `fogColor` plano, solo
  sobre el horizonte.
- Si el autor quiere sonido de oler, faltan `public/audio/smell.ogg` y `.m4a`.

## 2026-12-17 · Sesión 7 (H9 + H10)

### D-077 · Rendimiento: precompilación, tier `medium` y `dpr` en caliente

**Método.** Producción en la copia aislada (D-034) y `drive.mjs` con dos
añadidos:

- `--noshots`: sin capturas de CDP, más un registro en la página de cada frame
  de más de 34 ms, con su etapa y su progreso;
- `--mobile --cpu=4`: viewport táctil y `Emulation.setCPUThrottlingRate`.

**Dos hallazgos sobre la medición** (corrigen D-066 y D-075):

1. **Los mínimos de 15–33 FPS eran sobre todo las capturas.** El mismo build
   de `hito-8`, con capturas, da mínimos de 24/30/34 por ciclo y p5 46. Sin
   capturas da 56/54/50 y p5 60. `Page.captureScreenshot` congela el
   compositor unos 100–300 ms.
2. **Pasados unos 3 min de carga sostenida, esta máquina se estrangula.** El
   build de `hito-8`, sin cambios, cae a 2–4 FPS durante unos 25 s en el
   ciclo 3. Lo hace también sin capturas y con `geo/tex` estable. A/B
   alternado (base, nuevo, base…, con 60 s de reposo): las caídas aparecen
   en los dos builds, en cualquier ciclo, y desaparecen con reposo. Es la
   temperatura de la GPU integrada, no el código. Por eso el FPS se lee en
   corridas de un ciclo con reposo, y los 3 ciclos sirven para la memoria.

**Precompilación** (`experience/Precompile.tsx`). El tirón real del primer
ciclo era 100–117 ms + 67 ms al pasar de `walking` a `handoff`, más 50 ms al
plantarse la flor. Era la compilación de programas que pasan el recorrido
ocultos: ramo, corona, polen del final, bruma, texto troika y la sombra de la
flor plantada. `gl.compile`/`compileAsync` usan `traverseVisible` y no los
ven.

- Ya montado todo y con el atlas de troika listo (o tras 3 s), un `useFrame`
  hace una sola vez: todo visible, sin frustum culling, `castShadow` en lo
  marcado con `userData.precompileShadow`, y `gl.render` dentro de una
  tijera de 1 × 1 px. Compila los programas, incluido el pase de sombras, y
  sube los buffers sin que se vea. Después restaura.
- A/B en corridas limpias de un ciclo en high: el base tiene 100–117 ms + 67 ms
  en el final en las 2 de 2. El nuevo, 0 frames de más de 50 ms en 2 de 2.
  La carga inicial pasa de ~1.0–1.4 s a ~1.3 s, detrás de `LoadingSky` (D-080).
- Al terminar, avisa (`onReady`): la intro habilita la mano.

**`medium`** (sin medir desde H4). Antes: 246k triángulos / 68 draw calls en
escritorio, y 239k con 390 × 844 y CPU × 4. Presupuesto móvil: 150k / 80.

| Variante (escritorio, 1600 × 1000) | Triángulos máx. | Draw calls máx. |
|---|---|---|
| 0.6, con sombras de flores (H4–H8) | 246.1k | 68 |
| 0.6, sin sombras de flores | 158.8k | 61 |
| **0.5, sin sombras de flores** | **136.7k** | **61** |

- **Decisión**: se quitan primero las sombras de las flores de campo (el pase
  de sombras era el 35 % de los triángulos, como estimaba D-044). Con eso no
  bastaba, así que el multiplicador baja de 0.6 a 0.5.
- El guante y la flor plantada siguen proyectando sombra, así que la mano no
  flota.
- `TierSettings.flowerShadows` (high sí; medium y low no). CLAUDE.md y
  PERFORMANCE.md quedan actualizados.

**Bajada en caliente.** `PerformanceMonitor` de drei solo baja el techo del
`pixelRatio`, de 0.25 en 0.25 hasta 1. Es un `useState` que cambia en esas
bajadas, nunca por frame. El tier no cambia en caliente: reconstruir campos y
materiales costaría más tirones de los que ahorra. Con CPU × 4 en vertical baja
a 1.0 solo. Es una desviación de PERFORMANCE.md («el tier puede bajar en
caliente»), que queda corregido.

### D-078 · Encuadre vertical

Las poses del guante se afinaron en 16:10 con el fov vertical fijo. A 390 × 844
el ancho visible cae al 29 %: el ramo desbordaba y la mano de `walking` quedaba
casi fuera.

- `portraitFraming(aspect)` en `engine/hand/poses.ts`, aplicado en un solo
  sitio, la colocación en el espacio de la cámara:
  - `depth = (1/aspect)^0.45`, con tope 1.6 (× 1.42 a 390 × 844). Multiplica
    todo el offset: la mano se aleja por su línea de visión, así que queda a la
    misma altura en pantalla y se ve más pequeña;
  - `x = aspect / 0.9`: el lateral se acerca al centro.
  - En apaisado no cambia nada.
- El ramo cuelga del `gripSocket` y el polen del ramo usa `bouquetCenter`, así
  que siguen a la mano sin más cambios.
- UI: la pista del ramo y «Volver a empezar» van en una línea
  (`whitespace-nowrap`; pista a `clamp(0.6rem, 2.7vw, 0.8rem)`, tracking
  0.08em en vertical). «Silenciar» sube arriba a la derecha en vertical,
  porque la pista de una línea ocupa todo el ancho de abajo. El botón de la
  mano de la intro pasa a `min(22svh, 44vw)`.
- Al oler, el ramo se acerca y vuelve a ocupar más ancho. Es un gesto
  momentáneo y se deja así.
- Gestos táctiles por CDP (`Input.dispatchTouchEvent`):
  - mantener en `walking` pausa (`timeScale` → 0.01, el viento sigue);
  - en el ramo, un toque mece, mantener huele y deslizar gira.
- Hojas: `docs/captures/h9/h9-vertical`, `h9-etapas-390` y `h9-gestos`.

### D-079 · Bruma del horizonte: la niebla hacia el cielo bajo

Decisión del autor (opcional de H7). El muro era un salto de luminancia.
Medido a 1600 × 1000, x = 200:

| | Cielo sobre las colinas | Colinas con niebla total |
|---|---|---|
| final | (194, 137, 105) | (215, 176, 162) |
| cap. 2 | (215, 176, 139) | (244, 208, 164) |

El token `fog` es más claro que el cielo justo encima del horizonte, y en el
final además es rosado frente a un horizonte naranja.

- `deriveHorizonFog` (`engine/shading/sky.ts`): mezcla la niebla efectiva al
  80 % (`fogToHorizon`) hacia el color del cielo en lo alto de la banda de
  bruma (`skyHorizon → skyTop` con la misma curva del shader).
- Se usa a la vez en `scene.fog`, el fondo y el `uFog` del cielo, así que el
  invariante de D-046 se mantiene: sin línea en el horizonte.
- La banda `haze` baja de 0.09 a 0.06.
- No hay hex nuevos ni cambios en `content/`.
- Primero se probó mezclar hacia `skyHorizon` (0.45): las colinas quedaban más
  naranjas pero igual de claras. Con 0.6 hacia el cielo bajo mejoró, y con 0.8
  el capítulo 2 deja de leerse como pared.
- Después: final (215, 152, 120) y cap. 2 (232, 186, 140). Las colinas
  quedan algo más claras que el cielo, por el resplandor del sol (lejanía), y
  ya no rosadas.
- Hoja: `docs/captures/h9/h9-bruma` (cap. 2, final y cap. 1 de control).

### D-080 · Carga: auditoría, pantalla de carga y fallback

**Red** (producción, caché desactivada, hasta 5 s después del clic):

| | Antes del clic | Tras el clic |
|---|---|---|
| Documento + CSS | 9.7 KB | — |
| Fuentes | 118.0 KB (2 woff2) | — |
| JS | 485.6 KB | — |
| Audio | — | 1693.8 KB (`ambient.ogg`) |
| **Total** | **614 KB** (presupuesto < 5 MB) | |

- **P-2 cerrado.** La itálica de Newsreader ya no la usaba nada del 2D: el
  mensaje es 3D con su propio woff (D-069). Sale de `next/font`, y la carga
  inicial de fuentes baja de 180.4 a 118.0 KB.
  - El fallback sin WebGL usa ese mismo woff con un `@font-face`
    (`font-message`), que solo se descarga si se usa.
- **Audio**: `ambient.ogg` se pide solo tras el clic (`new Audio` en
  `start()`). `smell.*` no existe: el primer «oler» hace una petición que da
  404. `useCueSound` la tolera en silencio y no reintenta.
- **Geometrías**: se crean una vez (`useMemo` con dependencias estables). Tras
  3 ciclos por tier, `geo/tex` sube una vez en el primer final y se queda
  ahí (31/3 → 32/4 en high y medium, 31/1 → 32/2 en low), y `gsap` vale 4.
- **`LoadingSky`** (`ui/`): el cielo de la intro en CSS, con el sol que
  respira (`motion-safe`), hasta `onReady`. El título ya está encima y la mano
  queda `inert` hasta entonces. Se usa este velo y no el `loading` de
  `next/dynamic`: el Suspense de `dynamic` termina al llegar el chunk, antes de
  compilar. Sin spinner.
- **Error boundary** (`WorldErrorBoundary`, una clase: React no tiene otra
  forma) + `useWebGL`, que crea un contexto de prueba y lo libera. Si falla,
  se ve el cielo de la intro con el mensaje final en 2D: el regalo llega
  igual. Probado con `--disable-3d-apis` en escritorio y a 390 px. Hoja:
  `docs/captures/h9/h10-carga-fallback`. El camino del boundary (el 3D lanza
  después de montar) no se forzó en la prueba.
- **Aviso conocido**: `THREE.Clock: This module has been deprecated` sale del
  propio `@react-three/fiber@9.8.1`. No se corrige sin subir de versión.

### D-081 · Metadatos y despliegue

- **Metadatos**: título «Para Yuli» (el autor lo confirma), descripción breve
  y `theme-color` = `skyTop` del capítulo 1, el cielo de la intro.
- **Iconos**: `icon.tsx` y `apple-icon.tsx` con `next/og`, sin dependencias.
  Son el sol sobre el degradado de la intro, con colores de la config y
  generados en el build.
- **`noindex` en tres capas**: meta `robots` + `googleBot` (`noindex,
  nofollow, nocache`), `robots.ts` (`Disallow: /`) y cabecera `X-Robots-Tag`
  en `next.config.ts` para todo, assets incluidos.
- **Despliegue**: repo **público** de GitHub y Vercel conectado a él. Cada
  push a `main` publica producción, y otras ramas dan vistas previas. La rama
  local pasa de `master` a `main`. Sin variables de entorno.
  - *Corrección (Pulido 2, 2026-12-18)*: aquí decía «privado». El repo es
    **público** por decisión del autor. No cambia nada del despliegue: el
    `noindex` sigue igual y no hay secretos en el repo (ver la línea siguiente).
- **Antes de subir**: `git ls-files` + `git grep` de secretos, sin
  resultados. `.claude/settings.local.json` queda en `.gitignore`, igual que
  `.env*` y `.vercel`. La copia aislada vive fuera del repo.

## 2026-12-18 · Pulido 1 (después de `hito-10`)

**Antes de empezar.** El tag `hito-10` no existía: el último era `hito-8`.
Con el OK del autor se creó a posteriori, anotado, sobre `e071bbc`.

Método de toda la sesión: producción en la copia aislada (D-034). Base =
build de `hito-10` en `:3319`, nuevo en `:3318`, Chrome headless con GPU real.
Hojas en `docs/captures/pulido1/`: referencias 3/4/5 arriba, antes/después
abajo.

### D-082 · Cielo: tokens índigo/naranja y gradiente de 3 paradas en lineal

**Problema.** El cielo alto tiraba a lila o malva, y las refs. 4/5 piden un
horizonte naranja-dorado intenso que sube a azul profundo. Había dos causas:

- `skyTop` era ciruela (`#5B4D88` … `#3D3357`);
- el gradiente de 2 paradas mezclaba `skyHorizon → skyTop` en sRGB. Naranja ↔
  azul en sRGB pasa por un gris-malva.

**Tokens** (solo los de la rampa; sin colores base nuevos, la paleta sigue en
6 + `shadowTint`):

| | `skyTop` | `skyHorizon` | `sun` | `fog` |
|---|---|---|---|---|
| cap. 1 | `#5B4D88` → `#30509A` | `#F7B267` → `#FDA74A` | `#FFD666` → `#FFD45E` | `#F4C7A1` → `#F6C58E` |
| cap. 2 | `#554A82` → `#2E4B93` | `#F6A76B` → `#FB9D47` | `#FFD166` → `#FFD05E` | `#F1BE97` → `#F3BB86` |
| cap. 3 | `#484074` → `#2A4487` | `#EE9253` → `#F58C40` | `#FFCB66` → `#FFC95C` | `#E6AC85` → `#ECA87A` |
| final | `#3D3357` → `#24306A` | `#E8824F` → `#EE7A3E` | `#FFC978` → `#FFC56A` | `#C99A95` → `#D99A7E` |

- Sin cambios: `ground`, `path`, `shadowTint` (base del scrim, así que el
  contraste del texto no depende de esto), densidades e intensidades.
- `theme-color` (D-081) sigue siendo `skyTop` del capítulo 1, y cambia solo.

**Gradiente** (`engine/shading/sky.ts`). Tres paradas: horizonte → banda de
sol (`skyHorizon` mezclado con `sun` al 65 %) a 0.06 de altura → `skyTop`
a 0.42.

- Se mezcla en **lineal** y se pasa a sRGB con la OETF exacta. La bruma y la
  niebla siguen en sRGB (D-046).
- `skyGradientAt` replica la curva en CPU. `deriveHorizonFog` la usa, así que
  el invariante sin línea en el horizonte (D-046/D-079) se mantiene.
- **En el final**, dos paradas se derivan de `fogDensity` (0.022 → 0.030, sin
  campo nuevo en el contrato): la banda pierde oro (`bandSun × 0.4`) y el azul
  baja (`top − 0.14`). Sin esto, el mensaje perdía contraste (ver D-087).

**2D.** `LoadingSky` y `WorldFallback` usaban `from-(--c-sky-top) to-(--c-sky-horizon)`,
que en CSS también mezcla en sRGB. Pasan a una utilidad `bg-ff-sky`
(`globals.css`, `linear-gradient(in srgb-linear …)`) con la misma banda,
para que la carga no salte al abrir el 3D.

`ART_DIRECTION.md` §3, §3a y §3b actualizados: solo las filas de estos
tokens y los ratios recalculados, que suben (por ejemplo, el scrim sobre
`skyHorizon` del cap. 1 pasa de 5.08 a 5.31).

### D-083 · Sol, rayos y nubes en el shader del cielo

Todo dentro del shader del cielo: **0 triángulos y 0 draw calls** nuevos, y
nada de post-proceso.

- **Sol**: disco de 2.2° (antes 1.5°) con borde suave de 0.35°, núcleo casi
  blanco y anillo cálido. La corona baja de radio (6°), y hay un halo cálido
  ancho (`sun → skyHorizon`) en mezcla *screen*.
- **Rayos** (`RAYS_GLSL`, compartido con las montañas): ruido sobre el
  ángulo alrededor del sol, con más peso hacia abajo y desvanecido por la
  distancia. Escalan con `uSunGlow`, que ya sigue a `sunIntensity`, así que
  en el final bajan solos. Cruzan sobre las crestas, como en la ref. 4.
- **Nubes**: proyección a un plano de cielo, más fbm de valor con umbral y
  manchas grandes que dejan claros. Se iluminan desde abajo
  (`sun → skyHorizon`, blanqueado) y el cuerpo va hacia `skyTop` +
  `shadowTint` + niebla.
  - **No compiten con el mensaje.** Hay un claro **fijo** de 20° (con un
    borde de 12°) en la dirección del texto: el rumbo del camino, de la
    tangente inicial a la final, a 17° de elevación (`MESSAGE_ELEVATION_DEG`,
    ahora exportado desde `SkyMessage`). La cobertura baja un 40 % en el
    final.
  - **Por tier**: 3 octavas (`FF_CLOUD_OCTAVES`) en high y medium, 2 en low.
- **Hash.** `fract(sin(dot(p, k)) × 43758)` daba celdas cuadradas, con bordes
  rectos, en ANGLE/D3D11: el compilador reordena el `sin` y pierde precisión
  entre celdas. Se cambia por el hash sin seno de Dave Hoskins.

### D-084 · Montañas: 3 capas low-poly con perspectiva aérea

`engine/mountains.ts` (TS puro) y `experience/Mountains.tsx`.

- **Geometría**: 3 anillos de radio 150, 172 y 194 m, 96 segmentos, 3 filas
  (base, media y cresta). En total, **1 malla, 1 draw call y 1152
  triángulos**, sin sombras y `frustumCulled = false`.
  - Picos con semilla: alterna alto/bajo con un 70 % de sesgo, más una
    ondulación ancha (`lump`).
  - Ni zigzag regular (primera prueba) ni mesetas (segunda).
- **Valle** a 12° de acimut hacia donde va el camino. La escotadura es más
  estrecha cuanto más lejos está la capa (30°, 19° y 11°), para que la del
  fondo asome por el hueco, como en las refs. 3/4.
- **Parallax**: cada capa sigue a la cámara en XZ (0.86, 0.92 y 0.97) en el
  vertex shader, con un atributo de capa.
- **Material** (`ShaderMaterial`, en sRGB como el cielo, `fog: false`):
  - normal de faceta por derivadas;
  - la capa cercana sale de `shadowTint → ground → skyTop`;
  - las lejanas van hacia la niebla del horizonte y `skyTop` (perspectiva
    aérea, que crece con `fogDensity`);
  - **bruma de valle** por ángulo de elevación, para que la base se funda con
    las colinas de niebla total sin línea dura;
  - borde iluminado en la cresta y los mismos rayos del cielo.
- Todo el color sale de la atmósfera viva: las transiciones y el final no
  necesitan nada propio.

### D-085 · Flores: amarillo más vivo y contraluz en el borde del pétalo

Solo en los materiales translúcidos (`engine/shading/worldShading.ts`, clave
`ff-world-4`).

- `ffPetal(c)`: un peso por color que es 1 en amarillo-naranja saturado y 0
  en verdes (hojas, briznas) y blancos (margaritas).
- **Luz directa blanqueada** sobre el pétalo (`PETAL_WHITEN` 0.5), hacia su
  luminancia. El sol ámbar ya no tiñe el amarillo de ocre.
- **Transmisión** × (1 + 1.6·pétalo) y **borde a contraluz**
  `(1 − |n·v|)³ × toward² × 1.4`. Las caras vistas de canto, con el sol
  detrás, brillan (ref. 5).
- **`FILL_LOOK`** (`engine/atmosphere.ts`): `shadowMix` 0.3 → 0.4 y
  `skyWhiten` 0.55 → 0.62. Con el `skyTop` azul, la luz de relleno volvía
  oliva la cara en sombra del pétalo.
- **Guardas**:
  - no se toca el tinte de sombra de los translúcidos (D-055, los tulipanes
    salmón);
  - solo se suma luz, así que no vuelven las flores negras de H4.
- **Cuentagotas**:
  - girasol medio del cap. 1: (206,159,90) H 35° S 0.54 → (224,178,86) H 40°
    S 0.69;
  - tulipán cercano del cap. 3: L 0.31 → 0.38, tono 36–37°, no salmón.

### D-086 · Vista previa al compartir

- **Imagen**: `src/app/opengraph-image.jpg` y `twitter-image.jpg`
  (convención de archivos de Next, que no admite WebP), más `.alt.txt`.
  - 1200 × 630, JPG calidad 86, **103 KB**.
  - Es una captura real de la intro del build final en high, a `dpr` 2 y
    reducida con Lanczos: atardecer, girasoles y el guante esperando, sin ramo
    ni mensaje.
  - El título es el de la intro (Fraunces, con su scrim), con el texto
    cambiado a «Para Yuli» solo para la captura.
- **`layout.tsx`**:
  - `openGraph` (título, descripción, `website`, `es_ES`) y `twitter`
    (`summary_large_image`);
  - la descripción es la de siempre, extraída a una constante;
  - `metadataBase = https://${VERCEL_PROJECT_PRODUCTION_URL}`, la variable de
    sistema que Vercel pone en el build. El respaldo es `localhost:3000`. No
    hay URL fija ni variable que configurar.
- **`robots.ts`**: `Allow: /` para Twitterbot, facebookexternalhit, WhatsApp,
  TelegramBot, Slackbot, Discordbot y LinkedInBot; `Disallow: /` para el
  resto.
  - Sin esto, los bots que respetan robots no leen las meta tags.
  - El `noindex` (meta y `X-Robots-Tag`, D-081) no cambia, así que sigue sin
    indexarse.
- **Comprobado en `next start`** (con `VERCEL_PROJECT_PRODUCTION_URL` de
  prueba):
  - `og:image` y `twitter:image` absolutas, 1200 × 630, con su alt;
  - las dos imágenes dan 200 `image/jpeg`.
  - **Pendiente**: verificarlo en la URL de producción cuando exista el
    despliegue.

### D-087 · Rondas, contraste y medición

**Ronda 1 (estructura).** Tokens, gradiente, sol, rayos, nubes y montañas.
Lo que se vio, y cómo se corrigió:

- El cielo salía todo naranja (`top` 0.72 → 0.42).
- El disco se leía como anillo: núcleo más blanco y corona más pequeña.
- Las nubes no se veían: la máscara de claros tapaba el centro, así que se
  ensancharon las manchas. Además tenían bordes rectos, por el hash (D-083).
- Las montañas eran losas con una base dura: más segmentos y bruma de valle.
- Un error de plantilla dejaba la bruma al máximo (`max(valley, 1)`).

**Ronda 2 (equilibrio).**

- Flores (D-085) y `FILL_LOOK`.
- Nubes en estrías más pequeñas.
- Variación de crestas.
- `bg-ff-sky` en la carga.
- El tramo medio aún tiraba a púrpura: `skyTop` más azul y `bandSun` de
  0.45 a 0.65.

**Ronda 3 (legibilidad).** El cielo más claro y con nubes bajó el contraste
del texto:

| Texto (p5 de la caja) | Base `hito-10` | Ronda 2 | Final |
|---|---|---|---|
| Título de la intro, high | 4.75 | 3.96 | **4.60** |
| Título de la intro, low 390 | 3.56 | 3.28 | **4.64** |
| Mensaje del final, high | 4.62 | 3.73 | **6.13** |
| Mensaje del final, low 390 | 5.16 | 4.22 | **7.27** |

- El claro de nubes pasa a ser fijo hacia el texto, de 20°.
- Las paradas del final se derivan de `fogDensity` (D-082).
- Se corrigieron las mesetas de las crestas.
- La intro a 390 ya fallaba en la base (3.56) y ahora pasa.

**Transiciones.** Tiras en tiempo real (cap. 1→2→3, y cap. 3 → entrega →
ramo) sin saltos: todo sale de `live` (`dampLiveAtmosphere`). Hoja:
`pulido1-transicion`.

**Medición.** Por punto (panel de `?debug`), las montañas suman exactamente
+1 draw call y +1152 triángulos; cielo, nubes y rayos, 0. Corrida A/B de
un ciclo con reposo, alternando base y nuevo:

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando, base (mediana / p5) | FPS caminando, nuevo |
|---|---|---|---|---|---|
| high | escritorio | 69 → 70 | 392.7k → 393.9k | 60 / 54 | 60 / 56 y 60 / 60 (dos corridas) |
| medium | escritorio | 61 → 62 | 136.7k → 137.9k | 60 / 58 | 60 / 60 |
| medium | móvil, CPU × 4 | 55 → 56 | 131.6k → 132.8k | 60 / 46 | 58 / 48 |
| low | escritorio | 48 → 49 | 101.1k → 102.3k | 60 / 60 | 60 / 60 |

- **Early-Z en el cielo** (encontrado en esta medición). La primera A/B dio
  high 54 / 47 y 48 / 34 frente a 60 / 51 de la base. El cielo se dibujaba
  **primero** y sin prueba de profundidad (`renderOrder −1000`,
  `depthTest: false`). Su shader, ahora con nubes y rayos, corría en todos los
  píxeles, también en el ~55 % que luego tapa el terreno.
  - El cielo pasa a dibujarse **después** de lo opaco (`renderOrder 1000`),
    con profundidad 1 desde el vertex shader (`gl_Position.xyww`, la técnica
    del skybox) y prueba de profundidad. Así el early-Z descarta los píxeles
    tapados.
  - Las montañas van con `renderOrder 900`: después del terreno y antes del
    cielo.
  - No se usó la distancia: la cúpula (200 m, 48 × 24) y la capa lejana
    (194 m, hasta ~197 con el seguimiento) están demasiado cerca para fiarse de
    ella.
  - Visualmente es idéntico: diferencia por píxel < 2 % en los cinco puntos,
    solo viento y polen; el ramo a 390 da 7.7 % por el balanceo.
  - Lo transparente (polen, mensaje) no cambia: va en su propia pasada, al
    final.
- Corridas de un ciclo con 60 s de reposo entre cada una, alternando el
  orden. Una primera tanda con solo 8 s de reposo cayó en el estrangulamiento
  térmico de D-077: la base, en medium, dio p5 6, y no se usa.
- El pico sigue en el capítulo 1: high 393.9k, al 98.5 % del tope. Low no
  necesitó recortes aparte de las 2 octavas de nubes.

## 2026-12-18 · Pulido 2 (después de `pulido-1`)

Mismo método que Pulido 1: producción en la copia aislada (D-034). Base =
build de `pulido-1` en `:3319`, nuevo en `:3318`, Chrome headless con GPU
real. Hojas en `docs/captures/pulido2/`.

También se corrigió «repo privado» → **público** en CLAUDE.md, README,
MILESTONES y D-081 (con nota fechada). El `noindex` no cambia.

### D-088 · Frases al tocar el ramo

**Contenido.** Las 14 frases del autor, tal cual, en `copy.bouquetPhrases`.
Cada una va partida en `{ text, emoji }` (contrato `BouquetPhrase` en
`types/journey.ts`). Así el emoji va en su propio `span`, con la fuente de
emoji del sistema y sin halo. `validateConfig` exige al menos 2 frases (para
poder no repetir seguidas), `text` y `emoji` no vacíos tras `trim`, y ningún
texto duplicado.

**Orden** (`engine/bouquet/phrases.ts`, lógica pura).

- Una bolsa barajada (Fisher–Yates con `mulberry32`). La semilla sale de
  `crypto.getRandomValues` una vez por visita.
- No se repite ninguna frase hasta agotar la bolsa. Al rebarajar, si la
  primera de la nueva bolsa es la última mostrada, se intercambia con otra:
  nunca salen dos iguales seguidas.
- La bolsa vive en un `ref` de `JourneyApp` y sobrevive a «Volver a empezar».
- Prueba con 1000 semillas × 5 bolsas: 0 repeticiones dentro de una bolsa y
  0 frases iguales seguidas en el cambio de bolsa.

**Gestos** (`ui/BouquetControls.tsx`). Los que había no cambian: mantener =
oler, arrastrar = girar.

- Un **toque** es soltar sin haber arrastrado y antes de que se dispare el
  temporizador de oler (`holdToSmellMs`, 260 ms). Solo entonces se llama a
  `onTap`.
- **Teclado (cambio)**: Enter y Espacio olían al instante en `keydown`. Ahora
  usan el mismo temporizador de 260 ms que el puntero: soltar antes = frase,
  mantener = oler. Sin esto no había forma de pedir una frase con teclado.
  `onBlur` cancela el temporizador.
- Probado: toque corto → frase; mantener 700 ms (ratón y teclado) → oler sin
  frase; arrastrar → girar sin frase.

**Render** (`ui/BouquetPhrases.tsx`, 2D con Tailwind).

- El estado React es la lista de frases visibles (como mucho 2). Cambia por
  toque, nunca por frame.
- Al llegar una frase nueva, la anterior se funde en 300 ms y se retira con
  `onTransitionEnd`. Con toques rápidos, la vieja está a opacidad ~0.007
  cuando la nueva está entera.
- Animación CSS `ff-phrase-float`: aparece, sube ~2 rem y se va hacia los
  2.8 s. Con `prefers-reduced-motion`, `ff-phrase-fade`: solo opacidad.
- **Ubicación**. En apaisado, a los lados de la cúpula, alternando izquierda
  y derecha, a la altura de las cabezas o algo más abajo, sobre el campo. En
  vertical, en la franja libre entre el mensaje y la cúpula, con un ligero
  desfase alterno. Nunca encima del mensaje ni de «Volver a empezar».
- **Sin caja**: `font-body` en `--c-ink`, halo de 5 capas de `text-shadow` en
  `--c-shade` y un scrim radial muy difuso en `--c-scrim` (ART_DIRECTION §3b).
  No hay colores nuevos.
- **Accesible**: un `<p aria-live="polite">` (sr-only) con el texto de la
  última frase. La capa visual es `aria-hidden`, para no leerla dos veces.

**Rondas** (hojas `pulido2-frases-rondas` y `pulido2-frases-390-rondas`).

- **R1**: las frases salían encima de la cúpula y el scrim oscuro y elíptico
  se leía como una mancha.
- **R2/R3**: fuera de la cúpula (a 0.56 × su tamaño del centro), más abajo
  y sobre el campo, con el halo en los glifos.
- **Final**: en vertical, más arriba (`bottom-[65%]`) y con un halo de 5
  capas.

| Contraste (p5 de los glifos) | R3 | Final |
|---|---|---|
| Escritorio 1600 × 1000, high | 5.56–11.11 | **5.46–9.71** |
| 390 × 844, low | 4.47–6.62 (2 de 4 por debajo de 4.5 o en el límite) | **5.69–8.99** |
| `prefers-reduced-motion` | 6.52 | — |

Medido sobre capturas de producción con las animaciones detenidas en su
punto de máxima opacidad.

### D-089 · Flores planas a distancia (LOD)

**El problema.** El pico de high estaba en 393.9k de 400k triángulos, y el de
medium móvil en 132.8k de 150k. Hacía falta más densidad lejana y, a la vez,
liberar triángulos.

**Qué cuenta `gl.info`.** `gl.info.render.triangles` cuenta los triángulos
**enviados**, no los visibles. Encoger una flor en el vertex shader no ahorra
nada: el ahorro solo llega si se dejan de dibujar chunks enteros.

**Tarjeta plana** (`engine/flowers/flat.ts`).

- ≤ 4 triángulos por flor, con colores por vértice de la paleta de cada tipo
  y sin texturas. `FLAT_TRIANGLE_BUDGET = 4`, con el mismo `throw` en
  desarrollo que `cover.ts`.
- **Girasol**: tallo + hexagrama bicolor (dos triángulos en dos tonos de
  pétalo) + centro.
- **Margarita**: hexagrama achatado (se ve desde arriba en ángulo).
- **Tulipán**: tallo + hoja + copa.
- `FLAT_RECIPES` es un tipo mapeado sobre `FlowerType`: una flor nueva sin
  receta plana no compila.
- La tarjeta gira en Y hacia la cámara (billboard cilíndrico), antes del
  viento. El viento es el mismo (`h²`, fase por instancia).
- El hexagrama del girasol, visto siempre de frente, se leía como una
  estrella de David. Por eso la cabeza gira un ángulo distinto por instancia
  (`FF_HEAD_ROLL`, alrededor de `y = 1.5`, radio 0.23), es bicolor y lleva
  el centro más pequeño.
- La tarjeta no proyecta sombra.

**Bandas** (`lod: { start, end }`, con `mid` en el punto medio):

| Tipo | Aparece la plana | Se va la 3D |
|---|---|---|
| Girasol | 24 → 27 m | 27 → 30 m |
| Margarita | 12 → 14 m | 14 → 16 m |
| Tulipán | 13 → 15 m | 15 → 17 m |

- La plana crece en `[start, mid]` y la 3D encoge en `[mid, end]`, las dos
  en el shader y por instancia. Cuando la 3D empieza a encoger, la tarjeta ya
  está entera dentro de su silueta, así que no queda hueco.
- Las sustitutas ocupan **las mismas posiciones**, escalas y tintes que el
  campo 3D: `layoutFlat` repite la secuencia de `scatterField`.
- Tira al caminar (~0.6 m entre fotogramas, hoja `pulido2-lod-tira`): sin
  saltos visibles.

**`uEye`.** Las distancias se miden desde un uniform nuevo, `uEye` (la cámara
principal, escrito por `WindClock`), y no desde `cameraPosition`. En el pase
de sombras, `cameraPosition` es la luz: la sombra de la flor 3D desaparecía
en la banda. El relleno (D-052) pasa a usar `uEye` también.

**Chunks.**

- Los chunks 3D del campo se parten por lado del camino, como el relleno.
  La esfera de culling queda en ~8 m en vez de ~15 m.
- Un chunk 3D se oculta entero (también en el pase de sombras) cuando toda
  su esfera queda más allá de `lod.end` (`drawWithin`). Los planos, cuando
  toda su esfera queda dentro de `lod.start` (`drawBeyond`). Es el patrón
  `useFrame` que ya usaba el relleno.
- **Draw calls**: con un chunk plano por chunk del camino, medium móvil
  llegaba a 74 de 80. Ahora hay una malla plana por capítulo y lado, más las
  dos mitades del semidisco final.

**Mar plano** (`FLAT_SEA`). Son tarjetas extra que solo aparecen de lejos y
dan densidad sin coste cerca.

- Van de 1.6 a 40 m del camino, por la ladera (`heightAt`), y delante del
  final en semidisco.
- La densidad es 2.4 /m² × el multiplicador del tier: high 2.4, medium 1.2
  y low 0.84.
- Mallas aparte de las sustitutas. El borde cercano del mar dibujaba una
  línea de densidad. Ahora el inicio del fundido de cada instancia se
  desplaza de 0 a 10 m (`FF_FADE_JITTER`, `ramp` 10).
- **Hash sin seno**: el jitter no funcionaba en ANGLE/D3D11. Con
  `fract(sin(x) * 43758.5453)`, la precisión daba el mismo valor a todas las
  instancias. Se comprobó leyendo el shader compilado (enganchando
  `shaderSource`) y con una rampa de prueba de 80 m. Se cambió por un hash
  sin seno (Dave Hoskins) en `ffInstanceHash`.

**Resultado por punto** (panel de `?debug`, producción):

| Punto | high antes → después | low antes → después |
|---|---|---|
| intro | 66 / 339.5k → 78 / 286.7k | — |
| 5 % | 66 / 356.3k → 77 / 285.2k | — |
| cap. 1 | 69 / 381.6k → 75 / 260.8k | 47 / 98.2k → 54 / 86.4k |
| cap. 2 | 66 / 330.7k → 73 / 279.6k | 44 / 82.1k → 50 / 81.3k |
| cap. 3 | 52 / 160.5k → 61 / 173.2k | 35 / 46.8k → 42 / 60.8k |
| final | 44 / 91.6k → 46 / 96.3k | 30 / 48.6k → 31 / 52.5k |

- Medium móvil 390 (por punto): cap. 1 55 / 126.8k → 62 / 102.8k y cap. 2
  53 / 105.2k → 60 / 100.4k.
- El capítulo 3 y el final suben porque el mar se ve de lejos en campo
  abierto. Siguen muy por debajo del pico.
- Los draw calls suben 6–12, lejos de 120 / 80.

### D-090 · Montañas más verdes

Las refs. 3/4 tienen las laderas cercanas verdes, y las montañas de Pulido 1
se leían como arena. Solo cambian `MOUNTAIN_LOOK` y `updateMountainMaterial`
(`engine/shading/mountains.ts`). No hay hex nuevos ni cambios en `content/`.

- **Capa cercana**: `ground` → `leaf` (`nearLeaf` 0.75), con un toque de
  `shadowTint` (0.12) y de `skyTop` (0.15).
- **Capa lejana**: `fog` → `ground` (`farGround` 0.35) → `skyTop`. Conserva
  la bruma dorada.
- `aerial` [0.08, 0.22, 0.45], `mist` 0.7, `light` 0.45. La bruma de valle
  es `smoothstep(0.008, 0.036, dir.y)`, y la mezcla por capa
  `vLayer² · 0.25`.
- `leaf` es el verde de hoja de la paleta de flores, el mismo `Color` que ya
  usa el terreno (`FlowerJourney`).
- **Hallazgo**: parte de la «arena» de los capítulos 2 y 3 son las laderas
  del **terreno** dentro de la niebla, no las montañas. Al cambiar el
  material de las montañas, esos píxeles no cambiaban. No se tocó la niebla
  del terreno: cambiaría la atmósfera de todo el recorrido y el contraste del
  mensaje.
- Mismo coste: la misma malla de 1152 triángulos y 1 draw call.
- Va en su propio commit (`feat: pulido 2 - montañas más verdes`): se puede
  revertir sin tocar lo demás. Hoja: `pulido2-montanas`.
- **Mensaje del final**: su fondo no cambia frente a `pulido-1`. En high,
  la diferencia media por píxel en la zona del mensaje es 0.06/255 y ningún
  píxel cambia más de 8. En low a 390 es 0.68/255: un 1.3 % de los píxeles
  cambia más de 8, repartidos por toda la imagen (polen y viento).

### D-091 · Rondas y medición

**Campo lejano** (hoja `pulido2-campo-rondas`). Por orden:

1. Tarjetas planas + mar.
2. Girasol con giro por instancia, bicolor, y su banda de 18–22 m a 24–30 m.
3. Chunks planos por capítulo y lado, por los draw calls.
4. Mar en mallas aparte, con jitter del borde.
5. El hash sin seno.

Hojas finales: `pulido2-campo-high` y `pulido2-campo-low`.

**A/B del recorrido completo.** Un ciclo con 60 s de reposo entre corridas,
base y nuevo alternados, sin capturas (método de D-087):

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando, base (mediana / p5) | FPS caminando, nuevo |
|---|---|---|---|---|---|
| high | escritorio | 70 → 78 | 393.9k → **299.6k** | 60 / 51 | 60 / 54 |
| medium | escritorio | 62 → 70 | 137.9k → **128.8k** | 60 / 60 y 60 / 60 | 60 / 60, 60 / 58 y 60 / 60 |
| medium | móvil, CPU × 4 | 56 → 64 | 132.8k → **120.2k** | 54 / 46, 60 / 52 y 59 / 50 | 50 / 42, 58 / 49 y 60 / 52 |
| low | escritorio | 49 → 57 | 102.3k → **95.4k** | 60 / 60 | 60 / 60 |

- **El pico baja en todos los tiers.** high tiene ahora 100k triángulos de
  margen (estaba al 98.5 % del tope, ahora al 75 %), y medium móvil, 30k.
- **Medium móvil.** La primera pareja salió peor en los dos lados (base
  54 / 46, nuevo 50 / 42). Se repitieron dos parejas más en orden alterno,
  empezando por el nuevo: 58 / 49 y 60 / 52 frente a 60 / 52 y 59 / 50. Es
  ruido, no un coste fijo.
- **El final sube** porque el mar se ve en el semidisco delante del ramo:
  high 91.6k → 96.3k, medium 53.5k → 59.1k, medium móvil 52.3k → 72.4k y low
  48.6k → 52.5k. Sigue muy por debajo del pico.
- **Primera frase**: un coste de una sola vez. Con CPU × 4 da 150 + 100 ms
  (unos 40 + 25 ms sin estrangular); los toques siguientes, ≤ 50 ms. La
  fuente ya está cargada (Newsreader es variable), así que lo más probable es
  la primera búsqueda de la fuente de emoji y el primer estilo de la capa. Se
  acepta: el ramo está quieto.
- **Tirones aislados sin causa encontrada**: 867 ms al 93 % en 1 de 3
  corridas de medium móvil, y 109 ms al 97.7 % en 1 de 3 de medium
  escritorio. Al repetir no aparecieron (medium escritorio: 60 / 58 y
  60 / 60 sin frames > 50 ms en ese tramo). `Precompile` ya dibuja todo con
  todo visible, así que no es una compilación tardía. Queda como P-7.

## 2026-12-19 · Pulido 3 (después de `pulido-2`)

Mismo método que Pulido 1 y 2: producción en la copia aislada (D-034), con el
`npm run dev` del autor abierto en `:3000` sin tocar. Base = build de
`pulido-2` en `:3319`, nuevo en `:3318`, Chrome headless con GPU real (ANGLE
D3D11). Hojas en `docs/captures/pulido3/`. El autor autorizó editar
`journey.config.ts` en esta sesión.

### D-092 · Fondo y halo del texto en azul noche

**Problema.** El scrim del texto (`textScrim`, `rgba(46,36,71,.55)`) y el halo
de las letras (`--c-shade` = `shadowTint` del final, `#2E2447`) eran berenjena.
Contra el cielo índigo de D-082, se leían como una mancha morada.

**Color.** El `skyTop` del final (`#24306A`), que ya está en la paleta. No hay
colores nuevos.

- `textScrim`: `rgba(36,48,106,.65)`. Es más claro que el berenjena (L 0.035
  frente a 0.023), así que la opacidad sube de 0.55 a 0.65.
- Token nuevo `artFlowers.textShade = artAtmospheres.finale.skyTop`: una
  referencia, no un hex. En la UI 2D es `--c-text-shade`.
- **`shadowTint` no cambia.** Sigue en las sombras 3D, el guante, las montañas,
  la viñeta y los paneles de debug (`--c-shade`).
- Usan el azul noche:
  - el halo del título de la intro, de las frases del ramo y del fallback sin
    WebGL;
  - el `outlineColor` del mensaje 3D (`SkyMessage`); su bruma ya leía
    `textScrim`.
- **No** cambian las etiquetas pequeñas (pista del ramo, «Volver a empezar»,
  silencio y pausa): siguen en `--c-shade`, fuera del alcance y sin medir.
- `ART_DIRECTION.md` §3 y §3b ya muestran el scrim azul noche y las cifras de
  esta tabla. Se actualizó con permiso del autor el 2026-12-19.

**Contraste** (texto marfil frente al fondo real; producción; métodos de D-070,
D-087 y D-088). No hizo falta ninguna ronda: con 0.65 todo pasa a la primera y
nada baja.

| Texto | Método | Antes (`pulido-2`) | Después |
|---|---|---|---|
| Intro, 1600 × 1000 high | p5 de la caja, sin texto ni halo | 4.61 | **4.83** |
| Intro, 390 × 844 low | ídem | 4.63 | **4.65** |
| Mensaje final, high | `?debug&msg=bg`, p5 de la caja | 6.14 | **6.30** |
| Mensaje final, 390 low | ídem | 7.26 | **7.39** |
| Frases, high | p5 de los glifos, animación pausada (8 toques) | 5.11–12.82 | **5.22–11.37** |
| Frases, 390 low | ídem | 5.02–6.60 | **5.70–9.51** |

- La base reproduce las cifras de D-087 (4.60 / 4.64 / 6.13 / 7.27).
- Las frases salen al azar, así que se dan rangos. Las cifras «después» juntan
  dos corridas de 4 toques.
- Hojas: `pulido3-intro`, `pulido3-mensaje` y `pulido3-frases`.

### D-093 · Pantalla de carga: un girasol que se abre

`ui/LoadingSky.tsx` (Pulido 3).

- **Girasol en SVG**: 12 pétalos en `--c-petal` (`artFlowers.sunflower`), el
  disco en `--c-seed` (`sunflowerCenter`) y un tallo con hoja en `--c-stem`
  (`stem`). Sin hex nuevos.
- **Apertura**: cada pétalo sale cerrado y girado hacia el centro, con
  `@keyframes ff-bloom` (−38°, escala 0.34 × 0.22, opacidad 0.55). Se abre en
  3.6 s, en espiral (90 ms entre pétalos), y queda abierto. La cabeza gira muy
  despacio (`ff-turn`, 40 s por vuelta).
  - Con `prefers-reduced-motion` (`motion-safe:`) no hay animación: la flor
    está abierta y quieta.
- **Texto**: «Cultivando flores…» en `copy.loadingLabel` (contrato nuevo en
  `types/journey.ts`), en `font-body` marfil, con el halo en `--c-text-shade`
  y un scrim radial azul noche, difuminado y con caída larga.
- **Accesibilidad**: la capa visual es `aria-hidden`. Hay un `<p role="status"
  aria-live="polite">` (sr-only) que se vacía con `ready`: se anuncia la carga y
  no se lee después de disolverse.
- **Tiempo**: sin barra, sin porcentaje y sin retrasos. Se disuelve con
  `onReady`, como en H10.

**Rondas** (carga frenada por CDP: `Emulation.setCPUThrottlingRate` × 6 en
escritorio y × 20 a 390, más red lenta; sin código de depuración en la app):

| Ronda | Cambio | Línea, p5 de la caja (1600 / 390) |
|---|---|---|
| R1 | Grupo al 40 %, scrim `--c-scrim` | 2.88 / — (en el tramo claro del degradado) |
| R2 | Al 34 %, centro al 80 % | 6.16 / 6.07, pero el scrim era una elipse con borde: mancha |
| R3 | Scrim más ancho y difuminado (`blur` 10 px) | 3.50 / 3.32 |
| **Final** | Al 31 %, centro al 90 % → 66 % → 22 % → transparente, con `blur` | **4.80 / 4.58** |

Hoja: `pulido3-carga` (capullo → abriéndose → abierta, 390 y reduced-motion).

### D-094 · Velo del reinicio: el cielo de la intro

`TransitionVeil` se fundía al azul plano del final (`--c-veil`). Ahora usa
`bg-ff-sky`: el mismo degradado de la intro y de la pantalla de carga.
«Volver a empezar» se lee como volver al principio. Mismos tiempos: 900 ms, y
300 ms con `prefers-reduced-motion`. `--c-veil` ya no se usa y se borra.
Hoja: `pulido3-velo-tira` (antes y después, del clic a la intro).

## 2026-12-19 · Pulido 4 (después de `pulido-3`)

Mismo método que Pulido 1–3: producción en la copia aislada (D-034), con el
`npm run dev` del autor abierto en `:3000` sin tocar. El scratch de las
sesiones anteriores se había borrado: se rehízo la copia (`git clone` local +
`npm ci`) y un driver CDP propio en Node (WebSocket nativo, sin dependencias),
Chrome headless con GPU real (ANGLE D3D11). Base = build de `pulido-3` en
`:3319`, nuevo en `:3318`; las rondas visuales, con `next dev` en la copia.
Hojas en `docs/captures/pulido4/`. El autor autorizó añadir la configuración
de los pájaros a `journey.config.ts`.

### D-095 · Pájaros lejanos

Siluetas de postal: bandadas pequeñas que cruzan el cielo de vez en cuando.

**Contrato y config.** `BirdsConfig` y `BirdFlock` en `types/journey.ts`;
`journey.birds` en la config: bandadas (pájaros, tiers, acimut de entrada y
salida, elevación, distancia, segundos de cruce, `finale`), `firstSec`,
`gapSec`, envergadura, separación, aleteos por segundo, `fogInShade`,
`aerial`, `opacity` y los factores de `prefers-reduced-motion`. **Sin colores
propios.** `validateConfig` exige ≤ 3 bandadas, 3–7 pájaros por bandada,
distancia < 150 m (delante de las montañas), como mucho una `finale` y
< 100 triángulos en cada tier.

| Bandada | Pájaros | Tiers | Acimut | Elevación | Distancia | Cruce |
|---|---|---|---|---|---|---|
| 1 | 4 | high, medium, low | −55° → 45° (der. → izq.) | 12° | 115 m | 42 s |
| 2 | 7 | high | 55° → −25° (izq. → der.) | 16° | 100 m | 44 s |
| 3 (`finale`) | 4 | high, medium | −36° → −16° (a la derecha) | 8° | 120 m | 36 s |

Acimut desde el rumbo del camino (−Z), positivo a la izquierda, como el sol.

**Geometría** (`engine/birds.ts`, TS puro). Cada pájaro es una «V» de **2
triángulos**: un cuerpo mínimo (dos vértices, arriba y abajo) y una punta por
ala. Todos van en **un `InstancedMesh`** (1 draw call), sin sombras y con
`frustumCulled = false`. Atributos por instancia: bandada, semilla de fase,
retraso dentro del grupo (0–1.2 s) y escala (±15 %), más el desfase en la
formación (V suelta). Todo sale de `mulberry32` con semilla fija.

**Horario.** `scheduleFlocks` encadena las bandadas del tier: primer cruce a
los 5 s, después cruce, hueco de 24 s, cruce… y el ciclo se repite. **Nunca
cruzan dos a la vez.** El ciclo dura 199 s en high, 131 s en medium y 71 s en
low. Hay alguna bandada en su arco ~60 % del tiempo, y menos en pantalla,
porque los arcos salen del encuadre. Con el primer hueco de 8 s salía ~80 %:
demasiado para «de vez en cuando».

**Vuelo** (`engine/shading/birds.ts`, `ShaderMaterial` pequeño). Todo en el
vertex shader con `uWindTime`, el reloj del viento, que corre con el delta
real: **en pausa siguen volando** (regla 7).

- Trayectoria: un arco a distancia fija alrededor de la cámara, con el rumbo
  que serpentea un poco y la altura que ondula. El ancla sigue a la cámara en
  XZ (× 0.95, como las montañas): al caminar no se acercan.
- Bandada suelta, sin boids: cada pájaro se mece en su sitio, con su propio
  retraso.
- **Aleteo y planeo**: una compuerta lenta por pájaro alterna ráfagas de
  aleteo (~3 Hz, con fase propia) con tramos de planeo (alas quietas con un
  diedro leve). Encima, un alabeo suave.
- El plano del pájaro **mira a la cámara** (en horizontal): siempre se lee la
  «V» (ronda 3, ver D-096).

**Color.** Silueta = `shadowTint` vivo con un 25 % de `fog`: cálida, nunca
negra, sin hex nuevos. La **perspectiva aérea es la opacidad**:
`1 − exp(−fogDensity · distancia · 0.16)`. El material es transparente y se
mezcla con lo que tiene detrás (cielo, nubes, bruma o montaña). Así los
lejanos y los del final, con más niebla, se ven más tenues, y las
transiciones de capítulo se heredan de la atmósfera viva. La niebla de three
no sirve: a 100 m ya es total (como en las montañas, D-084). Se dibujan con
prueba de profundidad y sin escribirla, `renderOrder` 5 (antes del polen y
del mensaje).

**Zonas prohibidas.**

- **Título y mensaje**: un cono alrededor de la dirección del texto (la misma
  del claro de nubes, D-083), limpio hasta 16° y fundido hasta 24°. Basta
  para el título (~14° de semiancho) y el mensaje. Pesa 1 en
  `intro`/`hand`/`handoff`/`bouquet` y 0 caminando, cuando no hay texto (con
  `damp`). Ahí los pájaros se apagan, no se desvían.
- **Ramo**: en `handoff`/`bouquet` solo sigue la bandada `finale`, baja y a
  la derecha, lejos del sol y del mensaje. Las demás se funden. En vertical
  (390 × 844) cae fuera del encuadre: **en el ramo vertical no hay pájaros**,
  así que nunca pasan por detrás de las frases. En apaisado las frases van
  bajo el horizonte.

**Tiers.** high: 3 bandadas, 15 pájaros, 30 triángulos. medium: bandadas 1 y
3, 8 pájaros, 16 triángulos. low: solo la 1, 4 pájaros, 8 triángulos. Es la
que cruza por el centro: con la de la derecha, en un teléfono en vertical
nunca se veía un pájaro.

**`prefers-reduced-motion` (decisión).** Los pájaros se quedan, pero cruzan
a 0.6× (los cruces duran 1/0.6) y aletean a 0.4×. El cielo sigue vivo sin
movimiento rápido; quitarlos no aporta accesibilidad, porque ya son lentos y
pequeños. El alabeo y el bamboleo no cambian: son de 0.5–0.9 rad/s.

**Debug.** `?debug&birds=k` o `?debug&birds=k:u`: la bandada `k` del tier
empieza a cruzar a los 2 s, o se coloca en la fracción `u` de su cruce. Se
aplica cuando el render ya va fluido (30 frames seguidos de < 50 ms), después
de precompilar. Sin `debug` no hace nada.

**`dispose()`.** Geometría y material con `useDisposeOnChange` dentro del
Canvas (regla 9).

### D-096 · Rondas y medición

**Rondas** (hojas `pulido4-rondas`, `pulido4-capitulos`, `pulido4-vertical`
y `pulido4-tira`).

1. **R1**: envergadura 1.1 m y bruma 0.23. A 115 m medían ~5 px y se leían
   como polvo, no como pájaros.
2. **R2**: envergadura 2 m y bruma 0.16. Ya se leía una bandada, pero vista
   de perfil (cruzan de lado) las alas alzadas parecían velitas
   triangulares. Además cruzaban a ~2.5°/s, poco «despacio».
3. **R3**: el plano del pájaro mira a la cámara: «\/» al batir, «‿» al
   planear, con alabeo propio. Cruces de 30–32 s a 42–44 s.
4. **Final**: la bandada `finale` no se veía. A 11° y 135 m la silueta
   ciruela se perdía en el violeta del final (alfa ~0.47), y su arco salía
   del encuadre (la cámara del final mira ~6° a la izquierda, el borde
   derecho está a −34°). Ahora va de −36° a −16°, a 8° y 120 m: tenue,
   sobre las crestas de la derecha y lejos del mensaje.
5. **Vertical**: en low volaba solo la bandada de la derecha, que en un
   teléfono en vertical nunca entra en cuadro. Low pasa a la bandada que
   cruza por el centro.
6. **Zona del texto**: el cono de 22° + 12° (el de las nubes) vaciaba medio
   cielo del final. Baja a 16° + 8°, que sigue cubriendo el título y el
   mensaje.

**Coste por punto** (panel de `?debug`, producción, mismo encuadre que la
base): **+1 draw call** y +30 triángulos en high, +16 en medium y +8 en low
en todos los puntos (cap. 1, cap. 2, final). Más 1 geometría. Los
triángulos no dependen de que se vean: la malla siempre se envía, y fuera
de su cruce cada pájaro se colapsa a un punto.

**A/B del recorrido completo.** Un ciclo con 60 s de reposo entre corridas,
base y nuevo alternados, sin capturas (método de D-087). Se midió con
`gapSec` 8: el hueco solo cambia el horario, no lo que se dibuja.

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando, base (mediana / p5) | FPS caminando, nuevo |
|---|---|---|---|---|---|
| high | escritorio | 78 → 79 | 299.6k → 299.6k | 60 / 60, 56 / 55 y 60 / 60 | 60 / 55 y 60 / 60 |
| medium | escritorio | 70 → 71 | 128.0k → 128.0k | 60 / 60 | 60 / 60 |
| medium | móvil, CPU × 4 | 64 → 65 | 119.6k → 120.2k | 56 / 48 | 57 / 50 |
| low | escritorio | 57 → 58 | 95.4k → 95.5k | 60 / 60 | 60 / 60 |

- **high**: la primera pareja dio 60 / 55 frente a 60 / 60. Se repitió en
  orden inverso, y la base también dio 56 / 55 en una corrida y el nuevo,
  60 / 60. Es ruido, el estrangulamiento de esta máquina (D-077), no un
  coste fijo.
- **3 ciclos** («Volver a empezar», low): `geo / tex` 37 / 2 en los tres,
  estable; 36 / 2 en la base (+1, la geometría de los pájaros). El tercer
  ciclo bajó a 56 / 56: es el estrangulamiento de corridas largas, ya visto
  en H9.
- **Final**: high 47 / 99.2k, medium 44 / 61.5k, medium móvil 45 / 72.4k y
  low 32 / 54.8k. La variación de ±2.4k de una corrida a otra aparece en
  base y nuevo por igual: es el mar plano según dónde para la cámara.

---

## Pendiente de decisión

| # | Tema | Se decide en |
|---|---|---|
| P-1 | ~~Paleta y tipografía definitivas~~ → cerradas en D-016 | — |
| P-2 | ~~¿Precargar la itálica de Newsreader?~~ → cerrado en D-080: ya no se carga (fuentes 180.4 → 118.0 KB) | — |
| P-3 | ~~Sonido opcional de "oler"~~ → cerrado en D-071: polen siempre, sonido si existe el archivo | — |
| P-4 | ~~¿Bloom en `high` de escritorio?~~ → no: high está al 98 % del tope de triángulos y el resplandor ya sale de la bruma y del `lift` (H9) | — |
| P-5 | ~~¿Migrar a TypeScript 7?~~ → no: `eslint-config-next@16.3.6` sigue sin validarlo (H9) | — |
| P-6 | ~~Girasoles: ¿miran al sol o a la cámara?~~ → cerrado en D-040 | — |
| P-7 | Tirones aislados cerca del final del recorrido (867 ms al 93 % con medium móvil y CPU × 4; 109 ms con medium escritorio), en 1 de 3 corridas y sin repetirse (D-091) | Si vuelve a aparecer: perfil de rendimiento de Chrome en ese tramo |
