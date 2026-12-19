# field-flowers

> Una pequeña historia interactiva para **Yuli**. No es una landing page: es un
> camino que alguien atraviesa y recuerda.

Una mano con guante pregunta *«¿Me das la mano?»*. Al tocarla, te lleva en
primera persona por un camino entre tres campos de flores (girasoles,
margaritas blancas y tulipanes amarillos) durante un atardecer. En cada campo
una flor se desprende y la mano la atrapa. Al final te ofrece un ramo con las
flores de los tres campos, y en el cielo aparece un mensaje. El ramo se puede
tocar, oler (mantener presionado) y girar (arrastrar).

Es un regalo privado: una sola persona, sin cuentas ni backend, y nada se
indexa (`noindex` en metadatos, `robots.txt` y cabecera `X-Robots-Tag`). Los
bots de vista previa (WhatsApp, Telegram, X, Facebook…) sí pueden leer la
imagen y el título al compartir el enlace (D-086).

**Estado:** terminado (H0–H10) + Pulido 1 (cielo, sol, nubes, montañas y
vista previa; D-082…D-087) + Pulido 2 (frases al tocar el ramo, flores planas
a distancia, montañas más verdes; D-088…D-091). Producción: _URL de Vercel_.

## Correrlo en local

Requisitos: Node ≥ 20.9 y npm.

```bash
npm ci             # instala las versiones exactas del lockfile
npm run dev        # http://localhost:3000
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo (Next 16 + Turbopack) |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Build de producción |
| `npm run start` | Sirve el build (después de `build`) |

Antes de cada commit: `npm run lint && npm run typecheck && npm run build`.

> No corras `npm run build` en la misma carpeta mientras `npm run dev` está
> abierto: el build le borra las rutas al dev (D-034).

Utilidades:

- `/?debug` muestra FPS, draw calls, triángulos, tier, etapa y progreso.
  `?debug&tier=low|medium|high` fuerza un tier; `?debug&at=0.5` o `?debug&at=fin`
  saltan a un punto del recorrido.
- `/lab` es el banco de pruebas de flores y del guante. Solo en desarrollo; en
  producción da 404.

## Cambiar el texto y los colores

Todo el contenido vive en un solo archivo:
[`src/content/journey.config.ts`](src/content/journey.config.ts). En desarrollo
se valida al cargar y, si algo está mal, el error dice qué campo es.

| Quiero cambiar | Campo |
|---|---|
| El mensaje final del cielo | `copy.finalMessage` |
| La pregunta de la intro | `copy.introTitle` |
| Los botones y pistas | `copy.restartLabel`, `copy.pauseHint*`, `copy.bouquetHint*`… |
| Los colores de las flores, el guante y el texto | `artFlowers` |
| El cielo, la niebla, la luz de cada capítulo y del final | `artAtmospheres` (`chapter1`…`finale`) |
| Cuántas flores hay en cada campo y en el ramo | `chapters[].count`, `chapters[].bouquetCount` |
| Duraciones | `timing` (`walkSec`, `handoffSec`…) |
| La música | `public/audio/ambient.ogg` (y `ambient.m4a` opcional para Safari) |

El mensaje del cielo ajusta su tamaño y sus líneas solo. Si lo alargas mucho,
mira el final en un móvil vertical (`?debug&at=fin`), porque el ramo puede tapar
la última línea.

La paleta es de 7 colores a propósito (ver
[`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md)). Mejor cambia los existentes
que añadir colores nuevos.

Sonido opcional al oler el ramo: deja `public/audio/smell.ogg` (y `smell.m4a`).
Si no existen, la experiencia sigue en silencio en ese momento.

## Desplegar

El repo público de GitHub está conectado a Vercel: **cada push a `main` despliega
producción solo**. Para cambiar el mensaje:

```bash
# 1. edita copy.finalMessage en src/content/journey.config.ts
npm run lint && npm run typecheck && npm run build
git commit -am "chore: nuevo mensaje"
git push
```

En un par de minutos la URL de producción tiene el cambio (el estado se ve en
el panel de Vercel). Un push a otra rama crea una URL de vista previa sin tocar
producción. No hay variables de entorno ni secretos.

## Cómo está hecho

| | |
|---|---|
| Framework | `next@16.3.6` (App Router, Turbopack) |
| UI | `react@19.3.0` (techo `<19.4`, peer de R3F) |
| 3D | `three@0.186.1`, `@react-three/fiber@9.8.1`, `@react-three/drei@10.7.9` |
| Animación | `gsap@3.15.0` + `@gsap/react@2.1.2` |
| Estilos 2D | `tailwindcss@4.3.3` |
| Lenguaje | `typescript@5.9.3`, `strict` |

Versiones exactas, sin `^`. El porqué de cada una está en [`CLAUDE.md`](CLAUDE.md).

```
src/
├─ app/          layout, metadatos, iconos procedurales, /lab (solo dev)
├─ content/      journey.config.ts   ← único archivo de contenido
├─ types/        contratos
├─ engine/       lógica pura (camino, dispersión, recetas de flores, guante, ramo, cielo)
├─ hooks/        máquina de estados, audio
└─ components/
   ├─ experience/   mundo 3D (R3F)
   └─ ui/           interfaz 2D (Tailwind)
```

- Todo es procedural: flores, guante y ramo son geometría generada con colores
  por vértice, sin `.glb` ni texturas.
- Las flores de campo van en `InstancedMesh` por tramos de ~12 m (culling), y el
  viento está en el vertex shader.
- Hay tres niveles de calidad (high / medium / low) según el dispositivo. Las
  cifras están en [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md).
- Si el navegador no tiene WebGL, se muestra el mensaje final sobre el cielo, en 2D.

## Documentación

| Archivo | Contenido |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Reglas del proyecto |
| [`BRIEF.md`](BRIEF.md) | El brief original |
| [`docs/STORYBOARD.md`](docs/STORYBOARD.md) | Los momentos y sus tiempos |
| [`docs/MILESTONES.md`](docs/MILESTONES.md) | H0–H10, con lo hecho en cada uno |
| [`docs/ART_DIRECTION.md`](docs/ART_DIRECTION.md) | Reglas de arte, paleta y recetas |
| [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) | Presupuestos, tiers y mediciones |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | Por qué se decidió cada cosa |
