# El asedio a la Torre Quebrada

Diseño y arquitectura del hito. Lo que manda es el tablero, los mandos y las reglas; el arte se construye encima.
De la lámina de referencia solo se toma la mecánica (REGLAMENTO §0, MISIONES §0). El trazado, los nombres, los textos, las
cifras, los personajes y las recompensas son de ASHES.

## 1. Qué se conserva de la referencia y qué cambia

| Mecánica de la referencia | En la Torre Quebrada |
|---|---|
| Aguantar hasta agotar los contadores de resistencia | Se aguanta hasta que suena la última **campanada** (reloj de la misión con `survive`) |
| El rival puntúa sacando figuras por la salida | **Brecha**: común 1, capitán 2, mando de tierra 3; al llegar al límite gana el Hueco |
| Tres rutas, cada una con una puerta | Puente y portón (oeste), gruta tras la cascada (norte) y poterna del carbón (sur) |
| Palancas de color oculto; solo una puerta cerrada a la vez | **Sala de Cadenas**, sobre el portón, a otra altura: hay que subir a por ellas |
| Puerta que se cierra sobre una figura grande | El rastrillo la destruye (`crush`) |
| Túnel que une los dos lados de la cascada | Enlace `tunnel` de 2 de movimiento, cerrado por su reja |
| Mando alado que traslada a un aliado a casillas marcadas | **Vuelo de presa**: tres posaderos, uno de ellos en la corona de la torre |
| Refuerzos por la entrada, nido propio y fuerza de apoyo a mitad de reloj | Oleadas (`spawners`) con calendario, puntos y límites configurables |
| — | Propio: cuatro alturas, caídas, saltos, brecha que se abre en la muralla, derrumbe de la torre y rescate opcional |

## 2. Modelo espacial

Una casilla `(x, y)` tiene tantas superficies `z` como haga falta. No hay un sistema paralelo: `GameMap` sigue siendo la
única fuente y los mapas antiguos (z 0 y 1) no cambian.

- `z 0` suelo (`rows` + `elevation`); `z 1` tablero (`deck`) o roca sobre una cueva (`roof`); `z 2…` plantas de `upper`.
- `UpperLayer { name, level, rows }`: `+` suelo al nivel de la planta, un carácter de nivel para otra altura, `#` muro.
- Niveles: `a–i` −1…−9, `0–9`, `A–Z` 10…35. Cada nivel son 0,5 unidades.
- `links`: conexiones que no son un paso normal: `ladder`, `stairs`, `jump`, `drop`, `tunnel`. Tienen coste, pueden depender
  de una reja (`gate`), ser de un sentido o exigir una prueba de Instinto (`test`): fallarla es caer.
- `objects`: objetos colocados en cualquier superficie (palancas, rejas, cofres) con su `z`.
- `rules`: ajustes de altura de ese mapa sobre `ELEVATION_RULES`. Los valores por defecto son neutros.
- Estado de partida: `terrain` (casillas cambiadas) y `gone` (superficies hundidas). Viajan en el `GameState`, así que el
  servidor, los clientes, la línea de visión y la navegación ven lo mismo.

Reglas configurables: `step`, `stairs`, `meleeLevels`, `highGroundLevels`, `highGroundRange`, `climbCost`, `coverShields`
(cobertura parcial), `falls` (empujar al vacío), `fallLevels` (niveles por punto de daño), `verticalRange` (la altura cuenta
como distancia) y `flyers` (`ground` o `all`).

## 3. Tablero (44 × 34)

Niveles entre paréntesis. El norte es `y = 0`; el enemigo entra por el oeste y busca la salida del este.

| Zona | Dónde | Papel |
|---|---|---|
| Valle del Cerco (1–3) | x 1–7 | Entrada enemiga, máquinas rotas, árboles caídos; un posadero |
| Garganta del Salto (−2…−1) | x 8–15 | Río, cornisa que pasa **bajo el puente**, poza y cascada de 8 unidades |
| Puente viejo (3) | y 16–17 | Ruta directa al portón |
| Muralla (adarve a 9) | x 17–18 | Tiro alto, un tramo derruido que se salta |
| Barbacana (3 / 9 / 14) | x 17–21, y 14–19 | Portón abajo, Sala de Cadenas encima, plataforma de tiro arriba |
| Patio (3) | x 19–33, y 7–20 | Cruce de rutas; pozo que sube de la gruta |
| Torre Quebrada (3 / 9 / 14 / 19) | x 27–35, y 3–11 | Referencia del escenario; tres plantas medio hundidas y un posadero en la corona |
| Armería (3 / 9) | x 22–33, y 21–27 | Salida de los héroes, mesas de curas, altillo |
| Cornisa del carbón (1) | y 28–31 | Ruta sur por el tronco caído hasta la poterna; un posadero |
| Grutas (−3) | bajo el risco y el patio | Ruta tras la cascada, nido, agua y cámara escondida |
| Paso de los Huidos (3) | x 34–42 | La salida que se defiende |

