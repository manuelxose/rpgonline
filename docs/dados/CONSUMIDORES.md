# Dados: matriz de consumidores

Todo lo que lee, tira o muestra un dado, buscado por los seis identificadores y por cada función del catálogo ([dice.ts](../../packages/game-core/src/dice.ts)). «Sin cambio» quiere decir que el identificador de ASHES sigue siendo el correcto porque `rollDice` y `diceOf` aplican el perfil después.

| Consumidor | Ruta | Antes | Ahora | Prueba |
|---|---|---|---|---|
| Armas, habilidades y clases | `content/abilities.ts` (83 reservas) | `DieType` | Sin cambio | `core.spec`, `dice.spec` |
| Héroes, monstruos y jefes | `content/units.ts`, `stats.ts` | `DieType` | Sin cambio: mejora de capitán, acto II y rasgos suman dados de ASHES antes del perfil | `core.spec`, `hollow.spec` |
| Armaduras, objetos y tienda | `content/items.ts` | No nombran dados: suman 1 dado por modificador en `stats.ts` | Sin cambio | `core.spec` |
| Reliquias | `content/relics.ts` | `DieType` | Sin cambio | `hollow.spec` |
| Presagios | `content/omens.ts`, `omens.ts` | «repite el marfil» comparaba el identificador | `isAttackDie`: cualquier dado de ataque | `dice.spec` (Duda, Rencor) |
| Ataque y defensa | `engine.ts` `resolveAttack` | `rollDice` | Igual, con perfil y repeticiones en el desglose | `dice.spec`, `room.spec` |
| Segunda lectura (Sabeth) | `engine.ts` | Repetía sin dejar rastro | `rerollDie` y `breakdown.rerolls` | `dice.spec` |
| Curación y apoyo | `engine.ts` | `rollDice` | Sin cambio; se ve en la bandeja | `core.spec` |
| Levantarse y Reanimar | `engine.ts` `rise` | 2 carmesí, solo en la Crónica | Mismos dados; el suceso `revived` los lleva y se ven en la bandeja y el panel | `dice.spec`, `presenter.spec`, e2e |
| Pruebas de atributo | `engine.ts` `attributeTest` | acero + obsidiana, solo en la Crónica | Mismos dados; el suceso nuevo `test` los lleva y se ven en la bandeja y el panel | `rules.spec`, `dice.spec`, `presenter.spec`, e2e |
| Reflujo del Scriptorium | `engine.ts` `refluxStep` | carmesí | Sin cambio: se narra, no se ve en la bandeja. **Con el rojo no puede fallar** (P6) | · |
| IA de monstruos | `ai.ts` | `expectedDamage` | Igual en la campaña; `attackOdds` en el perfil experimental | `dice.spec` (5 casos) |
| Jugador automático | `bot.ts` | `expectedDamage` | Igual que la IA | huellas de 8 partidas |
| Director de la demostración | `director.ts` | Mira si una carta tiene dados | Sin cambio | `demo.spec` |
| Partidas guardadas | `engine.ts` `migrateState` | · | Sin campo: campaña. Perfil desconocido: se borra | `dice.spec` |
| Servidor | `crypt-room.ts` | · | `AOTH_DICE`, solo en depuración | `room.spec` |
| Información oculta | `redact.ts` | Oculta el estado del generador | Igual; la prueba de una figura que no se ve tampoco se envía | `room.spec`, `dice.spec` |
| Bandeja | `render/dice-tray.ts`, `dice-orient.ts`, `dice-models.ts` | Cara = lado del cubo | `sideOf`, modelos, repeticiones, 2D | `dice-orient`, `dice-models`, `dice.spec` (e2e) |
| Tirada a mano | `game/presenter.ts` `hand`, `dice-tray.ts` `hold`, `ui/game.ts` `throwsFor` | Se lanzaban solos | Los dados de los héroes propios esperan al clic (o Espacio/Intro); un área se lanza una vez. Solos: enemigos, héroes de otros, demostración y «Omitir animación» | `presenter.spec`, `dice.spec` (e2e) |
| Crónica | `game/presenter.ts` | Contaba el daño antes de que los dados se parasen | Cada línea sale cuando se ha visto lo que cuenta | `presenter.spec`, e2e |
| Desglose del ataque | `ui/game.html` | «cara 4» | Símbolos de la cara (`ui/die.ts`), motivo del daño cero | `presenter.spec`, e2e |
| Reservas en la mesa | `ui/game.ts`, `ui/monster-card.ts` | `DieType` | `diceOf` con el perfil de la partida | e2e |
| Ficha de héroe y elección de grupo | `ui/hero-sheet.ts`, `ui/roster.ts` | `DieType` | Sin cambio: se ven antes de crear la partida, siempre con reglas de campaña | · |
| Cómo se juega | `ui/panels.ts` | `DICE` | Igual, con el texto de cara compartido (`ui/die.ts`) | · |
| Estudio de arte | `ui/studio.ts` | `DICE` | Sin cambio | `art.spec` |
| Editor de mapas | `ui/editor.ts` | No usa dados: coloca unidades | · | `editor.spec` |
| Libro y narración | `ui/book`, `content/*book*` | No tiran dados | · | `book.spec` |

Carencia: las descripciones de cartas, objetos y reliquias dicen «+1 dado carmesí» también en el perfil experimental, porque el texto es de la campaña.
