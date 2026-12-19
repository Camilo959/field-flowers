# Presupuesto de rendimiento

Regla: si `?debug` reporta números fuera de esta tabla, el hito no está hecho.

| | Escritorio | Móvil (gama media ~2022) |
|---|---|---|
| FPS objetivo | 60 | ≥ 30 estables |
| Draw calls | < 120 | < 80 |
| Triángulos en pantalla | < 400k | < 150k |
| Multiplicador de flores por tier | high 1.0 | medium 0.5 / low 0.35 (D-077) |
| Sombras | 2048 px | `medium` 1024 px, solo guante y flor plantada; `low` apagadas |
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
| Tarjeta plana lejana, por flor (Pulido 2, D-089) | ≤ 4 |
| Terreno (1 malla, sin sombra) | ~15k |
| Flor héroe del ramo | ≤ 1500 |
| Mano (guante) | ≤ 3000 |
| Montañas (3 capas, 1 malla, sin sombra; Pulido 1, D-084) | 1152 |
| Sol, rayos y nubes (en el shader del cielo, D-083) | 0 |
| Pájaro (Pulido 4, D-095); todos en 1 `InstancedMesh`, < 100 en total | 2 |

Estos presupuestos son **por instancia**, no por campo. Un campo de 700 margaritas
a 120 triángulos son 84k triángulos de geometría, pero solo los que caen dentro
del frustum se dibujan — por eso el `InstancedMesh` va **por chunk** (~12 m de
camino) y no uno global: sin chunking no hay culling y se dibuja todo.

## Selección de tier

- `detectTier`: puntero fino y ≥ 4 núcleos → `high`; táctil con ≥ 6 núcleos
  → `medium`; el resto → `low`.
- En caliente solo baja el `pixelRatio` (`PerformanceMonitor` de drei, de 0.25
  en 0.25 hasta 1). El tier no cambia durante el recorrido: reconstruir campos
  y materiales costaría más tirones de los que ahorra (D-077).
- Todos los programas se precompilan al cargar, detrás de la pantalla de carga
  (`Precompile`, D-077).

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

## Medición final (H9, D-077)

Producción, Chrome headless con GPU real (Intel UHD por ANGLE D3D11), sin
capturas de CDP durante la medición. Escritorio a 1600 × 1000 y `dpr` 1. Móvil
a 390 × 844 táctil, con la CPU limitada × 4.

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando (mediana / p5) | `geo / tex` en 3 ciclos |
|---|---|---|---|---|---|
| high | escritorio | 69 | 392.7k | 60 / 59–60 (1 ciclo con reposo) | 31/3 → 32/4, estable |
| medium | escritorio | 61 | 136.7k | 60 / 60 (1 ciclo) | 31/3 → 32/4, estable |
| medium | móvil, CPU × 4 | 55 | 131.6k | 60 / 52 | — |
| low | escritorio | 48 | 101.1k | 60 / 60 (3 ciclos) | 31/1 → 32/2, estable |
| low | móvil, CPU × 4 | 42 | 97.5k | 60 / 57 | — |

- El pico sigue en el capítulo 1. En el final: high 43 / 90.5k, medium 52.3k y
  low 47.4k.
- **Primer ciclo**: con `Precompile` no queda ningún frame de más de 50 ms al
  llegar al final; antes eran 100–117 ms + 67 ms.
- **Esta máquina se estrangula** tras ~3 min de carga sostenida (2–4 FPS
  durante ~25 s, también con el build de `hito-8`). Por eso el FPS de high y
  medium se da en corridas de un ciclo con reposo (D-077).
- En `medium` las flores de campo no proyectan sombra. La proyectan el guante
  y la flor plantada.

## Pulido 1 (D-083, D-084, D-087)

Mismo método que H9, con A/B alternada contra `hito-10` y 60 s de reposo
entre corridas.

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando (mediana / p5), antes → después |
|---|---|---|---|---|
| high | escritorio | 70 | 393.9k | 60 / 54 → 60 / 56–60 |
| medium | escritorio | 62 | 137.9k | 60 / 58 → 60 / 60 |
| medium | móvil, CPU × 4 | 56 | 132.8k | 60 / 46 → 58 / 48 |
| low | escritorio | 49 | 102.3k | 60 / 60 → 60 / 60 |