## 4. Mandos y fuerzas

- **Hadrac, el Ariete** (mando de tierra). Guardián que echó abajo su propia puerta. Lento, casi imparable: avanza hacia la
  salida aunque le peguen. Si sale, vale 3 brechas.
- **Ysmar, Ala de Ceniza** (mando alado). *Vuelo de presa*: gasta su acción en llevarse a un aliado contiguo no grande a un
  posadero; los dos quedan aturdidos.
- Fuerza de invasión: Guardias Huecos y Arqueros de Tumba. Fuerza de apoyo: Brutos de la Cripta. Nido: Tejedoras de Ceniza.

## 5. Creador de mundos

El escenario es `content/broken-tower.json`, un `MapDef` serializado: el mismo archivo que el editor abre, guarda, duplica y
exporta. Nada del encuentro vive fuera de él, y se puede levantar otro asedio desde un mapa vacío sin tocar código
(`e2e/editor-siege.spec.ts` lo hace solo con las herramientas).

| Pestaña | Qué se hace |
|---|---|
| Plantas | Añadir, pintar, renombrar y quitar plantas; niveles −9…35; ajustes de altura del mapa |
| Conexiones | Escaleras, escalas, saltos, caídas y túneles entre dos superficies, dibujados sobre el plano |
| Objetos | Palancas, rejas, cofres y decorado de asedio en la planta elegida |
| Asedio | Rejas y palancas enlazadas, brecha, fugas, posaderos, rescates y duración |
| Sucesos | Cambiar terreno, hundir superficies y sacar refuerzos según la campanada |

La biblioteca local (`aoth.editor.library.v1`) guarda copias con nombre. La vista 3D coloca en la superficie que se señala.

## 6. Cómo se ve

- **Castillo desde los datos** (`render/art/fortress.ts`): muros, plantas, pilares, almenas, arcos y escalones salen de un kit
  de 25 piezas (`fortress_kit.py`) según el mapa. Una planta alta descansa en pilares en sus esquinas. Las caras de muro que
  una brecha dejará a la vista ya están labradas.
- **Corte por casilla**: una textura guarda la altura de corte de cada casilla. Al mirar una planta, lo de encima se disuelve.
- **Cascada** (`render/art/cascade.ts`): agua horneada en Blender (`waterfall_bake.py`), tres capas con tiempo de caída real,
  espuma, bruma, roca mojada y rugido espacial.
- **Alrededores** (`render/art/outdoors.ts`): valle, río y montañas; bosque lejano en sectores que se descartan fuera de cámara.
- **Escena maestra** (`art/blender/environment/broken_tower_scene.blend`): se genera del juego, no al revés. `level-dump.mjs`
  exporta el tablero y `tower_scene.py` lo ordena en colecciones, le pone materiales de Cycles, luz, bruma y cámaras, y añade
  lo que ven las reglas (volúmenes sólidos y superficies por planta). El trazado se cambia en el editor.

```powershell
$env:ASHES_PORT=4310; node art/scripts/level-dump.mjs broken_tower test-results/dump
pnpm blender art/scripts/tower_scene.py build test-results/dump
pnpm blender art/scripts/tower_scene.py render 01_aerial,03_waterfall --res 2560x1440 --spp 48
```

## 7. Límites conocidos

- Hadrac, Ysmar y la Tejedora de Ceniza usan el cuerpo de Brannoc, Seradyn y el barghest. Son sustitutos: sus figuras tienen
  que pasar las puertas de anatomía (AGENTS.md) y no se han modelado.
- Los materiales con `onBeforeCompile` (corte, roca, cascada, humo) no funcionan en el camino WebGPU, que sigue siendo solo de
  desarrollo (D-09).
- El humo lejano se distingue poco a distancia de juego.
