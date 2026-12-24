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
| Pasar tras la cascada cuesta 2 y pide la puerta abierta | Enlace `tunnel` de coste 2 atado a `gate_15_22`. Con la llegada ocupada se sale en la casilla libre más cercana de la sala |
| Belthir vuela con un aliado a tres casillas marcadas; los dos quedan aturdidos | `wings`: la Cascada y el final de los dos laterales |
| Refuerzos en la Entrada, tantos como héroes | Oleada `invasores`, al empezar el turno |
| Una araña por turno en el nido | Oleada `nido`, al acabar el turno |
| Fuerza de apoyo a mitad de reloj | Oleada `apoyo`: Brutos de la Cripta en la cuarta campanada |
| Escudo reliquia si cae Alric, y oro si quedan pocas fichas | `spoils` (Escudo de la Torre) y `held` (25 o 50 de oro) en el libro de campaña |
| — | Propio: las plantas altas, las escalas, las caídas, los tres sucesos de calendario, la campana mayor y el rescate opcional |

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

## 3. Tablero (36 × 37)

El norte es `y = 0` y queda al fondo; el sur es el frente, hacia la cámara. El enemigo llega por el llano, delante, y sube
hacia la Salida, al fondo. Las salas conectan entre sí como en el mapa de referencia, visto desde el lado del que ataca. La
cifra es la altura del suelo en unidades.

| Sala | Casillas | Altura | Papel |
|---|---|---:|---|
| Entrada | x 14–17, y 32–34 | 0 | Por aquí llegan los invasores |
| Cascada | x 11–20, y 23–31 | 0 | Belthir empieza aquí. Al pie de la fachada cae el río, delante de la puerta |
| Prado | x 5–10, y 26–30 | 0 | Alric empieza aquí. De él sale el lateral oeste |
| Poza | x 21–26, y 23–29 | −0,5 | Agua baja y un pozo. De ella sale el lateral este |
| Lateral oeste y lateral este | x 2–7 y x 27–30, y 11–29 | de 0 a 5 | Rutas largas por fuera; al final, las puertas oeste y este |
| Sala del Agua | x 14–24, y 17–21 | 1 | Primera terraza. Se entra desde la cascada. El río pasa por encima, en un acueducto |
| Barbacana | x 9–12, y 17–21 | 1 | Primera terraza. Las tres palancas, con tres Brutos de guardia. Una escalera sube al Cruce |
| Cruce | x 9–13, y 10–15, y el puente x 14–17 | 5 | Segunda terraza. Tras la puerta oeste |
| Armería | x 18–24, y 11–15 | 5 | Segunda terraza. Salida de los héroes. Tras la puerta este |
| Nido de arañas | x 18–24, y 6–9 | 6 | Tercera terraza, último paso antes de la Salida |
| Salida | x 23–24, y 2–5 | 6 | Lo que se defiende |

Sobre las salas hay adarves y galerías (a 5 y a 8) y, encima del Cruce, la torre rota con dos plantas más (a 11 y a 14).

El río cruza el mapa del fondo al frente, siempre por x 14–17:

1. Baja de la montaña (15) y cae a la poza de detrás del castillo (9,5).
2. Cae al canal que separa el Cruce de la Armería (4,5) y pasa bajo su puente.
3. Entra por el gran arco y cruza la Sala del Agua por encima, en el acueducto (se puede andar por él).
4. Sale por la fachada, entre dos torreones, y cae a la poza del frente (−0,5) tapando la puerta de la cascada.
5. Corre al este por el pie de la muralla hasta la Poza y sale por el borde del frente en dos rápidos.

Sucesos de calendario. Cada uno cambia el tablero y deja su ruina a la vista:

| Campanada | Qué cae | Qué cambia en las reglas |
|---:|---|---|
| 3 | Una piedra de catapulta descabeza la torrecilla derecha de la puerta y se lleva media galería de la Sala del Agua | Quien estaba en la galería cae a la sala. Una casilla de la sala queda con escombros |
| 5 | Cede el tapiado de la vieja escalera y arrastra la otra media galería | Se sube de la sala a la armería sin pasar por el Cruce |
| 6 | Se parte la corona de la torre rota | Desaparece parte de sus plantas altas, con la campana mayor, y cae escombro en la barbacana |

**La campana mayor** es el motivo para subir a la torre. Cuelga en la corona, casilla (9, 12, 3). Un héroe contiguo la toca con 1 PA,
una sola vez por partida, y entonces:

- en el siguiente turno del Hueco no entra nadie por la Entrada; si tocaba la fuerza de apoyo, ya no vendrá;
- los invasores que ya han entrado quedan aturdidos y pierden un turno. Alric, Belthir, los Brutos y las arañas, no.

