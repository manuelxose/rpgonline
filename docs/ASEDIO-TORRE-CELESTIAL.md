# El asedio de la Torre Celestial

Diseño y arquitectura del hito. Lo que manda es el tablero, los mandos y las reglas; el arte se construye encima.
Por decisión del autor del juego (23/12/2026) la misión lleva los nombres del original y conecta sus salas igual que el mapa
de referencia (REGLAMENTO §0). Los textos, los modelos, el dibujo y las cifras son de ASHES. El identificador interno del mapa
sigue siendo `broken_tower`, para no romper partidas ni campañas guardadas.

## 1. La referencia y cómo queda en el juego

| En la referencia | En el juego |
|---|---|
| Ocho fichas de fatiga; sin fichas ganan los héroes | Ocho **campanadas** (`clock` 8 con `survive`) |
| El rival puntúa sacando figuras por la Salida: común 1, líder 2, Alric 3; con 8 gana | `breach`: 1, 2 y 3, límite 8. Solo salen Alric y los invasores (`runners`) |
| Puerta de la cascada, puerta oeste y puerta este | Las tres, cada una con su palanca. Solo hay **una** cerrada a la vez (`exclusive`) |
| Tres palancas en la barbacana, sin saber cuál es cuál | `hidden`: se descubre al tirar |
| La puerta aplasta al monstruo grande que pilla debajo | `crush` |
| Pasar tras la cascada cuesta 2 y pide la puerta abierta | Enlace `tunnel` de coste 2 atado a `gate_18_17` |
| Belthir vuela con un aliado a tres casillas marcadas; los dos quedan aturdidos | `wings`: el Alto de la Cascada y los dos laterales |
| Refuerzos en la Entrada, tantos como héroes | Oleada `invasores`, al empezar el turno |
| Una araña por turno en el nido | Oleada `nido`, al acabar el turno |
| Fuerza de apoyo a mitad de reloj | Oleada `apoyo`: Brutos de la Cripta en la cuarta campanada |
| Escudo reliquia si cae Alric, y oro si quedan pocas fichas | `spoils` (Escudo de la Torre) y `held` (25 o 50 de oro) en el libro de campaña |
| — | Propio: las plantas altas, las escalas, las caídas, los tres sucesos de calendario y el rescate opcional |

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

## 3. Tablero (36 × 41)

El norte es `y = 0`. El enemigo entra por el norte y busca la Salida, al sur. La cifra es la altura del suelo en unidades.

| Sala | Casillas | Altura | Papel |
|---|---|---:|---|
| Entrada | x 17–20, y 1–3 | 6,5 | Por aquí llegan los invasores |
| Alto de la Cascada | x 15–23, y 4–13 | 6 | Belthir empieza aquí. El agua cae al foso y tapa la puerta |
| Prado | x 8–14, y 5–9 | 6 | Alric empieza aquí. Baja al lateral oeste |
| Poza | x 24–28, y 5–9 | 6 | Baja al lateral este |
| Lateral oeste y lateral este | x 3–7 y x 29–31, y 6–27 | de 6 a 1,5 | Rutas largas por fuera del castillo; un posadero en cada una |
| Sala del Agua | x 15–24, y 17–22 | 1,5 | Tras la puerta de la cascada |
| Barbacana | x 9–14, y 17–22 | 1,5 | Las tres palancas, con tres Brutos de guardia. Encima, dos plantas más (hasta 10) |
| Cruce | x 9–13, y 23–31 | 1,5 | Tras la puerta oeste |
| Armería | x 16–24, y 23–29 | 1,5 | Salida de los héroes. Tras la puerta este |
| Nido de arañas | x 14–24, y 30–33 | −0,5 | Último paso antes de la Salida |
| Salida | x 22–25, y 34–37 | −0,5 | Lo que se defiende |

Sucesos: en la tercera campanada cae un tramo del adarve; en la quinta se abre un hueco entre la Sala del Agua y la Armería; en
la sexta la corona de la torre cae a la barbacana.

## 4. Mandos y fuerzas

- **Sir Alric Farrow**, comandante de tierra. Va a la Salida y no se detiene. Si sale, vale 3.
- **Belthir**, comandante alado. Gasta su acción en llevarse a un aliado contiguo no grande a un posadero; los dos quedan aturdidos.
- **Invasores**: Guardias Huecos y Arqueros Goblin. **Apoyo**: Brutos de la Cripta. **Nido**: Arañas de las Cavernas.
- **Guarnición** (`garrison`): los Brutos de la barbacana no salen de ella. Pelean con quien entra a por las palancas.

## 5. Creador de mundos

El escenario es `content/broken-tower.json`, un `MapDef` serializado: el mismo archivo que el editor abre, guarda, duplica y
exporta. Nada del encuentro vive fuera de él, y se puede levantar otro asedio desde un mapa vacío sin tocar código
(`e2e/editor-siege.spec.ts` lo hace solo con las herramientas).

| Pestaña | Qué se hace |
|---|---|
| Plantas | Añadir, pintar, renombrar y quitar plantas; niveles −9…35; ajustes de altura del mapa |
| Conexiones | Escaleras, escalas, saltos, caídas y túneles entre dos superficies, dibujados sobre el plano |
| Objetos | Palancas, rejas, cofres y decorado de asedio en la planta elegida |
| Asedio | Rejas y palancas enlazadas, brecha, fugas, posaderos, rescates y duración. La guarnición (`garrison`) se edita aún en el JSON |
| Sucesos | Cambiar terreno, hundir superficies y sacar refuerzos según la campanada |

La biblioteca local (`aoth.editor.library.v1`) guarda copias con nombre. La vista 3D coloca en la superficie que se señala.

## 6. Cómo se ve

- **Castillo desde los datos** (`render/art/fortress.ts`): muros, plantas, pilares, almenas, arcos y escalones salen de un kit
  de piezas (`fortress_kit.py`) según el mapa. Una planta alta descansa en pilares en sus esquinas. Las caras de muro que
  una brecha dejará a la vista ya están labradas.
- **Interiores cálidos** (`render/art/warmth.ts`): la piedra cercana a un fuego se tiñe de su luz; fuera queda fría y mojada.
- **Corte por casilla**: una textura guarda la altura de corte de cada casilla. Al mirar una planta, lo de encima se disuelve.
- **Puerta de la cascada** (`render/art/cascade.ts`): con la puerta abierta, la cortina de agua se aparta y deja ver el hueco y la
  escalera; al cerrarla, el agua se junta. Va con el estado de la reja, así que en línea se ve igual en todos los clientes.
- **Mandos**: Alric, Belthir y las arañas son figuras esculpidas propias (`art/scripts/bestiary/alric.py` y `belthir.py`).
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

- Si las dos casillas de llegada del túnel están ocupadas, no se puede pasar. En la referencia, la figura sale en la más cercana libre.
- Los materiales con `onBeforeCompile` (corte, roca, cascada, humo) no funcionan en el camino WebGPU, que sigue siendo solo de
  desarrollo (D-09).
