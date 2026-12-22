# Encuentros del Capítulo I

Cinco encuentros: la cripta, que ya existe, y cuatro escaramuzas. **Ninguna partida juega las cuatro:** lo normal es una o dos antes de la cripta y, si se pierde, una después.

| Id | Nombre | Tipo | Obligatorio | Mecánica del motor | Mapa |
|---|---|---|---|---|---|
| `c1_e1` | La Cuesta de la Puerta | Huida | No | `summit` + reloj `round` | **[hay·mapa]** |
| `c1_e2` | Los perros vuelven | Defensa | No | `ward` + `survive` + `waves` | **[hay·mapa]** |
| `c1_e3` | La galería del Siete | Rescate | No | `prisoners` + reloj `round` | **[hay·mapa]** |
| `crypt` | La Cripta de las Cenizas | Heraldo | Sí | sellos + jefe + reloj `round` | **[hay]** `crypt.ts` |
| `c1_e4` | Las tres calles | Escolta | Solo si se pierde | `escort` + reloj `round` | **[hay·mapa]** |

## Reglas comunes

- **Dificultad.** Tamaños de grupo por número de héroes, de `units.ts`. Nivel de campaña 0: sin clase todavía. Las cifras de esta página son el punto de partida; se ajustan con `pnpm simulate` cuando existan los mapas. **No están simuladas.**
- **Escaramuza.** Cada misión resuelta da hoy 1 XP a los héroes y otro al Hueco. Cuatro encuentros extra romperían la progresión, así que las cuatro llevan `skirmish: true`: sin XP, sin oro por rescatado, sin compra de Presagios, sin cartas de botín y **sin campamento ni tienda al acabar**: hoy toda misión resuelta lleva a los dos **[falta]**.
- **Combinaciones.** Las mecánicas existen por separado. `summit` con reloj y `prisoners` con reloj no se usan juntas en ninguna misión actual: hay que probarlas al hacer el mapa.
- **Heridas.** Las de las escenas (`wound`) se aplican a la siguiente misión; resolver una misión borra las anteriores, como hoy.
- **Provisional sin mapa [hay].** Hasta que exista el tablero, el nodo del encuentro es una página que resuelve en victoria: costosa en `c1_e1` y `c1_e2`, completa en `c1_e3` y `c1_e4`. Las ramas de derrota de las escaramuzas quedan entonces fuera de juego; la cripta conserva las suyas.

### Grados de resultado

El motor solo distingue `heroes` y `hollow`. El libro ya guarda el informe de cada misión (rondas, bajas y vida de los héroes); falta la condición que lo lea, y añadir al informe la vida del PNJ y los mineros fuera **[falta]**.

| Grado | `c1_e1` | `c1_e2` | `c1_e3` | `crypt` | `c1_e4` |
|---|---|---|---|---|---|
| **Completa** | Los cuatro en la puerta, nadie derribado | Tiso con la mitad de la vida o más y nadie derribado | 3 fuera y ningún minero muerto | Nadie derribado al final y ≤ 13 rondas | El carro sale con 6 de vida o más |
| **Costosa** | Gana con alguien derribado | Cualquier otra victoria | 3 fuera y un minero muerto | Cualquier otra victoria | — |
| **Parcial** | — | — | El Hueco gana, pero hay 2 fuera | — | El carro sale con menos de 6 |
| **Retirada** | — | — | — | Todos los que están en pie salen por la entrada **[falta]** | — |
| **Derrota** | Reloj o cuatro derribados | Cae Tiso o los cuatro | El Hueco gana con menos de 2 fuera | Reloj o los cuatro | Cae el carro, reloj o los cuatro |

Sin grados, `heroes` equivale a *completa* y `hollow` a *derrota*. En la cripta, sin grados, `crypt_won` lleva directamente al desenlace del plan.

**No todas las casillas existen a propósito.** Una huida parcial no significa nada: o cruzan o no.

---

## `c1_e1` — La Cuesta de la Puerta