- Las montañas cuestan +1 draw call y +1152 triángulos; el sol, los rayos y
  las nubes, 0 (van en el shader del cielo). En low, las nubes usan 2 octavas.
- **El cielo se dibuja después de lo opaco**, a profundidad 1
  (`gl_Position.xyww`) y con prueba de profundidad. Así su shader no corre
  bajo el terreno. Sin esto, high bajaba a 48–54 / 34–47.
- Final (máximo de la etapa): high 91.6k y low 48.6k triángulos.

## Pulido 2 (D-088, D-089, D-090, D-091)

Flores planas a distancia: más allá de una banda por tipo (girasol 24–30 m,
margarita 12–16 m y tulipán 13–17 m), los chunks 3D dejan de dibujarse y
una tarjeta de ≤ 4 triángulos ocupa su lugar. Además hay un mar de tarjetas
lejanas de 1.6 a 40 m del camino.

| Tier | Multiplicador de flores | Mar plano (/m²) |
|---|---|---|
| high | 1.0 | 2.4 |
| medium | 0.5 | 1.2 |
| low | 0.35 | 0.84 |

A/B alternada contra `pulido-1`, con 60 s de reposo entre corridas:

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando (mediana / p5), antes → después |
|---|---|---|---|---|
| high | escritorio | 70 → 78 | 393.9k → 299.6k | 60 / 51 → 60 / 54 |
| medium | escritorio | 62 → 70 | 137.9k → 128.8k | 60 / 60 → 60 / 58–60 |
| medium | móvil, CPU × 4 | 56 → 64 | 132.8k → 120.2k | 54–60 / 46–52 → 50–60 / 42–52 (3 parejas, ruido) |
| low | escritorio | 49 → 57 | 102.3k → 95.4k | 60 / 60 → 60 / 60 |

- `gl.info.render.triangles` cuenta lo enviado: el ahorro sale de **ocultar
  chunks enteros**, no de encoger flores en el shader.
- Los draw calls suben 8 por los chunks 3D partidos por lado y las mallas
  planas (una por capítulo y lado, más el semidisco final). Siguen lejos de
  120 / 80.
- Final (máximo de la etapa): high 96.3k, medium 59.1k, medium móvil 72.4k y
  low 52.5k triángulos. Sube porque el mar se ve delante del ramo.
- Las montañas más verdes (D-090) cuestan lo mismo: es la misma malla.
- Las frases (D-088) son HTML. La primera cuesta una vez ~40 ms reales;
  las siguientes, nada medible.

## Pulido 4 (D-095, D-096)

Pájaros lejanos: **1 draw call**, 2 triángulos por pájaro, sin sombras. Todo el
vuelo va en el vertex shader con el reloj del viento: 0 JS por pájaro.

| Tier | Bandadas | Pájaros | Triángulos |
|---|---|---|---|
| high | 3 | 15 | 30 |
| medium | 2 | 8 | 16 |
| low | 1 | 4 | 8 |

A/B alternada contra `pulido-3`, con 60 s de reposo entre corridas:

| Tier | Vista | Draw calls máx. | Triángulos máx. | FPS caminando (mediana / p5), antes → después |
|---|---|---|---|---|
| high | escritorio | 78 → 79 | 299.6k → 299.6k | 60 / 55–60 → 60 / 55–60 (2–3 corridas, ruido) |
| medium | escritorio | 70 → 71 | 128.0k → 128.0k | 60 / 60 → 60 / 60 |
| medium | móvil, CPU × 4 | 64 → 65 | 119.6k → 120.2k | 56 / 48 → 57 / 50 |
| low | escritorio | 57 → 58 | 95.4k → 95.5k | 60 / 60 → 60 / 60 |

- Por punto, el mismo encuadre: exactamente +1 draw call y +30 / +16 / +8
  triángulos.
- 3 ciclos sin fugas: `geo / tex` 37 / 2 estable (+1 geometría frente a la base).
