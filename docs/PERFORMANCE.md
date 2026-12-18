# Presupuesto de rendimiento

Regla: si `?debug` reporta números fuera de esta tabla, el hito no está hecho.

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

## Presupuesto de triángulos por elemento

| Elemento | Triángulos |
|---|---|
| Girasol instanciado | ≤ 250 |
| Margarita instanciada | ≤ 120 |
| Tulipán instanciado | ≤ 120 |
| Mata de relleno instanciada (H5, D-052) | ≤ 10 |
| Terreno (1 malla, sin sombra) | ~15k |
| Flor héroe del ramo | ≤ 1500 |
| Mano (guante) | ≤ 3000 |

Estos presupuestos son **por instancia**, no por campo. Un campo de 700 margaritas
a 120 triángulos son 84k triángulos de geometría, pero solo los que caen dentro
del frustum se dibujan — por eso el `InstancedMesh` va **por chunk** (~12 m de
camino) y no uno global: sin chunking no hay culling y se dibuja todo.

## Selección de tier

- `PerformanceMonitor` de Drei (degrada y recupera).
- `pointer: coarse` fuerza el punto de partida a `medium` o `low`.
- El tier puede **bajar en caliente** durante el recorrido, no solo al inicio.

## Qué se mide con `?debug`

FPS, draw calls (`gl.info.render.calls`), triángulos, tier actual, `progress` y
etapa. Desactivado por defecto. Sin el flag, cero impacto.

## Ideas de ahorro ya previstas

- Sin texturas: colores por vértice + `flatShading`.
- Un solo material por tipo de flor, compartido entre chunks.
- Viento en el vertex shader (`onBeforeCompile`), no en CPU: cero coste de JS por
  flor.
- Un único uniform de tiempo compartido por todos los materiales de viento.
- Frustum de sombra pequeño que sigue a la cámara, no el mundo entero.
- Polen como `Points` / instancing, no como meshes.

## Polen por tier (H8, D-072)

Todo el polen es **una** draw call: quads instanciados, con el movimiento en el
vertex shader y `frustumCulled = false`.

| Tier | Ambiente | Halo de la flor héroe | Ramo | Total |
|---|---|---|---|---|
| high | 260 | 36 | 104 | 400 |
| medium | 84 | 18 | 48 | 150 |
| low | 84 | 18 | 48 | 150 |

`prefers-reduced-motion` no cambia la cantidad. Reduce la densidad del
ambiente (× 0.5), la velocidad (× 0.4) y el soplo del ramo (× 0.5).

## Final (H7, D-075)

Ramo de 21 flores héroe, corona, polen, mensaje (troika, contorno y relleno) y
bruma. Las flores del ramo no proyectan sombra.

| Tier | Draw calls | Triángulos |
|---|---|---|
| high | 43 | 90.5k |
| low | 29 | 47.4k |

El pico de high sigue en el capítulo 1 (392.7k).