| | |
|---|---|
| **Justificación** | El portero cierra al anochecer. Los perros están entre el grupo y la puerta, y no van contra el grupo: van a casa |
| **Lugar** | Ladera de pinos con nieve sucia, de noroeste a sureste. Los troncos dan cobertura |
| **Enemigos** | Sabueso de Ceniza: 3 + 2 capitanes |
| **Motivación** | Llegar a la puerta. Muerden a quien les corta el paso |
| **Dificultad** | Baja. Se puede ganar sin matar |
| **IA** | *Manada* normal. Regla propia **[falta]**: un sabueso no elige como objetivo a un héroe que no se haya movido en su último turno, salvo que lo tenga delante en su camino a `Z` |
| **Colocación** | Escalonados en el centro, nunca adyacentes al inicio. Dos cerca de la salida para que correr en línea recta no baste |
| **Peligros** | Maleza (obstáculo). Niebla baja, solo visual |
| **Objetivo** | Que todos los héroes en pie estén en `Z` antes del final de la ronda 6 |
| **Opcional** | *Ni uno:* no derribar a ningún sabueso. Da `hound_truth` **[falta]** |
| **Mecánica** | La puerta baja un tramo por ronda, a la vista |
| **Refuerzos** | Ronda 3: un sabueso por `r`, dentro del tamaño del grupo |
| **Alternativas** | `c1_ridge › still`: sin combate |
| **Victoria** | `hounds_thinned`: en `c1_e2` la primera oleada trae un sabueso menos |
| **Derrota** | Tapia del mercado, Garrán, heridas, `late_arrival` |
| **Recompensa** | Ninguna en oro. Tiempo |
| **Progresión** | Enseña a mover, la fatiga por correr y que matar no siempre es el objetivo |

```mapa c1_e1 La Cuesta de la Puerta
########################
#EE....P...,....P....r.#
#EE..,....P......,.....#
#..P....2......P....P..#
#....P.....g.......,...#
#.,......g....P........#
####..P........,..P..###
#....,...g....g....3...#
#.P.....P...,....P..g..#
#...4......P.......==ZZ#
#r....,........P...==ZZ#
########################
```

---

## `c1_e2` — Los perros vuelven

| | |
|---|---|
| **Justificación** | La campana ha llamado a relevo y los perros han entendido «a casa». Si no se les abre, rascan; donde rascan, arde |
| **Lugar** | Plaza del Fuero: fuente en el centro, cuatro manzanas de casas, cuatro bocacalles |
| **Enemigos** | Oleadas de Sabueso de Ceniza, hasta 3 + 2 a la vez |
| **Motivación** | Cada uno quiere llegar a su puerta. Los que ya no tienen casa van a Tiso |
| **Dificultad** | Media. La más larga de las escaramuzas |
| **IA** | Normal, con preferencia por el PNJ protegido si está a su alcance |
| **Colocación** | Tablero vacío al empezar; entran por `r`. Héroes en rombo alrededor de Tiso |
| **Peligros** | Fuego en las jambas, solo visual en la primera versión |
| **Objetivo** | Tiso (`n`) sigue en pie al amanecer: 7 rondas |
| **Opcional** | *Los nombres:* un héroe adyacente a Tiso gasta una acción (prueba de Instinto) y Tiso llama a un sabueso, que se tumba y sale del tablero. Una vez por ronda **[falta]** |
| **Mecánica** | `survive`: el reloj gana para los héroes |
| **Refuerzos** | Inicio de cada turno del Hueco: un sabueso por cada `r` menos una, que va rotando. Con `market` se cierran las bocacalles del este; con `streets`, las del oeste. Quedan dos `r` y llegan más juntos. Con `hounds_thinned`, uno menos en la primera |
| **Alternativas** | `c1_square › open` con `hound_truth`: sin combate |
| **Victoria** | Decisión sobre Migas. Mercado o calles a salvo, según lo elegido |
| **Derrota** | Tiso se va con los perros (`tiso_gone`) y con él se va el fuego: lo que se defendía sigue en pie (`market_saved` o `streets_saved`). Nadie muere a la vista |
| **Recompensa** | Ninguna inmediata. Con `market_saved`, Garrán abre de noche con más género |
| **Progresión** | Enseña a proteger, Levantarse y Reanimar |

*Dato nuevo:* Tiso como figura `npc` (vida 8, velocidad 0, defensa Ceniza), sobre el modelo provisional de `townsfolk`.

