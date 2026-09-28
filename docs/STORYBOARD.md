# Storyboard

Duración total ≈ **73 s**. `t` en segundos desde el primer clic.
Los tiempos salen de `timing` en `src/content/journey.config.ts`
(`walkSec: 54`, `handoffSec: 10`, `transitionSec: 3`).

| Etapa | Duración | `t` |
|---|---|---|
| `intro` | hasta el clic | 0 |
| `hand` | ~9 s | 0–9 |
| `walking` | 54 s (3 × 18) | 9–63 |
| `handoff` | 10 s | 63–73 |
| `bouquet` | indefinido | 73+ |

---

## 1 · INTRO — `t = 0`

Prado al atardecer, tranquilo, ligeramente desenfocado. El texto **"¿Me das la
mano?"** aparece con suavidad. El guante flota frente a la cámara. **Sin música
todavía** (aquí se desbloquea el audio por política de autoplay: el primer gesto
del usuario es el que arranca el `AudioContext`).

## 2 · HOVER

Sobre la mano: se inclina hacia el cursor y los dedos se mueven. Es un
`<button>` accesible con `aria-label`, no un mesh con eventos pegados. En táctil
el equivalente es el primer contacto.

## 3 · CLIC — `t = 0–9`

La música entra con fade. La mano se acerca a la cámara y "toma tu mano":
apretón suave, pequeño rebote, vibración corta en móvil si existe. El texto se
desvanece y el mundo se aclara. Transición `intro → hand → walking`.

## 4 · CAMPO 1: GIRASOLES — `t = 9–27`

La mano guía desde abajo a la derecha del encuadre. La cámara avanza sola por la
curva a velocidad constante por longitud de arco. Al final, **un girasol se
desprende y flota hacia la mano** (primer `./hero` de `bouquetCount: 5`).

## 5 · TRANSICIÓN LIMPIA — `t ≈ 27`

Cielo, niebla y luz se interpolan hacia la atmósfera del capítulo siguiente, en
`transitionSec: 3`. Ráfaga de viento sincronizada. Sin corte, sin fundido a negro.

## 6 · CAMPOS 2 y 3 — `t = 27–45` y `45–63`

**Margaritas** y **tulipanes**, mismo patrón: avance automático, mano acompañando
desde abajo a la derecha, y al cierre una flor héroe que se desprende y viaja a
la mano. Cada capítulo sube un girasol más al ramo (`bouquetCount: 9` y `7`).

## 7 · ENTREGA — `t = 63–73`

La cámara desacelera hasta detenerse en un claro. La mano suelta la tuya, se
gira y ofrece el ramo. El cielo entra en "resplandor tardío" (atmosfera de
`finale`). `walking → handoff`.

## 8 · RAMO — `t = 73+`

Cielo en resplandor tardío, cámara quieta. Interacción libre:

| Gesto | Resultado |
|---|---|
| hover / toque | la flor mece |
| mantener presionado | **oler**: la flor se inclina a la cámara, suelta polen, sonido suave opcional |
| arrastrar | gira el ramo, con límites |

El mensaje aparece y **queda visible** durante toda la interacción, integrado en
el mundo (sin tarjeta ni modal). Tras unos segundos surge el botón
**"Volver a empezar"**, con transición limpia a `intro` sin recargar la página y
sin fugas (dispose de geometrías, materiales, texturas y timelines).

---

## Notas de implementación

- La **pausa** no es una etapa: es un booleano aparte. Espacio alterna en
  escritorio; mantener presionado en táctil. Amortiguación de ~0.7 s
  interpolando `timeScale` hacia 0. El ambiente (viento, polen, vaivén de la
  mano) sigue vivo en pausa.
- Los **campos no son estados**: se derivan de `progress` y de `chapter.range`.
- El mensaje final es un borrador y se edita solo en
  `src/content/journey.config.ts` (`copy.finalMessage`).
