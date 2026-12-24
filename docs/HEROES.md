# Héroes de la compañía

Veintiún héroes. Kael, Sylra, Eldric y Maelis son los originales; Dorrin, Silvia, Íñigo, Manveth y Martiño se sumaron sin ficha de origen. Los otros doce adaptan las doce fichas fotografiadas que se entregaron.

De las fichas se toman **solo números y mecánicas** (regla de [REGLAMENTO §0](REGLAMENTO.md)). El nombre, el título, la historia, el retrato y el texto de las cartas son de este mundo. Los datos están en `packages/game-core/src/content/units.ts` y `abilities.ts`.

## Fichas de origen

| Héroe | Arquetipo | Ficha de origen | Vel / Vida / Aliento | Defensa | Fue / Sab / Vol / Ins |
|---|---|---|---|---|---|
| Orsen | Sanador | Avric | 4 / 12 / 4 | Acero ¹ | 2 / 3 / 4 / 2 |
| Runa | Sanadora | Ashrian | 5 / 10 / 4 | Acero | 2 / 2 / 3 / 4 |
| Aldous | Sanador | Rendiel | 5 / 10 / 4 | Acero | 2 / 3 / 5 / 1 |
| Ismere | Maga | Leoric | 4 / 8 / 5 | Acero | 1 / 5 / 2 / 3 |
| Vesna | Maga | Ravaella | 4 / 8 / 5 | Obsidiana | 1 / 4 / 2 / 4 |
| Sabeth | Maga | Viuda Tarha | 4 / 10 / 4 | Acero | 2 / 4 / 3 / 2 |
| Nilo | Explorador | Tumbo | 4 / 8 / 5 | Acero | 1 / 2 / 3 / 5 |
| Liss | Exploradora | Jain | 5 / 8 / 5 | Acero | 2 / 3 / 2 / 4 |
| Kerra | Exploradora | Tinashi | 4 / 12 / 4 | Acero | 3 / 2 / 3 / 3 |
| Torvald | Guerrero | Grisban | 3 / 14 / 4 | Acero | 5 / 2 / 3 / 1 |
| Ingrith | Guerrera | Syndrael | 4 / 12 / 4 | Acero | 4 / 3 / 2 / 2 |
| Jarek | Guerrero | Orkell | 5 / 10 / 5 | Ceniza | 4 / 1 / 2 / 4 |

¹ Un reflejo tapa el dado en la foto. Se supone acero, el más común de las fichas.

## Razas

La raza es la de la ficha de origen; no cambia ninguna regla. Los demás son humanos.

| Raza | Héroes |
|---|---|
| Enanos | Torvald, Dorrin (sin ficha de origen) |
| Elfos | Runa, Aldous, Ingrith |
| Gnomos | Nilo, Vesna |
| Orcos | Kerra, Sabeth |

## Sin ficha de origen: Manveth

Explorador, 5 de Velocidad, 10 de Vida, 4 de Aliento, Acero, y 2 / 2 / 3 / 4 en Fue / Sab / Vol / Ins. Lleva dagas gemelas y su especialización propia, *Último Parroquiano*. Son los números de una ficha media, los mismos que Aldous y Runa en Velocidad, Vida y Aliento.

## Sin ficha de origen: Martiño

Guerrero, 4 de Velocidad, 12 de Vida, 4 de Aliento, Acero, y 4 / 2 / 4 / 1 en Fue / Sab / Vol / Ins. Lleva la espada y el escudo del Umbral y su especialización propia, *Caballero Gris*. Comparte Velocidad, Vida y Aliento con Ingrith e Íñigo.

## Capacidades y proezas

La capacidad está siempre activa. La proeza se usa una vez por mazmorra.