```mapa c1_e2 Los perros vuelven
####################
#r.......2........r#
#..................#
#..###..,....###...#
#..###.......###...#
#.......FFF........#
#.......FFF..3.....#
#...........E......#
#..4...E.n.E.......#
#......E...........#
#..###.......###...#
#..###..,....###...#
#r.......,........r#
####################
```

---

## `c1_e3` — La galería del Siete

| | |
|---|---|
| **Justificación** | El temblor ha encerrado a cuatro. El agua trae a los ahogados de otra veta, que también quieren sacar a alguien |
| **Lugar** | Tres cámaras unidas por puertas; canales con tablones; entrada arriba a la izquierda |
| **Enemigos** | Ahogado: 3 + 1 |
| **Motivación** | Rescatar. Agarran y arrastran hacia el agua porque creen que la salida está allí |
| **Dificultad** | Media-alta por tiempo, no por fuerza |
| **IA** | Prefiere el objetivo que esté más cerca del agua, sea héroe o minero |
| **Colocación** | Un ahogado por canal. Ninguno entre el inicio y el primer minero |
| **Peligros** | Agua (cuesta 2; a ellos no). Cada tres rondas sube: una fila de suelo junto al agua pasa a ser agua **[falta]**; sin ello, solo el reloj |
| **Objetivo** | Sacar por `Z` a 3 de 4 mineros (`needed: 3`) antes del final de la ronda 10. Al salir el tercero la misión acaba y el cuarto sale detrás |
| **Opcional** | Que no muera ninguno |
| **Mecánica** | Liberar: prueba de Fuerza. El minero libre sigue a quien lo liberó |
| **Refuerzos** | Ronda 5 y ronda 8: un ahogado por `r` |
| **Alternativas** | *Puntal:* un guerrero sostiene la puerta central y no actúa mientras tanto; a cambio, los liberados mueven 1 más **[falta]** |
| **Victoria** | Noa a salvo, la Cuadrilla ofrece pólvora. Costosa: Elías no sale |
| **Derrota** | Con 2 fuera (parcial), la Cuadrilla ayuda y Noa se pierde. Con menos, además, guarda rencor y no se puede sellar |
| **Recompensa** | 75 en victoria y 50 en parcial, que da la escena. `skirmish` anula el pago de 25 por rescatado que hoy hace el motor al resolver la misión; si no, se cobraría dos veces |
| **Progresión** | Enseña pruebas de atributo y reparto de tareas |

**Quién es quién.** En el tablero los cuatro son «Minero», sin nombre. Lo reciben **al salir por `Z`**, por orden: Rufo, la Chata y Elías; Noa sale detrás, la última. Si alguno ha muerto en el tablero, el que falta es Elías y la tercera en salir es Noa. Al liberarlos, la voz es la misma para todos (`bk_mine.free`). Así el texto cuadra siempre.

```mapa c1_e3 La galería del Siete
######################
#ZZ.E..#....~~..#...n#
#ZZ.E..D..2.~~..D....#
#...E..#....==..#..,.#
#...E..####.~~.##....#
####D####.....,##.g..#
#......#..g......D...#
#.,..3.D.....~~~.#####
#......#..,..~~~.....#
###.####.....===..n..#
#....,.#..g..~~~.....#
#.n....D.....~~~..4.r#
#....r.#..,.........n#
######################
```

---

## `crypt` — La Cripta de las Cenizas

Misión existente. No cambia ni una celda ni un monstruo. Lo que sigue es **por qué** es así y qué añade el capítulo.

