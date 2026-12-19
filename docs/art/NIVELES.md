# Niveles superiores e inferiores

El motor apila superficies por casilla. Cada casilla tiene su suelo (`rows` + `elevation`) y, encima, como mucho una segunda superficie (`z 1`):

| Capa | Qué es | Ejemplo |
|---|---|---|
| `deck` | Tablero de madera sobre el suelo: un puente o una atalaya. Debajo se sigue pasando. | El puente y la atalaya de El Paso del Cuervo |
| `roof` | Suelo transitable con un **nivel inferior** debajo: el suelo de la casilla (`elevation`) es el de abajo. | La mazmorra bajo la isleta grande |

Un dígito da el nivel de la superficie y cualquier otro carácter indica que no hay. Una casilla tiene `deck` o `roof`, nunca los dos. El `roof` debe quedar al menos 4 niveles (2 m) por encima del suelo de abajo para que quepa una figura de pie. Para poner un nivel inferior bajo un terreno, se sube el terreno (la isleta grande está a nivel 4) y el subsuelo queda en 0.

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

La isleta del agua colgante, la que se ve bajo The Forest Edge en El Paso del Cuervo y que se juega en El acólito de Saradyn (`raven-islets.ts`), está a nivel 4. Debajo, a nivel 0, hay un segundo nivel: un pasadizo detrás de la cascada, una sala con un pilar y una cripta con otro pilar.

- **La cascada:** un risco a nivel 8 con un estanque deja caer el agua sobre la cornisa.
- **La entrada:** junto a la cortina de agua se abre un foso al aire libre, revestido de sillería. Una escalera de dos casillas de ancho (nivel 2) baja hasta el fondo (0). En la pared del foso, un arco iluminado lleva al pasadizo que corre por detrás del agua.
- **En Saradyn:** la cripta guarda un cofre, cinco antorchas, unos huesos y un arquero.

Encima de la mazmorra todo es suelo normal de la isleta; los pilares son roca maciza.

![El nivel inferior, a la vista](niveles/capa-inferior.jpg)
![La cripta](niveles/cripta.jpg)
![La entrada desde fuera: el foso y el arco junto a la cascada](niveles/entrada-foso.jpg)
![La isleta desde The Forest Edge](niveles/isleta-desde-la-linde.jpg)
![El nivel inferior desde El Paso del Cuervo](niveles/linde-capa-inferior.jpg)

Capturas: `node art/scripts/level-capture.mjs <mapId> <nombre> "x,y,dist,giro,inclinación[,surface|under]"...`, con `ASHES_PORT` si hace falta.
