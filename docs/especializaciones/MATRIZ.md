# Matriz de especializaciones

Fuente de datos: `packages/game-core/src/content/classes.ts` (especializaciones, mazos, `SPEC_OF`, clases retiradas), `spec-cards.ts` (cartas), `items.ts` (equipo) y `zones.ts` (marcas de tablero). Este documento explica las decisiones; si hay diferencia, mandan los datos.

- Nombre, título, retrato, modelo, historia, atributos, salud, capacidad innata y hazaña heroica de los 21 héroes **no cambian**. Solo se sustituye el conjunto de cartas.
- *Retiradas*: cartas que el héroe tenía en su definición y ya no tiene. *Conservadas*: carta de arma y hazaña. Las cartas retiradas siguen existiendo en `abilities.ts` porque las usan mazos, protegidos, monstruos o partidas guardadas.
- En campaña cada héroe elige entre las tres de su arquetipo (la suya, primera). Dos del grupo no pueden repetir, igual que antes.

## Héroes no protegidos

| Héroe | Arquetipo | Especialización propia | Por qué | Equipo inicial | Retiradas | Conservadas |
|---|---|---|---|---|---|---|
| Kael | guerrero | Bastión del Hierro (`bastion`) | Centinela con escudo de cien asedios | Espada del Umbral, Escudo del centinela | protective_stance, interception | sword_strike, shield_bash, unbreakable |
| Ingrith | guerrera | Bastión del Hierro | Guardia firme: no se mueve de su sitio | Espada del Umbral, Escudo del centinela | protective_stance, challenge | sword_strike, shield_bash, hold_the_line |
| Jarek | guerrero | Segador de la Guardia (`reaper`) | Mensajero de la muralla: ligero, se aparta y sigue | Sable y Hoja corta de la Guardia (nuevos) | brutal_cleave, whirling_axe, ram, rending_blow | ninguna carta; su capacidad Paso de costado |
| Torvald | guerrero | Quebrantador (`breaker`) | Leñador de hacha doble | Hacha de doble filo | whirling_axe, rending_blow, challenge | brutal_cleave, one_more_tree |
| Eldric | mago | Artífice de Sellos (`sealwright`) | Estudia y prepara antes de actuar | Báculo de las Brasas | fireball, frost_nova, teleport | arcane_bolt, arcane_cataclysm |
| Sabeth | maga | Custodio de las Cenizas (`ashkeeper`) | Sus muertos de la turba le contestan | Vara de escarcha, Relicario de ceniza (nuevo) | ice_shard, frost_nova, glacial_prison | frost_bolt, two_names |
| Vesna | maga | Geómetra del Velo (`veilwright`) | La tormenta como espacio que se dobla | Vara de tormenta, Orbe del Velo (nuevo) | kindle, frost_nova, teleport | storm_lash, eye_of_storm |
| Ismere | maga | Geómetra del Velo | Lee páginas que abren sitios | Báculo de las Brasas, Orbe del Velo | fireball, ice_shard, teleport | arcane_bolt, open_page |
| Sylra | exploradora | Vigía del Umbral (`watcher`) | Rastreadora y arquera | Arco de Velmorra | double_shot, disengage, detect_trap | precise_shot, rain_of_arrows |
| Liss | exploradora | Vigía del Umbral | Arquera de río, controla el paso | Arco de Velmorra | double_shot, pinning_arrow, disengage | precise_shot, river_run |
| Kerra | exploradora | Tejedor de Penumbras (`gloomweaver`) | Asalta entre un paso y otro | Hachuela del camino, Cristal de humo (nuevo) | throwing_knives, venom_blade, disengage | hatchet_chop, between_steps |
| Nilo | explorador | Buscavetas (`veinseeker`) | Chico de las chimeneas: manos y herramientas | Dagas gemelas, Herramientas de veta (nuevo) | throwing_knives, disengage, detect_trap | dagger_flurry, vanish |
| Runa | sanadora | Mediador del Rescoldo (`embermediator`) | Pastora de cuervos, habla con lo que ronda | Cayado de los cuervos, Relicario de piedra (nuevo) | mending_prayer, purification, blessing | crook_sweep, murder_of_crows |
| Maelis | sanadora | Guardaluz (`lightwarden`) | Luz del alba, protección directa | Cetro del alba, Escudo solar, Lámpara de latón (nuevo) | divine_shield, purification | sacred_strike, healing_light (carta de la reliquia), second_dawn |
| Aldous | sanador | Guardaluz | Cirujano de campo: primero que no caigan | Martillo votivo, Lámpara de latón | healing_light, purification, divine_shield | votive_smash, last_stitch |
| Orsen | sanador | Cronista del Eco (`echochronicler`) | Tocó la campana los noventa días de Halden | Maza ligera, Salterio del eco (nuevo) | healing_light, divine_shield, blessing | mace_blow, bell_of_mercy |