| | |
|---|---|
| **Justificación** | Varkhul guarda la puerta. Los forasteros son relevo o son intrusos, y tienen que decir cuál |
| **Lugar** | Cinco salas; los sellos son los cerrojos de la guardia, no altares de un culto |
| **Enemigos** | Guardia Hueco, Arquero de Tumba, Cultista, Bruto, Varkhul |
| **Motivación** | Cumplir el turno. Los cultistas hacen sitio |
| **Dificultad** | La actual (media de 13,5 rondas sobre 16, según `MISIONES.md`) |
| **IA** | La actual. El guardia número cuarenta y tres (Hernán) no ataca hasta que lo atacan **[falta]** |
| **Colocación** | La actual |
| **Peligros** | Agua, trampa, cofre trampa, Erupción de ceniza |
| **Objetivo** | Dos sellos, abrir la reja, derrotar a Varkhul |
| **Opcional** | *Dejad el nombre:* con `plan_relief`, una vez por partida, un héroe adyacente a Varkhul gasta una acción y supera Voluntad: Varkhul pierde su próxima activación **[falta]** |
| **Mecánica** | Con `rope_answered`, la campana suena en las rondas 4, 8 y 12: es Anselmo que avisa. En esas rondas, los guardias fuera de la sala del trono miran a la escalera y no se activan si no tienen un héroe a 3 casillas o menos **[falta]** |
| **Refuerzos** | Los actuales: los invoca Varkhul |
| **Alternativas** | Retirarse por la escalera **[falta]** |
| **Victoria** | Cinco cierres distintos según plan y grado |
| **Derrota** | Humo, tres calles y una noche nueva |
| **Recompensa** | 25 de oro por héroe y 1 XP. Botín actual |
| **Progresión** | Elección de clase a la entrada **[hay]** |

| Lo que llega de antes | Efecto en la cripta |
|---|---|
| `stair_scouted` | La Entrada y la Sala de Sepelios empiezan reveladas **[falta]** |
| `rope_answered` | Tres rondas de guardias distraídos **[falta]** |
| `rope_cut` | Nada los distrae |
| `plan_relief` | Acción «Dejad el nombre» **[falta]** |
| `plan_truth` | Dos pociones y las voces de arriba durante las tres primeras rondas |
| `plan_seal` | Una poción |

Todas son ventajas: sin ellas la misión es exactamente la de hoy, así que ninguna rama la hace imposible.

---

## `c1_e4` — Las tres calles

| | |
|---|---|
| **Justificación** | El humo ha subido y con él la guardia vieja, que va puerta por puerta buscando relevo. Garrán pone el carro |
| **Lugar** | Calle con cinco casas y un patio. El camino `=` va de oeste a este, a la calle Mayor. El carro empieza a mitad de calle, con el frente en (12, 5) y a **nueve casillas** de la salida |
| **Enemigos** | Guardia Hueco: 4 + 1. Con `crypt_retreat`, dos menos |
| **Motivación** | Que alguien les abra. No atacan una puerta; atacan a quien se lo impide |
| **Dificultad** | Media. Se juega con las heridas de la cripta: por eso el carro no exige matar |
| **IA** | Normal. Prefiere bloquear el camino antes que perseguir |
| **Colocación** | Los héroes, junto al carro. Dos guardias por delante, en la calle, y tres en patios (`r`) |
| **Peligros** | Humo: cada ronda avanza una columna desde el oeste. Terminar el turno en él causa 1 de fatiga **[falta]**; sin ello, el reloj |
| **Objetivo** | Que el carro llegue a `Z` antes del final de la ronda 12. Las casillas de vecinos (`o`) dan algo por parar |
| **Opcional** | *Llamad vosotros:* cada `o` visitada sube vecinos al carro. Suma al recuento de la escena **[falta]** |
| **Mecánica** | `escort`: al final de cada ronda el carro avanza una casilla por `=`, salvo que tenga un monstruo al lado o a alguien delante. Con 12 rondas y 9 casillas, puede pararse tres veces |
| **Refuerzos** | Desde la ronda 3, un guardia por `r` libre cada dos rondas, dentro del tamaño del grupo |
| **Alternativas** | Con `plan_seal` no se juega. Con `town_knows` o `streets_saved`, 2 rondas más **[falta]** |
| **Victoria** | Completa: sesenta y uno. Parcial: cuarenta y ocho, y se sabe de qué calle faltan |
| **Derrota** | La fila. `streets_lost` |
| **Recompensa** | 50 de oro de una colecta, solo en la completa |
| **Progresión** | La campaña sigue con cualquier resultado |

*Dato:* el carro usa `brasal_cart` (vida 12, defensa Acero).

```mapa c1_e4 Las tres calles
########################
#2..#.o.#..#.o.#...#.r.#
#...#...#..#...#...#...#
#...##D##..##D##...##D##
#..,......EE....g,.....#
#====================ZZ#
#====================ZZ#
#.....,...EE.3..g..,...#
##D##..##D##...##D##...#
#...#..#.o.#...#...#.r.#
#.r.#..#...#...#.o.#.4.#
########################
```