Desde la Armería son unos 27 puntos de movimiento, así que se llega hacia la cuarta ronda, y con la sexta campanada se hunde. Es un
objeto de clase `bell` (`idle`, `rung`) y un suceso que espera a `rung`, con los efectos `hold` (qué oleadas no vienen) y `stun` (a qué
enemigos aturde). Cualquier mapa del Creador puede usarlos.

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
| Objetos | Palancas, rejas, cofres, campanas y decorado de asedio en la planta elegida |
| Asedio | Rejas y palancas enlazadas, brecha, fugas, posaderos, rescates y duración. La guarnición (`garrison`) se edita aún en el JSON |
| Sucesos | Cambiar terreno, hundir superficies, sacar o frenar refuerzos y aturdir enemigos, según la campanada, la ronda, un objeto o una baja |

La biblioteca local («Mis mundos», `aoth.editor.maps.v1`) guarda copias con nombre. La vista 3D coloca en la superficie que se señala.

## 6. Cómo se ve

- **Castillo modelado entero** (`render/art/modelled-castle.ts`): `celestial_castle.py` lo levanta en Blender sobre las casillas,
  alturas y plantas del mapa, con unas 176.000 caras, y hornea en una textura la luz de todos sus fuegos. Por fuera, sillares grandes y
  fríos con musgo, zócalo gastado y remates rotos; por dentro, piedra cálida. Es la excepción D-11 de [ART-DECISIONS.md](art/ART-DECISIONS.md).
- **Ruinas modeladas** (`celestial_wreck.glb`): cada suceso tiene las suyas, hechas por el mismo guion. Al ocurrir, los muros se cortan
  piedra a piedra por el borde roto y los restos caen al suelo. Al cargar una partida guardada aparecen ya caídos.
- **Montaña modelada** (`celestial_rock.py` y `celestial_crags.py`): la roca se esculpe como un volumen y se convierte en malla, 170.000
  caras. Sustituye al suelo y a las piezas de roca del kit.
- **Kit de piezas** (`render/art/fortress.ts`): sigue levantando el resto (puente este, laterales) y también
  el castillo si alguien cambia su plano en el Creador.
- **Casa de muñecas**: los muros que cierran el castillo hacia la cámara bajan a la altura de un antepecho. Lo cortado enseña la
  sección de mampostería, y cada pieza colgada de un muro se corta con él. Los dos torreones de la gran caída no se cortan.
- **Río simulado** (`celestial_river.py`, `render/art/river-model.ts`): se calcula una vez cómo corre el agua sobre esa roca y se siguen
  unos 2.000 hilos, del nacimiento al llano. Cada hilo guarda por dónde pasa, cuándo, cuánta espuma lleva y dónde golpea. El juego solo los dibuja:
  no simula nada por fotograma. De los golpes salen las gotas y la bruma.
- **Agua guiada** (`render/art/waterfall.ts`): para los mapas sin río propio. Un `flume` lleva el agua por encima de los tableros que
  tiene delante y la vierte por el último; un `spout` es una boca en un muro o un manantial.
- **Interiores cálidos** (`render/art/warmth.ts`): la piedra cercana a un fuego se tiñe de su luz; fuera queda fría y mojada. Las ocho farolas de los
  caminos entran en la luz horneada del castillo (función `torches()` de `celestial_castle.py`): si se mueven en el mapa, hay que rehornear.
- **Corte por casilla**: una textura guarda la altura de corte de cada casilla. Al mirar una planta, lo de encima se disuelve.
- **Puerta de la cascada** (`render/art/cascade.ts`): con la puerta abierta, la cortina de agua se aparta y deja ver los peldaños y
  el arco que da a la Sala del Agua; al cerrarla, el agua se junta. Va con el estado de la reja, así que en línea se ve igual en todos los clientes.
- **Rejas**: el castillo modelado trae sus arcos, así que la pieza de la puerta pone solo los barrotes. Levantados, se cortan con su muro.
- **Montaña ante la cámara**: la roca y los árboles que quedan por delante de la mitad del camino a lo que se mira no se dibujan
  (`SECTION.uLens`). Si no, al girar la vista al norte la montaña del fondo llenaría la pantalla.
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

Para rehacer el castillo o el risco tras cambiar el mapa (el tamaño del horneado y el de la exportación deben coincidir):

```powershell
python -B art/scripts/celestial_rock.py
Push-Location art/scripts; python -B celestial_river.py; Pop-Location
pnpm blender art/scripts/celestial_crags.py
node tools/optimize-glb.mjs test-results/castle/crags.raw.glb apps/web/public/assets/models/environment/celestial_crags.glb --webp
pnpm blender art/scripts/celestial_castle.py --bake --export --wreck --size 2048 --spp 160
python -B art/scripts/castle_textures.py --light
node tools/optimize-glb.mjs test-results/castle/castle.raw.glb apps/web/public/assets/models/environment/celestial_castle.glb --webp
node tools/optimize-glb.mjs test-results/castle/wreck.raw.glb apps/web/public/assets/models/environment/celestial_wreck.glb --webp
```

El servidor de desarrollo no sirve un archivo nuevo de `public/` hasta que se reinicia. Si falta uno de los tres modelos, no carga ninguno.

## 7. Límites conocidos

- Los materiales con `onBeforeCompile` (corte, roca, cascada, humo) no funcionan en el camino WebGPU, que sigue siendo solo de
  desarrollo (D-09).
