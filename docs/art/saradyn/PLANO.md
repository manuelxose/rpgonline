# Saradyn en llamas: el claustro hundido

Estado: **plano y aspecto aprobados por el dueño el 2026-12-28**. El derrumbe sala a sala funciona dentro del juego y también está aprobado (2026-12-28). Las fichas ocultas, Alric inconsciente, la puerta roja y la dificultad también están aprobadas (2026-12-28). Las cuatro figuras propias, también (2026-12-28). Es la última misión de *Herederos de Sangre* (ver «En la campaña»).
Rama `feature/saradyn-llamas`.

- Planta rotulada: [planta.png](planta.png)
- Vista dentro del juego: [general.jpg](general.jpg) · [salas](salas.jpg) · [derrumbe](derrumbe.jpg) · [fichas, Helena, Alric y puerta roja](reglas.jpg) · [figuras](figuras.jpg)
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
- Va como misión 7 y final del volumen, en el sitio de «la abadía» (`sangre/abadia`), que usaba un mapa prestado.
- La entrada de Alric (turno 2 en el libro) y su paso se reajustan con partidas simuladas, porque aquí las distancias son unas tres veces mayores.

## Qué le falta al motor

| Pieza | Hoy |
|---|---|
| Derrumbar suelo de planta baja, sala a sala, detrás de una figura | **Hecho**: `EncounterDef.sinking` (`packages/game-core/src/sinking.ts`) |
| Figuras que caen y vuelven en casillas fijas al final del turno | **Hecho**. Un héroe que cae sin haber jugado aterriza al llegarle el turno y no lo pierde; uno inconsciente aparece abajo sin daño |
| Saltar por el borde roto, y trepar desde el fondo | **Hecho**: orden `plunge` y botón «Saltar abajo»; los monstruos también saltan detrás y Alric trepa |
| Teniente que cae inconsciente y se recupera | **Hecho**: `EncounterDef.undying` (`undying.ts`) |
| Fichas ocultas repartidas en secreto, que se destapan con ✦ o con una acción | **Hecho**: `EncounterDef.tokens` (`tokens.ts`) y orden `trade` |
| Puerta que pide llave y un teniente vencido | **Hecho** con disparadores del mapa; `EncounterDef.sealed` dice por qué no cede |

Todo son datos del mapa, sin reglas que nombren esta misión.

En qué se aparta del libro:

- El Hueco lo juega la máquina, así que las fichas de los héroes se ven en todo el grupo; las que siguen en el suelo no las ve nadie.
- El reparto de Helena y Tyrus sale al azar y se cambia libremente hasta que alguien juega.
- Salir sin Tyrus no hace nada: el héroe sigue en el tablero y puede volver.
- Si se hunde la sala donde está el cofre de la llave, el cofre llega entero al fondo. El libro descarta las búsquedas de la sala y no aclara el caso; aquí dejaría la misión sin salida. Baja también cuando cae el último héroe, porque nadie puede volver a subir a por él.
- Alric entra en el turno 4 del Hueco y no en el 2, y la guardia de Eliza depende de cuántos héroes hay (ver «Dificultad»).
- Alric, al volver en sí aturdido, conserva una de sus dos acciones; antes perdía el turno entero y dos héroes podían retenerlo para siempre.
- Un comandante va a por quien lleva fichas y deja atrás a quien no lleva ninguna, salvo que le cierre el paso.
- Las fichas de un compañero inconsciente se pueden coger al pasar a su lado, como las de cualquier otro.

## Qué le falta al arte

- ~~El mapa es una sola pieza.~~ Hecho: cada piedra sabe con qué casilla cae (`_SINK` en el GLB, `Site.takes` en el script) y debajo de cada sala hay ya escombros y brasas, tapados hasta que cae.
- La puerta roja es la reja de siempre forrada de tablones lacados; se puede esculpir una propia.
- ~~Al pie de la hoguera asoma una mancha amarilla por una junta del suelo.~~ Hecho: el pretil es de ocho lados y el suelo es redondo, así que quedaban rendijas; un aro de piedra oscura las cierra por debajo.

## Figuras

Hechas con la cadena del bestiario (`pnpm blender art/scripts/bestiary/build.py <id>`), sobre base anatómica y sin servicios de pago.