| Héroe | Capacidad | Proeza |
|---|---|---|
| Orsen | **Letanía de guerra.** A 3 casillas o menos, una ✦ sobrante de un ataque también devuelve 1 ♥ a quien ataca. | **Campana de clemencia.** 2 dados carmesí: cada héroe a 3 casillas o menos recupera esos ♥. |
| Runa | **Ojos de cuervo.** Un monstruo común que empieza su turno junto a Runa solo tiene 1 acción. | **Bandada.** Aturde a todo el grupo de un monstruo a 3 casillas o menos. |
| Aldous | **Manos de cirujano.** Al reanimar a un compañero recupera 2 ♥ y 2 de fatiga. | **La última puntada.** Reanima a un adyacente con toda la vida y todo el Aliento. |
| Ismere | **Rescoldo.** Los monstruos a 3 casillas o menos restan 1 ♥ a cada ataque, sin bajar de 1. | **La página abierta.** Ataca a todas las figuras adyacentes, aliados incluidos. |
| Vesna | **Coraza de tormenta.** Si un dado de defensa sale en blanco, suma 1 ▲. | **Ojo de la tormenta.** Contra el próximo ataque que la hiera, +3 ▲ por cada prueba superada (Saber e Instinto). |
| Sabeth | **Segunda lectura.** Una vez por turno repite el peor dado de un ataque fallado o vacío. | **Dos nombres.** Un ataque contra dos monstruos a la vista. |
| Nilo | **Resguardo ajeno.** Junto a otro héroe suma los dados de defensa de ese compañero. | **Por la chimenea.** Desaparece y vuelve en su próximo turno a 4 casillas o menos. |
| Liss | **Calma del río.** El daño de los ataques se convierte en fatiga mientras le quede Aliento. | **Correr con el río.** Mueve hasta el doble de su Velocidad y ataca antes, durante o después. |
| Kerra | **Ímpetu.** Al matar recupera 1 de fatiga. | **Entre dos pasos.** Se coloca a 3 casillas o menos sin gastar acción. |
| Torvald | **Sacudirse el mal.** Al descansar se libra también de un estado. | **Un árbol más.** Un ataque extra, además de sus dos acciones. |
| Ingrith | **Guardia firme.** Si acaba el turno sin moverse recupera 2 de fatiga. | **Cerrar filas.** Ingrith y un héroe a 3 casillas o menos mueven su Velocidad al momento. |
| Jarek | **Paso de costado.** Cuando un monstruo lo hiere, se aparta a una casilla vecina con menos enemigos. | No tiene: su ficha no trae proeza y no se inventa ninguna. |
| Manveth | **Carcajada.** Una vez por ronda, cuando un héroe a 3 casillas o menos falla un ataque (él incluido), ese héroe recupera 1 de fatiga. | **Última ronda.** Cada héroe a 3 casillas o menos, él incluido, recupera 2 de fatiga. |
| Martiño | **Deuda de capitán.** Cuando otro héroe cae a 3 casillas o menos, recupera 3 ♥ y 2 de fatiga. | **Hasta el último.** Ataca con su arma a cada enemigo adyacente, con +1 de daño por cada uno. |

## Supuestos

- **Cartas y equipo inicial.** Las fichas no los traen. Cada héroe lleva las de su especialización, elegida para que encaje con su capacidad: [matriz](especializaciones/MATRIZ.md).
- **Capacidades opcionales.** Donde la ficha dice «puedes», el motor aplica la opción que favorece al héroe. *Calma del río* convierte siempre daño en fatiga; *Paso de costado* solo se mueve si alguna casilla vecina tiene menos enemigos cerca.
- **«Una acción»** en *Ojos de cuervo* significa que el monstruo pierde una de las dos de ese turno. No afecta a élites ni a jefes.
- **Composición del grupo.** De uno a cuatro héroes, sin repetir, con un máximo de dos por arquetipo. En las salas y en la campaña el grupo se completa hasta cuatro con `fillParty`. En una partida suelta local juegan solo los elegidos, y los grupos de monstruos no bajan del tamaño para dos.
