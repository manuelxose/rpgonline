# Bestiario: las 29 referencias y la ampliación

Dos hitos comparten este documento:

- **Inventario original:** 29 referencias (la 30 sigue pendiente de confirmar, ver `docs/art/bestiary/README.md`).
- **Ampliación:** 40 criaturas (`MON-001` a `MON-040`) y 7 jefes (`BOSS-001` a `BOSS-007`), todas de concepto propio.

Las fichas, una por figura, con láminas, medidas y estado, están en [`docs/art/bestiary/README.md`](art/bestiary/README.md). Se generan con `npx tsx tools/bestiary-manifest.ts`.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Datos de la ampliación (vida, dados, cartas, textos en español e inglés) | `packages/game-core/src/content/beasts.ts` |
| Reglas de sus acciones, marcas, rasgos y fases | `packages/game-core/src/beasts.ts` |
| Encuentros compuestos según el lugar | `packages/game-core/src/encounter.ts` |
| Pruebas y simulación de equilibrio | `packages/game-core/src/beasts.spec.ts`, `packages/game-core/src/tools/beasts.ts` |
| Huellas y catálogo de figuras | `apps/web/src/app/render/art/bestiary.ts` |
| Escultura, rig, clips y horneado | `art/scripts/bestiary/` |

## Auditoría de duplicados

No se ha borrado ni sustituido ningún enemigo. Estas son las parejas que podían confundirse y lo que las separa:

| Nueva | Parecida a | Qué cambia |
|---|---|---|
| Cenizón de Fragua | Deshollinador, Escoria Viva | Tres patas y una casilla; marca el suelo, no trepa ni funde armaduras |
| Tirador de Osario | Arquero de Tumba, Osario | El arco es su propia clavícula; apunta un turno antes y deja restos al caer |
| Tejedora de la Marisma | Araña del Velo, Zancuda de Cría | Lleva el juncal encima; pone cieno, no envuelve ni pare crías |
| Adivina de Hollín | Cultista de Ceniza, Ulvane | Apoya: deja que un aliado repita un dado; no maldice |
| Bóveda Ambulante | Osario, Bruto de Cripta | 2×2 de piedra; recibe el daño de un vecino |
| Ciervo de las Campanas | Gólem de Campana | Cuadrúpedo rápido que presta movimiento |
| Desollador de Raíces, Viuda de la Cantera | Morvane, raíces de ceniza | Tronco animal y jefa de cantera; su raíz se corta para limpiar el suelo |
| Colmillo de Cenagal | Madre del Lodazal | Lagarto que señala una presa; no agarra |
| Salteador del Diezmo | Arquero goblin | Humano con ballesta que se releva con otro |
| Custodio de la Cantera | Bruto de Cripta | Bloque que da cobertura a los suyos |

## Cómo se ha llevado el documento a este motor

- **Dados.** Azul es marfil y siempre se tira. Rojo es carmesí. Verde y amarillo pasan a ámbar, porque el juego tiene tres dados de ataque y no cuatro. Marrón es ceniza y gris es acero.
- **Escudo.** Es el estado Escudado 1, que dura 2 rondas o hasta absorber un golpe.
- **Movimiento prestado o perdido.** El prestado sirve para una sola activación. El perdido resta 1 al empezar el turno siguiente del héroe.
- **Marcas en el suelo.** Cada una tiene dueño, casillas y ronda de caducidad. Una figura la sufre una sola vez aunque pise varias casillas. Nunca se ponen en una salida, sobre un objeto, ni en un foso o lava. Si el dueño cae, se retiran.
- **Golpes anunciados.** Resolverlos ocupa el turno entero de la criatura, así que apartarse siempre sirve de algo.
- **Dos acciones (§15 del reglamento).** Quien golpea sin moverse gasta la otra acción en su carta. Quien se mueve para golpear, no.
- **Disipar.** A los monstruos no les hacen daño sus propias marcas, así que disipar una zona les quita Ardiendo u otro estado malo.
- **Romper estructuras.** Una acción rompe un barril, unas zarzas o un derrumbe. Las paredes no se rompen.
- **Esclusa.** El tritón solo mueve la palanca en los mapas que ya tienen esclusa.
- **Jefes.** Cambian al 50 % de vida, sin curarse ni llamar refuerzos. Vida ×1,25 con 3 héroes y ×1,5 con 4, redondeando hacia arriba. La línea del 25 % es solo narrativa.
- **Capitanes.** Son la misma figura a ×1,15 con peana granate y ascuas, como en el resto del juego.

## Encuentros según el lugar

`MapDef.muster = { biome, at, radius? }` reúne el grupo al empezar la partida. En el creador de mundos es la herramienta **Grupo según el lugar**.

1. Se gasta un presupuesto de amenaza de 8, 11 o 14 puntos para 2, 3 o 4 héroes. Es un techo, nunca una meta.
2. Primero alguien que aguante delante, después alguien que apoye o dispare, y luego lo que quepa: como mucho tres familias y un capitán.
3. Cada figura se coloca con su bloque entero en suelo libre, la más grande primero. Si no cabe, no entra.
4. La misma semilla da siempre el mismo grupo.

