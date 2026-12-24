# Lo que falta por ver y oír: objetos y reliquias

Qué enseña hoy cada carta en pantalla y qué hay que producir. El detalle de las 216 filas está en [objetos-inventario.csv](objetos-inventario.csv), que se genera con:

```powershell
pnpm exec tsx art/scripts/item-art.mjs inventory
```

**Ninguna carta nueva tiene malla propia.** Todas se juegan: las que se empuñan toman prestada la pieza más parecida de `class-gear.glb` (`archetypes.ts`).

## 1. Estado

| Qué | Hoy | Falta |
|---|---|---|
| Ilustración de carta | 185 cartas de 186, con las dos caras de las 30 reliquias; en la otra, un icono por tipo | `veil_powder` (§4) |
| Malla en la mano | Prestada en 85 filas | Una por familia primero, por carta después |
| Armadura y ropa | No se ve sobre la figura | 13 piezas rígidas y 16 prendas |
| Accesorio pequeño | No se ve (44) | Nada: a la escala de la mesa no se distingue |
| Objeto de uso | No se ve (28) | Un frasco genérico en la mano |
| Cara del Hueco | No se ve | 30 pasadas de material y efecto sobre la malla del héroe |
| Clips | 63 armas reutilizan un gesto y 24 usos el de beber | 29 cartas piden gesto nuevo |
| Sonido | Por estilo de ataque o de uso | Reliquias: activar y enmudecer |

Las columnas del CSV son malla, material, enganche, clip, proyectil, efecto, sonido y prioridad. Usan estas marcas: *reutilizado*, *prestada*, *nueva*, *no necesita* y *pendiente*.

## 2. Orden de trabajo

| Prioridad | Filas | Qué entra | Depende de |
|---|---:|---|---|
| **P1** | 25 | Lo que hoy se ve mal: se empuña con un gesto que no es el suyo | Clips nuevos sobre el esqueleto común |
| **P2** | 123 | Armas y escudos con pieza prestada, y las dos caras de las reliquias | P1 en las familias que comparten gesto |
| **P3** | 16 | Prendas | Que la figura definitiva de cada héroe esté aprobada |
| **P4** | 52 | Usos y accesorios | Nada |

Gestos que faltan (29 cartas: las 25 de P1 y 4 que se lanzan al usarlas), con las cartas que los esperan: lanzar a una mano (6), exóticas (4), y 2 de cada uno de estos: apuntar con ballesta, ballesta de mano, arma de fuego, mangual, honda, estocada larga, alabarda, guadaña y leer en voz alta. La pértiga con gancho espera 1.

## 3. Cómo se hace cada pieza

Se sigue `.agents/skills/ashes-art-pipeline/SKILL.md`. Lo propio de los objetos:

- **Escala:** metros reales, sobre la mano del héroe que la lleva. El origen está en el puño.
- **Enganche:** los huesos de mano que ya usa `class-gear.glb`. Un arma a dos manos lleva un segundo punto para la izquierda.
- **Material PBR:** albedo, rugosidad, metal, normal y oclusión. Un juego de texturas por materia (11), no por carta.
- **Reliquias:** una sola malla y dos materiales. La cara del Hueco apaga el metal y enciende las grietas.
- **Exportar:** GLB con el mismo paso de compresión que el resto. Dos niveles de detalle.
- **Colisión:** ninguna. La mesa se juega por casillas.
- **Aceptación:** revisada en el juego, en la mano, a la distancia normal de la cámara. Una lámina no da por hecho un modelo.

## 4. Ilustraciones

El encargo está en `art/items/prompts.json`: objeto aislado, composición legible en pequeño, sin texto, y materia y descripción de cada carta. El 23 de diciembre de 2026 se pidieron 30 láminas con permiso, salieron 27 y se integraron 191 ilustraciones de 209.

**Falta una:** `veil_powder`, los Polvos del Velo. La primera vez salió como un pergamino y la segunda iba en una lámina que se bloqueó. No es un arma y puede pedirse sola, con permiso.

**17 armas no están pintadas: son modelos de Blender.** El filtro del servicio de imágenes bloqueó tres láminas de arcos, ballestas y armas de fuego (`items-04`, `items-18` y `items-19`), y `items-11` salió con manos sueltas y se descartó. No se vuelven a pedir a ese servicio, ni enteras ni troceadas para esquivar el filtro. El propietario aprobó la Arbalesta de Asedio como muestra y encargó las otras 16.

Cada una es una función de `item_model.py`, que la levanta, le pone la materia de su tema y la fotografía. `item_paint.py` añade el fondo pardo y la pincelada, iguala la luz con la de las láminas y escribe la carta. No gasta cuota, y repetirlo da la misma imagen:

```powershell
pnpm blender art/scripts/item_model.py hedge_bow
```

```powershell
python -B art/scripts/item_paint.py hedge_bow
```

Con `--draft` sale un borrador en `test-results/`. Conviene un render cada vez: la gráfica se queda sin memoria si la usa otro proceso. Son más sobrias que las pintadas, con menos adornos. Los modelos sirven para la imagen y no para el juego: pesan demasiado y no están a escala, así que en la mano se sigue viendo la pieza prestada.

Lo descartado está en `REJECTED`, por lámina, en `item-art.mjs`, y no se recorta. `plan` conserva las láminas de las que sale alguna carta y numera las nuevas a continuación.

**Pintar gasta cuota de la cuenta de Codex** y necesita permiso para esas láminas. Con él:

```powershell
$env:ART_SET='items'; node art/scripts/campaign-art.mjs
```

```powershell
pnpm exec tsx art/scripts/item-art.mjs slice
```

```powershell
pnpm items audit --write
```

El segundo paso busca el hueco real entre los objetos, porque el pintor solo respeta la cuadrícula a medias, y recorta cada uno en `<id>.webp` y `<id>.hollow.webp`. Hay que mirar todos los recortes antes del tercero. El tercero marca `ART_READY` solo las cartas cuyo archivo existe. Una reliquia necesita sus dos caras.

## 5. Recursos

| Recurso | Origen | Estado |
|---|---|---|
| `apps/web/public/assets/illustrations/` (7 cartas) | Del propio juego, anteriores a este hito | En uso |
| `apps/web/public/assets/illustrations/` (161 cartas, 191 archivos, 2,5 MB) | Generadas con Codex para este hito | En uso |
| `apps/web/public/assets/illustrations/` (17 armas) | Modeladas en Blender (`item_model.py`) | En uso |
| `class-gear.glb` | Del propio juego | En uso, prestada |
| `art/items/prompts.json` | Este hito | Encargado; falta 1 carta |
| `art/items/source/` | Láminas originales; fuera de Git | 27 láminas, 61 MB, solo en este equipo |

No se ha descargado ni copiado arte de otros juegos.
