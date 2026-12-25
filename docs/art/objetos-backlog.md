# Lo que falta por ver y oír: objetos y reliquias

Qué enseña hoy cada carta en pantalla y qué hay que producir. El detalle de las 222 filas está en [objetos-inventario.csv](objetos-inventario.csv), que se genera con:

```powershell
pnpm exec tsx art/scripts/item-art.mjs inventory
```

**Toda arma, escudo y foco del mercado se ve en la mano con su propia pieza**, su gesto, su proyectil y su sonido. Lo que falta no impide jugar ninguna carta.

## 1. Estado

| Qué | Hoy | Falta |
|---|---|---|
| Ilustración de carta | Las 189 cartas, con las dos caras de las 33 reliquias | Nada |
| Malla en la mano | 82 piezas propias, una por carta (`item_gear.py`) | 3 cartas anteriores al hito siguen con la pieza de su clase: Hoja rúnica, Escudo de torre y Arco de largo tiro |
| Armadura y ropa | No se ve sobre la figura | 13 piezas rígidas y 16 prendas |
| Accesorio pequeño y reliquia | No se ve | Nada: a la escala de la mesa no se distingue |
| Objeto de uso | No se ve (28) | Un frasco genérico en la mano |
| Cara del Hueco | Aviso rojo, anillo y sonido | 33 pasadas de material y efecto sobre la malla del héroe |
| Clips | Cuatro posturas nuevas (§2) | 5 armas y 2 libros usan un gesto pariente |
| Sonido | Por familia de arma, por tipo de uso y tres momentos de la reliquia | Nada; son sintetizados, como todos los del juego |

Las columnas del CSV son malla, material, enganche, clip, proyectil, efecto, sonido y prioridad.

## 2. Gestos, proyectiles y sonidos

| Postura | Quién la usa | Golpe | Vuela |
|---|---|---|---|
| `aim` | Ballestas, ballestas de mano y armas de fuego | `loose` | Virote; bala con fogonazo y humo |
| `sling` | Hondas y red de pajarero | `sling_shot` | Piedra; la red misma |
| `spear` | Lanzas y alabardas | `thrust` | — |
| `dart` | Hachuelas, jabalina y arpón | `fling` | El arma misma, que vuelve a la mano |

Cada postura trae sus 16 clips: reposo, paso, carrera, golpes recibidos, llegada y el resto. Se escriben en `hero_clips.py`. El registro que une carta, pieza, postura, proyectil y sonido es `archetypes.ts` (`FAMILY_HELD` para la familia, `ITEM_HELD` para la excepción). Una carta de clase que sea un golpe o un disparo corriente toma la voz del arma que se lleva: `lookOf`.

Los sonidos están en `core/audio.ts`. Las reliquias tienen tres: `relic` al responder en manos de un héroe, `hollow` cuando la usa el Heraldo y `hush` cuando enmudece.

**Queda por hacer**, sin prisa: giro de mangual (2 cartas), siega a dos manos (2), enganche y tirón (1), leer en voz alta (2) y lanzar un frasco (4).

## 3. Cómo se hace cada pieza

Se sigue `.agents/skills/ashes-art-pipeline/SKILL.md`. Lo propio de los objetos:

- **Dónde:** una función por carta en `art/scripts/item_gear.py`, con la forma de su ilustración. `pnpm blender art/scripts/item_gear.py` rehace las 82 dentro de `class_gear.blend` y de `class-gear.glb`; con `--sheet` solo saca la lámina `test-results/item-gear.jpg`. Unos 550 vértices de media.
- **Escala:** metros reales, sobre la mano del héroe que la lleva. El origen está en el puño.
- **Enganche:** los huesos de mano que ya usa `class-gear.glb`. Un arma a dos manos lleva un segundo punto para la izquierda.
- **Material:** los cinco del taller (metal, cuero, paño, hueso y luz), con el color en los vértices. Sin texturas propias.
- **Reliquias:** una sola malla y dos materiales. La cara del Hueco apaga el metal y enciende las grietas.
- **Exportar:** GLB con el mismo paso de compresión que el resto. Dos niveles de detalle.
- **Colisión:** ninguna. La mesa se juega por casillas.
- **Aceptación:** revisada en el juego, en la mano, a la distancia normal de la cámara. Una lámina no da por hecho un modelo.

## 4. Ilustraciones

El encargo está en `art/items/prompts.json`: objeto aislado, composición legible en pequeño, sin texto, y materia y descripción de cada carta. El 23 de diciembre de 2026 se pidieron 30 láminas con permiso, salieron 27 y se integraron 191 ilustraciones de 209.

**No falta ninguna.** Los Polvos del Velo, el Farol de Rellegar, el Sello de los Farrow y el Cáliz de Ivenna, con las dos caras de las tres reliquias, se modelaron en Blender el 24 de diciembre de 2026, sin gastar cuota.

**17 armas no están pintadas: son modelos de Blender.** El filtro del servicio de imágenes bloqueó tres láminas de arcos, ballestas y armas de fuego (`items-04`, `items-18` y `items-19`), y `items-11` salió con manos sueltas y se descartó. No se vuelven a pedir a ese servicio, ni enteras ni troceadas para esquivar el filtro. El propietario aprobó la Arbalesta de Asedio como muestra y encargó las otras 16.

Cada una es una función de `item_model.py`, que la levanta, le pone la materia de su tema y la fotografía. `item_paint.py` añade el fondo pardo y la pincelada, iguala la luz con la de las láminas y escribe la carta. No gasta cuota, y repetirlo da la misma imagen:

```powershell
pnpm blender art/scripts/item_model.py hedge_bow
```

```powershell
python -B art/scripts/item_paint.py hedge_bow
```

Con `--draft` sale un borrador en `test-results/`. Conviene un render cada vez: la gráfica se queda sin memoria si la usa otro proceso. Son más sobrias que las pintadas, con menos adornos. Los modelos sirven para la imagen y no para el juego: pesan demasiado y no están a escala, así que en la mano se ve la pieza ligera de `item_gear.py`.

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
| `apps/web/public/assets/illustrations/` (17 armas, los Polvos del Velo y 3 reliquias) | Modeladas en Blender (`item_model.py`) | En uso |
| `class-gear.glb` (1,8 MB) | Del propio juego: 14 piezas de clase y 82 del mercado | En uso |
| `art/items/prompts.json` | Este hito | Hecho |
| `art/items/source/` | Láminas originales; fuera de Git | 27 láminas, 61 MB, solo en este equipo |

No se ha descargado ni copiado arte de otros juegos.
