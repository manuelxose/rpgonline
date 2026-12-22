# Niveles superiores e inferiores

El motor apila superficies por casilla. Cada casilla tiene su suelo (`rows` + `elevation`) y, encima, como mucho una segunda superficie (`z 1`):

| Capa | Qué es | Ejemplo |
|---|---|---|
| `deck` | Tablero de madera sobre el suelo: un puente o una atalaya. Debajo se sigue pasando. | El puente y la atalaya de El Paso del Cuervo |
| `roof` | Suelo transitable con un **nivel inferior** debajo: el suelo de la casilla (`elevation`) es el de abajo. | La mazmorra bajo la isleta grande |

**Alturas bajo cero.** En `elevation`, `deck` y `roof` cada carácter es una altura (`levelOf` / `levelChar` en `map.ts`): de `0` a `9`, y por debajo del suelo de `a` (−1) a `i` (−9). Cualquier otro carácter en `deck` o `roof` indica que no hay. Una casilla tiene `deck` o `roof`, nunca los dos.

El nivel −1 se excava **hacia abajo**: el terreno se queda a su altura y el suelo de abajo baja bajo cero. El `roof` debe quedar al menos 4 niveles (2 m) por encima, para que quepa una figura de pie. Los acantilados de las isletas bajan siempre por debajo del suelo más hondo.

## Plantas

Cada superficie pertenece a un **nivel** (planta), numerado (`Floor`, `FLOOR_NAMES` en `map.ts`):

| Nivel | Qué superficies | `floorOf(x, y, z)` |
|---|---|---|
| Nivel 1 | Un `deck`: puentes y atalayas | z 1 sin `roof` |
| Nivel 0 | El suelo, y la roca transitable sobre el subsuelo | z 0 sin `roof`, o z 1 con `roof` |
| Nivel −1 | El suelo bajo un `roof` | z 0 con `roof` |

- `GameMap.floors()` da las plantas que tiene el mapa, de arriba abajo.
- `surfaceOn(x, y, planta)` da qué superficie de una casilla está en esa planta, o `null` si no tiene.
- El validador exige `ROOF_CLEARANCE` (4 niveles) de roca sobre el subsuelo.

**En la partida.** Cuando el mapa tiene más de una planta, la barra superior muestra **Auto · Nivel 1 · Nivel 0 · Nivel −1** (solo los que existen); la tecla **V** pasa a la siguiente.
- **Auto:** sigue a la figura seleccionada.
- **Nivel −1:** recorta la roca y atenúa el resto.
- **Nivel 0:** oculta los tableros para ver lo que hay debajo.
- **Nivel 1:** atenúa el terreno para que destaquen los tableros.

En Auto, la planta que se está mostrando lleva un subrayado dorado.

**En depuración.** El panel lista los niveles del mapa, el que está a la vista y en cuál está la figura seleccionada. Repite el selector y añade **Subir / Bajar figura a nivel N**: lleva la figura a la casilla libre más cercana de ese nivel, y la vista cambia a él. Arrastrar una figura la coloca en el nivel que está a la vista.

**En el creador de mundos.** El modo **Nivel −1** excava 4, 5 o 6 niveles por debajo del suelo, sin subir el terreno, o rellena (`dig` en `world-edit.ts`). El suelo queda encima como roca transitable.
- Nunca se excava bajo un tablero; el modo de tableros se llama **Nivel 1**.
- En la rejilla, el nivel −1 lleva un borde violeta rayado y el nivel 1 un borde dorado discontinuo; en esos modos se atenúa lo que no es de ese nivel.
- La sección Vista lista los niveles del mapa.

![Depuración en El Paso del Cuervo: niveles 1, 0 y −1](niveles/depuracion-niveles.jpg)
![El creador de mundos en el modo Subsuelo](niveles/editor-subsuelo.jpg)

## Reglas (game-core)

- `GameMap.hasRoof`, `underground(x, y, z)`: la superficie de una cueva es el suelo bajo un `roof`.
- No se pasa entre la cueva y nada que esté encima (`canClimb`). Las cuevas solo se abren al suelo al aire libre, por sus bocas. Cuidado con las diagonales: una casilla abierta en diagonal con la cueva y a un paso de altura también es una boca.
- La roca corta la visión, incluso entre casillas vecinas. Ocupa desde la cabeza de una figura de pie (`FIGURE_HEIGHT`) hasta la superficie de arriba.
- `levelGap` da `Infinity` entre la cueva y lo que tiene encima, así que no hay melé a través de la roca.
- Una escalera que baja al nivel inferior acaba en la roca: desde ella no se sube a lo alto del `roof`. Arriba solo se llega con un paso normal.

## Presentación (apps/web)

- `terrain.ts` dibuja la roca sobre la cueva como una malla propia (`Terrain.roof`) y deja solo el dintel sobre cada boca.
- `cave.ts` dibuja la cueva: suelo (con peldaños si hay escalera dentro), paredes hasta lo alto de la roca y el kit de Blender (`art/scripts/raven_grotto.py`: muro, estalagmitas y arco de la boca).
- `Board.setViewLevel(-1)` recorta la roca. Sigue proyectando sombra, así que el sol no entra en la cueva. Al abrir el subsuelo la cámara se inclina para mirar dentro, y vuelve a su ángulo al salir. La vista baja sola cuando la figura seleccionada está en una cueva; la tecla **V** alterna a mano. Con la cueva abierta, el clic elige primero su suelo.
- Con el nivel inferior a la vista, el terreno de alrededor se oscurece como una capa puesta encima, y las figuras que están sobre la roca recortada se ocultan.
- Cada boca tiene una luz de antorcha siempre encendida: desde fuera se ve el arco iluminado al fondo del foso.
- El suelo del nivel inferior es de losas (la textura de sillería).
- Las antorchas de pared (`decor`) colgadas en la roca que mira a una cueva se colocan a la altura de la cueva.

## La mazmorra bajo la isleta grande

La isleta del agua colgante, la que se ve bajo The Forest Edge en El Paso del Cuervo y que se juega en La cripta del agua (`saradyn_isle`) (`raven-islets.ts`), está a su altura de siempre (nivel de terreno 1). Debajo, excavado hasta −3, está el nivel −1: un pasadizo detrás de la cascada, una sala con un pilar y una cripta con otro pilar.

- **La cascada:** un risco a nivel 5 con un estanque deja caer el agua sobre la cornisa.
- **La entrada:** junto a la cortina de agua se abre un foso al aire libre, revestido de sillería. Una escalera de dos casillas de ancho (−1) baja hasta el fondo (−3). En la pared del foso, un arco iluminado lleva al pasadizo que corre por detrás del agua.
- **En Saradyn:** la cripta guarda un cofre, cinco antorchas, unos huesos y un arquero.

Encima de la mazmorra todo es suelo normal de la isleta; los pilares son roca maciza.

![El nivel inferior, a la vista](niveles/capa-inferior.jpg)
![La cripta](niveles/cripta.jpg)
![La entrada desde fuera: el foso y el arco junto a la cascada](niveles/entrada-foso.jpg)
![La isleta desde The Forest Edge](niveles/isleta-desde-la-linde.jpg)
![El nivel inferior desde El Paso del Cuervo](niveles/linde-capa-inferior.jpg)

Capturas: `node art/scripts/level-capture.mjs <mapId> <nombre> "x,y,dist,giro,inclinación[,surface|under]"...`, con `ASHES_PORT` si hace falta.
