# Niveles superiores e inferiores

El motor apila superficies por casilla. Cada casilla tiene su suelo (`rows` + `elevation`) y, encima, como mucho una segunda superficie (`z 1`):

| Capa | Qué es | Ejemplo |
|---|---|---|
| `deck` | Tablero de madera sobre el suelo: un puente o una atalaya. Debajo se sigue pasando. | El puente y la atalaya de El Paso del Cuervo |
| `roof` | Roca transitable sobre una **cueva**: el suelo de la casilla es el de la cueva. | La gruta bajo el risco de la isleta grande |

Un dígito da el nivel de la superficie y cualquier otro carácter indica que no hay. Una casilla tiene `deck` o `roof`, nunca los dos. El `roof` debe quedar al menos 3 niveles por encima del suelo transitable, igual que el `deck`.

## Reglas (game-core)

- `GameMap.hasRoof`, `underground(x, y, z)`: la superficie de una cueva es el suelo bajo un `roof`.
- No se pasa entre la cueva y nada que esté encima (`canClimb`). Las cuevas solo se abren al suelo al aire libre, por sus bocas. Cuidado con las diagonales: una casilla abierta en diagonal con la cueva y a un paso de altura también es una boca.
- La roca corta la visión, incluso entre casillas vecinas. Ocupa desde la cabeza de una figura de pie (`FIGURE_HEIGHT`) hasta la superficie de arriba.
- `levelGap` da `Infinity` entre la cueva y lo que tiene encima, así que no hay melé a través de la roca.

## Presentación (apps/web)

- `terrain.ts` dibuja la roca sobre la cueva como una malla propia (`Terrain.roof`) y deja solo el dintel sobre cada boca.
- `cave.ts` dibuja la cueva: suelo (con peldaños si hay escalera dentro), paredes hasta lo alto de la roca y el kit de Blender (`art/scripts/raven_grotto.py`: muro, estalagmitas y arco de la boca).
- `Board.setViewLevel(-1)` recorta la roca. Sigue proyectando sombra, así que el sol no entra en la cueva. Al abrir el subsuelo la cámara se inclina para mirar dentro, y vuelve a su ángulo al salir. La vista baja sola cuando la figura seleccionada está en una cueva; la tecla **V** alterna a mano. Con la cueva abierta, el clic elige primero su suelo.
- Las antorchas de pared (`decor`) colgadas en la roca que mira a una cueva se colocan a la altura de la cueva.

## La gruta tras la cascada (isleta grande)

La isleta del agua colgante, la que se ve bajo The Forest Edge en El Paso del Cuervo y que se juega en El acólito de Saradyn (`raven-islets.ts`), tiene un risco a nivel 5 con un estanque. El agua cae en cortina sobre una cornisa (nivel 1). Al fondo de la cornisa hay un túnel con escalera que baja a una cueva (nivel 0) bajo la cima del risco. A la cima se sube por una escalera en su cara oeste. Son tres alturas apiladas: cueva (0), isleta (1) y cima (5). En Saradyn, la cueva guarda un cofre, dos antorchas y un arquero.

![La cueva abierta](niveles/cueva-subsuelo.jpg)
![La boca tras la cascada](niveles/cascada-boca.jpg)
![En partida](niveles/cueva-partida.jpg)
![La isleta desde The Forest Edge](niveles/isleta-desde-la-linde.jpg)

Capturas: `node art/scripts/level-capture.mjs <mapId> <nombre> "x,y,dist,giro,inclinación[,surface|under]"...`, con `ASHES_PORT` si hace falta.