## Protegidos

Su definición (cartas, salud, atributos, equipo, capacidad, hazaña) queda **igual**. Cambia solo lo que se les ofrece en campaña: antes compartían las clases del arquetipo; ahora tienen una propia hecha con cartas suyas y de su oficio, más **una** carta nueva que sale de algo que ya hacen.

| Héroe | Especialización personal | Inicial (0 XP) | Mazo (1, 1, 2, 2, 3 XP) | Carta nueva y de dónde sale |
|---|---|---|---|---|
| Silvia | Mareante (`tidecaller`) | undertow | tide_break, living_water, maelstrom, storm_skin, leviathan_bite | ninguna; `storm_skin` ya era suya en la otra senda |
| Silvia | Pielmarcada (`inkbound`) | scale_skin | salt_rend, tide_break, storm_skin, maelstrom, dragon_coil | ninguna; `maelstrom` ya era suya en la otra senda |
| Dorrin | Herrero del Alba (`dawnsmith`) | healing_light | divine_shield, judgement, holy_fire, **furnace_temper**, martyr_hammer | Temple del horno: aprovecha lo que ya deja Ardiendo |
| Íñigo | Jornalero de la Siega (`sunreaper`) | challenge | whirling_axe, rending_blow, headsman_stroke, **last_sheaf**, crushing_blow | La última gavilla: premia el tajo en círculo que ya tiene |
| Manveth | Último Parroquiano (`lastcaller`) | disengage | venom_blade, detect_trap, throwing_knives, **house_round**, shadow_strike | Invita la casa: amplía su Carcajada |
| Martiño | Caballero Gris (`greyknight`) | protective_stance | challenge, interception, ram, **roll_call**, last_bastion | Pasar lista: vela por quien está a punto de caer, como Deuda de capitán |

## Solapes señalados

- Cuatro parejas comparten perfil: Kael/Ingrith, Vesna/Ismere, Sylra/Liss, Maelis/Aldous. Hay 12 perfiles y 16 héroes, así que es inevitable; los distinguen arma, capacidad y hazaña. En campaña el segundo de la pareja elige otro perfil del arquetipo.
- Los doce perfiles tienen al menos un héroe propio; no se ha inventado ningún personaje.
- Cartas antiguas que siguen en los mazos nuevos porque encajan (dos por especialización, señaladas en `classes.ts`): rending_blow, ram, interception, last_bastion, whirling_axe, headsman_stroke, fireball, inferno, ice_shard, glacial_prison, teleport, blizzard, double_shot, piercing_shot, venom_blade, shadow_strike, disengage, throwing_knives, purification, mending_prayer, divine_shield, radiant_ward, blessing. No son un segundo kit: se compran con la misma XP.

## Dependencias de cada cambio

| Se toca | Lo usan |
|---|---|
| Id de clase (8 retiradas) | libro de campaña guardado, partida guardada, partidas épicas, simulador, textos en inglés, E2E `book.spec.ts` |
| `def.abilities` | partida rápida, salas en línea, gestos (`archetypes.ts`), efectos (`effects.ts`), IA aliada |
| Equipo inicial | aspecto en el tablero (`loadout.ts`), venta y trueque del campamento, manos |
| Movimiento, alcance, defensa | alcance (`pathfinding.ts`), IA de monstruos (`ai.ts`), vista previa del cliente |