`mission.destroy: '*'` da la victoria al derrotar a todos.

## Equilibrio

Simulado con el bot en una arena con agua, desnivel, brasero, barriles y muros, con semillas fijas (`npx tsx packages/game-core/src/tools/beasts.ts balance 20`). El desgaste es el daño que sufre el grupo sobre su vida total. El bot conoce las marcas del suelo y se aparta de ellas; no planea en equipo como una mesa de personas, así que sirve para comparar, no como predicción.

| Acto | Héroes | Victorias | Rondas | Desgaste | Caídas por partida |
|---|---|---|---|---|---|
| I | 2 | 99 % | 4,4 | 80 % | 1,55 |
| I | 3 | 100 % | 3,3 | 50 % | 1,08 |
| I | 4 | 100 % | 3,2 | 43 % | 0,82 |
| II | 2 | 100 % | 5,1 | 115 % | 2,75 |
| II | 3 | 100 % | 3,8 | 70 % | 1,78 |
| II | 4 | 100 % | 3,2 | 51 % | 1,04 |

Combates que el juego ya tenía, con cuatro héroes y en la misma arena, para comparar:

| Grupo | Desgaste, acto I | Desgaste, acto II |
|---|---|---|
| Tres Guardias Huecos y dos Cultistas | 56 % | 99 % |
| Cuatro Sabuesos y un Barghest | 29 % | 81 % |
| Dos Brutos y dos Arqueros de Tumba | 60 % | 117 % |
| Cuatro Arqueros Goblin y dos Barghest | 31 % | 52 % |

Jefes solos, 24 partidas por casilla (desgaste con 2 / 3 / 4 héroes; todas ganadas):

| Jefe | 2 héroes | 3 héroes | 4 héroes | Rondas |
|---|---|---|---|---|
| Guardiana de los Contrapesos | 62 % | 26 % | 13 % | 4,0 / 3,5 / 2,9 |
| Cartógrafo Ciego | 37 % | 29 % | 21 % | 3,4 / 3,2 / 3,0 |
| Madre de los Faroles | 38 % | 33 % | 17 % | 3,5 / 3,6 / 3,2 |
| Juramento de Cobre | 56 % | 43 % | 24 % | 3,6 / 3,7 / 3,2 |
| Boca de la Esclusa | 91 % | 45 % | 26 % | 6,5 / 4,7 / 3,5 |
| Viuda de la Cantera | 50 % | 36 % | 27 % | 4,1 / 3,9 / 3,4 |
| Alquimista de la Sal Negra | 46 % | 41 % | 25 % | 3,3 / 3,5 / 3,1 |

Dos conclusiones: con dos héroes el acto II es duro (el grupo pierde de media más que toda su vida y se sostiene curando y levantando), y los jefes solos son blandos para cuatro héroes, así que en una misión deben ir acompañados.

La vida, la defensa y los costes de amenaza son los del documento. Los dados de poder no: con los suyos los combates no desgastaban a nadie, y se añadió uno por criatura (dos a las que cuestan 5 o más y a los jefes), otro a los capitanes y otro en el acto II.

## Comprobaciones

Cifras del 23 de diciembre de 2026, con `main` ya unida (dados, El Puente de Raíces, llegada de los héroes).

| Qué | Cómo | Resultado |
|---|---|---|
| Reglas de las 47 | `beasts.spec.ts`: habilidades y cartas, marcas en el suelo, jefes y fases, grupos según el lugar, misma semilla = misma pelea, partidas guardadas | 24 de 24 |
| Reglas del juego completo | `pnpm --filter @aoth/game-core exec vitest run --no-file-parallelism` | 438 de 438 |
| Sala multijugador | `room.spec.ts`: los dos jugadores reciben el mismo combate con sus marcas en el suelo, y al reiniciar la misión no queda ninguna | 15 de 15 |
| Figuras: archivos, esqueleto, acciones, retratos y presupuesto | `bestiary.spec.ts` | 149 de 149 |
| Efecto visual de cada acción (la forma sale de su regla, el color de su ficha) | `effects.spec.ts` | 5 de 5 |
| Cliente completo | `cd apps/web && npx vitest run --no-file-parallelism` | 267 de 267 |
| Editor: «Grupo según el lugar» | `e2e/editor.spec.ts`, en el navegador | pasa |
| Cada figura en una partida real | `art/scripts/bestiary-capture.mjs` → `docs/art/bestiary/<id>/game.webp` y `metrics.json` | ver `docs/art/bestiary/README.md` |

Límites conocidos: las salas en línea siempre juegan la cripta por defecto, así que allí la ampliación solo se ha comprobado inyectando el estado en la prueba; y los grupos según el lugar se colocan con el editor, ninguna misión publicada los usa todavía.
