# Dirección de arte

> Estado: **provisional**. La paleta y la tipografía definitivas salen de las
> imágenes de `docs/references-img/` (6 referencias). Hasta que el autor las
> valide, todo lo marcado `TODO(refs)` o `PROVISIONAL(art)` es descartable.
> Este archivo no se edita sin que lo pida el autor.

## 1. Norte

> *"Menos una página web con flores, más una pequeña experiencia que alguien
> atraviesa y recuerda."*

Diorama 3D **low-poly**, estilizado, `flatShading`, formas geométricas limpias.
Siluetas gruesas y redondeadas. Un atardecer cálido que va del dorado al violeta.

## 2. Reglas no negociables

- `flatShading` siempre. Sin brillos plásticos ni metálicos.
- **Sombras con color** (`shadowTint`), nunca negras. Luz cálida de atardecer +
  relleno frío.
- Cielo con **gradiente procedural** (nunca imagen), niebla para esconder el fin
  del mundo, viñeta suave.
- **Cero** estética genérica: nada de tarjetas, glassmorphism, degradados morados
  genéricos, botones enormes, Inter/Roboto/Arial, layouts de dashboard.
- El mensaje va **integrado en la escena**: tipografía con carácter, aparición
  suave, sombra o viñeta para legibilidad. **Sin caja ni modal.**
- Todo color sale de tokens (`journey.config.ts` o recetas). **Sin hex sueltos en
  componentes.**
- Paleta total: **5–7 colores** base.

## 3. Paleta provisional

`TODO(refs)` — provisional, taken de `journey.config.ts`.

| Token | Hex | Uso |
|---|---|---|
| `skyTop` | `#5A4A86` | cenit del cielo (cap. 1-2), `#4E3F7A` en tulipanes, `#2F2B5C` en el final |
| `skyHorizon` | `#F7B267` | horizonte: `#F9B98A` margaritas, `#F29A5E` tulipanes, `#E98F5D` final |
| `sun` | `#FFD98A` | disco solar; `#FFC978` en el final |
| `fog` | `#F4C7A1` | niebla: `#F6CDB0`, `#EFB58C`, `#C99A95` en el final |
| `ground` | `#8FA35E` | suelo: `#9BB068`, `#86995A`, `#6F8555` en el final |
| `path` | `#E2B98C` | camino de tierra: `#C9A27E` en el final |
| `shadowTint` | `#4A3552` | color de sombra: `#2E2447` en el final |

Derivados de flor, `PROVISIONAL(art)`:

| Flor | Pétalo | Centro |
|---|---|---|
| Girasol | `#F5B81C` | `#5A3A1A` |
| Margarita | `#FFD84A` | `#E8891C` |
| Tulipán | `#FFC21F` | — |
| Hoja (todas) | `#6E9A4B` | — |

Con eso son 7 colores base + 2 derivados de flor. Dentro del límite de 5–7.
Al incorporar las referencias: **collapsar a 5–7 reales**, no acumular.

## 4. Recetas de flores

Los detalles se afinan en `/lab` (H3) con aprobación visual del autor.

- **Girasol**: disco central oscuro con relieve, 2 anillos de 16–21 pétalos planos
  y ligeramente curvados, cabeza inclinada hacia el sol, tallo grueso, 2 hojas.
  Presupuesto: ≤250 triángulos.
- **Margarita amarilla**: 12–16 pétalos finos radiales, centro naranja en cúpula,
  tallo corto. Presupuesto: ≤120 triángulos.
- **Tulipán amarillo**: copa de 6 pétalos (3 exteriores + 3 interiores)
  semiabiertos, 2 hojas largas. Presupuesto: ≤120 triángulos.

Todas procedurales (geometría de Three.js con recetas paramétricas). `.glb` solo
si más adelante hace falta.

## 5. Mano (guante)

Blanco, redondeada, guante estilo Disney: palma redondeada, dedos gruesos con
puntas redondas, puño con borde doblado. 3 dedos + pulgar (`fingerCount`). 3D pero
sin `.glb` de la mano: se anima por jerarquía de grupos rotados (curl por dedo),
sin esqueleto. Presupuesto: ≤3000 triángulos.

## 6. Ramo

Flores "héroe" (20–40 en total, uno por campo = 21 con los valores actuales de
`bouquetCount`), **no** las instanciadas del campo. Una flor por campo se
desprende y viaja a la mano durante el recorrido. Presupuesto: ≤1500 triángulos
por flor héroe.

## 7. Tipografía

`TODO(refs)` — provisional: **Fraunces** (Google Fonts, vía `next/font/google`),
una sola familia, cargada como variable con los ejes `SOFT` y `WONK` para darle
carácter sin perder legibilidad. Cubre `¿ ¡ á é í ó ú ñ ü`. Máximo 2 familias.

Criterio de elección cuando lleguen las referencias: no Inter/Roboto/Arial, no
serif genérica de UI, contraste ≥ 4.5:1 sobre el cielo, y que tenga algo que
decir en un regalo personal.

## 8. Atmósfera por capítulo

Cada capítulo tiene su `Atmosphere` completa (`skyTop`, `skyHorizon`, `sun`,
`fog`, `fogDensity`, `ground`, `path`, `shadowTint`, `sunIntensity`,
`ambientIntensity`). Entre capítulos se interpolan todos los valores, con ráfaga
de viento en la transición. `fogDensity` sube en el final (0.018 → 0.03) para
cerrar el claro.

## 9. Checklist antes de dar por bueno un hito visual

- [ ] ¿Se lee el texto sin caja ni tarjeta?
- [ ] ¿Algún hex suelto en un componente?
- [ ] ¿Sombras negras en vez de `shadowTint`?
- [ ] ¿Se siente low-poly o "asset de stock"?
- [ ] ¿La paleta se sostiene en 5–7 colores?
- [ ] ¿Los FPS están dentro de `docs/PERFORMANCE.md`?