| Figura | Qué es | Vistas |
|---|---|---|
| `saradyn_monk` | Todos los que van encapuchados. Iguales a propósito: nadie debe saber quién es quién | [vistas](saradyn_monk/turnaround.webp) · [clips](saradyn_monk/clips.webp) |
| `saradyn_helena` | Helena: hábito abierto sobre alba clara y estola dorada | [vistas](saradyn_helena/turnaround.webp) · [clips](saradyn_helena/clips.webp) |
| `saradyn_boy` | Tyrus, el niño, con un hábito que le viene grande | [vistas](saradyn_boy/turnaround.webp) · [clips](saradyn_boy/clips.webp) |
| `eliza` | Lady Eliza Farrow, enemiga propia con las mismas cifras que tenía | [vistas](../bestiary/eliza/turnaround.webp) · [en el juego](../bestiary/eliza/game.webp) |

- Al descubrirse una ficha, el encapuchado se cambia en su sitio por quien resulta ser, que se baja la capucha y se marcha. El mapa dice qué figura es cada una (`EncounterDef.tokens.figure` y `shown.*.figure`).
- La capucha puesta y la caída van en el mismo archivo, en dos huesos (`Capuz` y `Caida`) que mueve el juego; el pelo del niño va en otro (`Mata`), que se encoge mientras la lleva puesta.
- En la rama de Urthko hay otro Tyrus, un cuidador de trols con otro aspecto. Falta decidir si son la misma persona.
- «De entre los restos» y la casa Cathori usan esta misma figura de Lady Eliza. En la primera tiene ficha propia (`lady_eliza`), con los números de aquella misión; en la segunda hace el papel de Ilvar (`ChapterDef.cast`).
- Revisión independiente (2026-12-28): las cuatro pasan. Detalles menores: con los brazos en alto se rasga la tela de la axila, el oro del alba de Helena se pierde de lejos y, de cerca, el pelo de Helena y el del niño parecen modelados.

## En la campaña

Lugar `abadia` de `content/blood-books.ts`; se abre al resolver la torre, el faro o el Crisol, y cierra el tomo.

| | Héroes | Hueco |
|---|---|---|
| Si gana | 1 PE cada uno y 25 de oro por héroe | 2 PE |
| Si pierde | 1 PE cada uno | 1 PE |

Es lo que paga el libro: 1 PE para todos, 100 monedas para los héroes que ganan (con cuatro héroes; con menos, 25 por cabeza, como en el resto del tomo) y 1 PE más para el Señor Supremo. No da reliquia.

El libro del juego cuenta cómo acabó, con los datos de la partida:

| Qué pasó | Qué se lee |
|---|---|
| Tyrus sale | `abadia_won`: el testamento lo saca Helena, o lo lleva el niño si a ella la descubrieron |
| Se lo llevan | `abadia_lost` y `abadia_taken`: quien lo coge es Eliza, o Alric si ella había caído |
| Nadie queda en pie | `abadia_lost` y `abadia_hoods` |

- Una misión con fichas ocultas anota a quién descubrieron (`<mapa>:shown:<color>`), además del desenlace y los objetivos.
- Una partida dejada a medias en el mapa prestado empieza de nuevo en este; la crónica se conserva.
- Las cuatro láminas son fotos del propio tablero, repintadas (`art/scripts/liturgia/plates.mjs` y `plates.py`).
- El original sigue con «El ejército de Dal'Zunm» si ganan los héroes. En la foto no se lee la que toca si pierden. Aquí el tomo termina y lo demás queda para el siguiente.

## Riesgos

- La luz que daba una sala caída sigue horneada en las vecinas; si se nota, hay que volver a hornear.
- El camino del aljibe es el más largo con diferencia: hay que dar motivo para usarlo (dos sacerdotes) o acortarlo.
- Con dos héroes sigue siendo la más dura (ver «Dificultad»).

## Dificultad

Medida con `npx tsx src/tools/hunted.ts [partidas] [héroes] [primera semilla]`, desde `packages/game-core`: un jugador automático que huye de Alric, junta señuelos y salta.
La referencia de las otras misiones es que gane entre el 26 % y el 46 %.

| Héroes | Guardia de la cripta | Vida de Eliza | Gana | Partidas |
|---|---|---|---|---|
| 2 | Eliza sola | 8 (su ficha daría 14) | 19 % | 165 |
| 3 | un reanimado y un moldeador | 17 | 36 % | 109 |
| 4 | dos y dos, como estaba | 20 | 29 % | 133 |

- Con Alric en el turno 2 y dos o tres héroes, Tyrus se pierde de media entre las rondas 11 y 16, casi sin haber buscado; con cuatro ganan el 22 % (60 partidas).
- Con dos héroes no se nota: retrasar más a Alric, darle menos vida, vaciar la planta de arriba, quitar cofres ni empezar con más monjes. Sí se nota la vida de Eliza (del 10 % al 20 %).
- Mide a una máquina que no se coordina; falta que la jueguen personas.
