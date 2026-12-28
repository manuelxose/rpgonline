# Saradyn en llamas: el claustro hundido

Estado: **plano y aspecto aprobados por el dueño el 2026-12-28**. El derrumbe sala a sala funciona dentro del juego y también está aprobado (2026-12-28); faltan las fichas ocultas, Alric inconsciente y la puerta roja. No está en ninguna campaña.
Rama `feature/saradyn-llamas`.

- Planta rotulada: [planta.png](planta.png)
- Vista dentro del juego: [general.jpg](general.jpg) · [salas](salas.jpg)
- Plano como datos: `art/scripts/saradyn/saradyn_plan.py` · escultura: `art/scripts/saradyn/monastery.py` · capturas: `art/scripts/saradyn/views.mjs`

## La idea

El jardín del claustro se ha hundido en la cripta. Las salas del libro forman un anillo roto alrededor del agujero, y las Profundidades
están en el fondo, encendidas, a la vista de todos desde la primera sala. Alric entra por detrás y el suelo se cae a su paso: el anillo se
va cerrando y al final solo queda saltar.

## Fiel al libro

Las 11 salas numeradas, la Entrada y la Salida, con los mismos contactos entre piezas (lo comprueba el script al dibujar), las 4 puertas
amarillas, la roja, las 8 fichas de sacerdote, las de búsqueda y las 4 casillas X. Cambios:

| Cambio | Por qué |
|---|---|
| La Entrada y la escalera 19B van dobladas hacia el este, no rectas hacia el norte | Mismas conexiones, y los héroes llegan arriba y ven todo el monasterio |
| Las Profundidades están 4–5 m por debajo del anillo | En el libro son un tablero aparte; aquí se ve adónde se cae |
| Los pasillos de unión se funden con las salas vecinas | Un conector de dos casillas no se lee como sitio |

852 casillas (818 pisables), alturas de 0 a 16. De la hoguera a la sala en llamas: 25 casillas por las arañas, 46 por la cueva y 67 por el aljibe.

## Cómo se jugará (propuesta)

Las reglas son las del libro; estos son los puntos que pide adaptar.

1. **El suelo se cae.** Cuando Alric deja una sala por otra que la toca, la que deja se derrumba entera: quien esté en ella cae, las fichas se
   pierden y las de los caídos van a una casilla de las Profundidades. Las líneas blancas de la planta son por donde se parte. Nada de lo que toca
   las Profundidades se derrumba.
2. **Saltar.** Junto a un borde ya roto, 1 de movimiento y se acaba el turno. Al final del turno del Hueco los caídos aparecen en las X con 2 de daño, primero los héroes.
3. **Dónde está el niño.** Los jugadores reparten en secreto quién lleva a Tyrus (blanca) y a Helena (verde) entre las fichas de los sacerdotes.
   Máximo 5 por héroe; se cogen al pasar al lado y se intercambian entre héroes adyacentes.
4. **Cómo lo buscan.** Un teniente gasta un ✦ en un ataque para destapar 1 ficha; cualquier monstruo, una acción junto a un héroe caído.
   Roja o azul: se descarta. Verde: 2 de daño a los monstruos a 3 casillas y 2 de vida y fatiga a los héroes. Blanca: gana el Hueco.
5. **La puerta roja** pide la llave (una de las búsquedas) y a Eliza vencida. Al salir, el héroe destapa lo que lleva: si está Tyrus, ganan los héroes.
6. **Alric** no se puede inmovilizar, trepa desde el fondo con una acción y, al llegar a 0, cae inconsciente y se levanta: 3 de vida por héroe al empezar cada turno del Hueco.

Valores por defecto que tomo si no se dice otra cosa:

- El humo del agujero tapa la vista y los disparos entre arriba y abajo, como en el libro, donde son tableros separados.
- Se conservan los nombres originales (Tyrus, Helena, Eliza, Alric).
- Va como misión 7 y final del volumen, en el sitio que ya ocupa «la abadía», que hoy usa un mapa prestado.
- La entrada de Alric (turno 2 en el libro) y su paso se reajustan con partidas simuladas, porque aquí las distancias son unas tres veces mayores.

## Qué le falta al motor

| Pieza | Hoy |
|---|---|
| Derrumbar suelo de planta baja, sala a sala, detrás de una figura | **Hecho**: `EncounterDef.sinking` (`packages/game-core/src/sinking.ts`) |
| Figuras que caen y vuelven en casillas fijas al final del turno | **Hecho**. Un héroe que cae sin haber jugado aterriza al llegarle el turno y no lo pierde; uno inconsciente aparece abajo sin daño |
| Saltar por el borde roto, y trepar desde el fondo | **Hecho**: orden `plunge` y botón «Saltar abajo»; los monstruos también saltan detrás y Alric trepa |
| Teniente que cae inconsciente y se recupera | No existe |
| Fichas ocultas repartidas en secreto, que se destapan con ✦ o con una acción | No existe |
| Puerta que pide llave y un teniente vencido | Hay puertas por objeto; la condición doble, no |

Todo se hará como datos del mapa, sin reglas que nombren esta misión.

## Qué le falta al arte

- ~~El mapa es una sola pieza.~~ Hecho: cada piedra sabe con qué casilla cae (`_SINK` en el GLB, `Site.takes` en el script) y debajo de cada sala hay ya escombros y brasas, tapados hasta que cae.
- Eliza sale con la figura de Ilvar. Hay que decidir su figura: la de Morvane, ya usada para ella en «De entre los restos», es la opción coherente.
- Figuras de Tyrus y Helena como seguidores (la de Tyrus solo existe en la rama de Urthko), y la puerta roja propia.

## Riesgos

- La luz que daba una sala caída sigue horneada en las vecinas; si se nota, hay que volver a hornear.
- El camino del aljibe es el más largo con diferencia: hay que dar motivo para usarlo (dos sacerdotes) o acortarlo.
- Alric anda 6 casillas por ronda y alguna vez 12: su entrada y su paso están sin ajustar.
