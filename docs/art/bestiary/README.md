# Bestiario de ASHES

Generado con `npx tsx tools/bestiary-manifest.ts` a partir del inventario, las reglas y los archivos que hay en disco. No se edita a mano: las fichas de diseño están en `tools/bestiary-sheets.ts` y los veredictos en `review.json`.

Cada figura se esculpe con `pnpm blender art/scripts/bestiary/build.py <id>`: volumen, malla, UV, texturas horneadas, esqueleto, clips, GLB, `.blend` y láminas. No interviene ningún servicio de pago ni ningún modelo ajeno; la anatomía humana parte de la base CC0 de MPFB.

**84 figuras** en el juego: 59 PASS, 25 PARTIAL, 0 BLOCKED.

- **PASS** exige modelo, materiales, esqueleto, clips, integración, retrato, láminas y captura en el juego, además del visto bueno de la revisión independiente.
- El tamaño «inventario» está confirmado en las referencias; «reglas» es el que el juego ya usaba; «propuesta» es nuestro y está pendiente de confirmar.

## Cobertura del inventario

| Referencia | Figura propia | Id | Variantes | Huella | Triángulos | Clips | Estado |
|---|---|---|---|---|---|---|---|
| REF-01 | Splig, Rey de todos los goblins | `splig` | figura anterior conservada; su nombre se conserva (REGLAMENTO §0) | 1×1 (reglas; la referencia no da tamaño) | 31.652 | 26 | YA EN EL JUEGO |
| REF-02 | Arquero Goblin, Saqueador del bosque | `goblin_archer` | figura anterior conservada; normal y capitán comparten malla | 1×1 (inventario) | 30.463 | 27 | YA EN EL JUEGO |
| REF-03 | Barghest, Bestia de la guarida | `barghest` | figura anterior conservada, bípeda; normal y capitán comparten malla | 1×1 (reglas; el inventario dice 1×2) | 19.006 | 27 | YA EN EL JUEGO |
| REF-04 | [Seradyn, La Voz del Vacío](#seradyn) | `seradyn` | `seradyn_echo`, `seradyn_herald` | 1×1 (reglas) | 45.700 | 26 | PASS / PASS / PARTIAL |
| REF-05 | [Odrana, La Genealogista](#odrana) | `odrana` | — | 1×1 (propuesta) | 63.896 | 26 | PARTIAL |
| REF-06 | Morvane, La Cosechadora | `morvane` | figura de El Puente de Raíces, conservada por decisión de quien dirige el proyecto; la escultura alternativa está en [morvane/](morvane/turnaround.webp) | 1×2 (reglas) | 29.999 | los de los héroes | YA EN EL JUEGO |
| REF-07 | [Varkhul, Señor de las Cenizas](#varkhul) | `varkhul` | — | 1×1 (reglas) | 63.180 | 26 | PASS |
| REF-08 | [Ilvar, El Custodio Caído](#ilvar) | `ilvar` | — | 1×1 (reglas) | 62.978 | 26 | PASS |
| REF-09 | [Ulvane, El Campanero Alado](#ulvane) | `ulvane` | — | 1×1 (propuesta) | 61.278 | 26 | PASS |
| REF-10 | [Brannoc, El Herrero de Cadenas](#brannoc) | `brannoc` | — | 1×1 (reglas) | 61.862 | 26 | PARTIAL |
| REF-11 | [La Boca del Hueco, El hambre sin cuerpo](#hollow_maw) | `hollow_maw` | — | 1×2 (reglas) | 47.676 | 26 | PASS |
| REF-12 | [Tiznado, Ratero de las chimeneas](#sootling) | `sootling` | — | 1×1 (propuesta) | 56.200 | 26 | PASS |
| REF-13 | [Carcelero de Cadenas, Guardián de la fundición](#chain_jailer) | `chain_jailer` | — | 1×1 (reglas) | 43.984 | 26 | PARTIAL |
| REF-14 | [Hathar, El Capitán sin Compañía](#hathar) | `hathar` | — | 1×1 (propuesta) | 71.256 | 26 | PASS |
| REF-15 | [Guardia Hueco, Guerrero esquelético](#hollow_guard) | `hollow_guard` | capitán | 1×1 (inventario) | 42.400 | 26 | PASS / PASS |
| REF-16 | [Légamo Viejo, Lo que hay bajo la poza](#mire_mother) | `mire_mother` | — | 2×2 (inventario) | 53.996 | 26 | PASS |
| REF-17 | [Zancuda de Puesta, Madre paciente](#brood_strider) | `brood_strider` | — | 1×1 (propuesta) | 43.996 | 26 | PASS |
| REF-18 | [Bruto de la Cripta, Coloso no muerto](#crypt_brute) | `crypt_brute` | capitán | 1×2 (reglas) | 38.000 | 26 | PASS / PASS |
| REF-19 | [Marea de Ratas, Enjambre de las bodegas](#rat_tide) | `rat_tide` | — | 1×2 (inventario) | 62.468 | 26 | PARTIAL |
| REF-20 | [Sierpe de Penumbra, Dragón sin sol](#umbral_wyrm) | `umbral_wyrm` | — | 2×3 (inventario) | 53.998 | 26 | PARTIAL |
| REF-21 | [Ahogado, Minero de la veta inundada](#drowned) | `drowned` | — | 1×1 (inventario) | 56.370 | 26 | PASS |
| REF-22 | [Tejedora Ciega, Araña de los velos](#veil_spider) | `veil_spider` | — | 1×1 (propuesta) | 34.996 | 26 | PASS |
| REF-23 | [Osario Andante, Lo que guardaba la fosa](#ossuary) | `ossuary` | — | 1×2 (propuesta) | 38.000 | 26 | PASS |
| REF-24 | [Edrec, El Boticario Pálido](#edrec) | `edrec` | — | 1×1 (propuesta) | 57.546 | 26 | PASS |
| REF-25 | Cultista Ceniciento, Hechicero del culto | `ashen_cultist` | figura de El Puente de Raíces, conservada por decisión de quien dirige el proyecto; la escultura alternativa está en [ashen_cultist/](ashen_cultist/turnaround.webp) | 1×1 (reglas) | 16.456 | los de los héroes | YA EN EL JUEGO |
| REF-26 | [Rostro Prestado, Coleccionista de caras](#borrowed_face) | `borrowed_face` | — | 1×1 (propuesta) | 50.716 | 26 | PASS |
| REF-27 | [Gólem de Campana, Bronce que aún toca](#bell_golem) | `bell_golem` | — | 1×2 (propuesta) | 62.786 | 26 | PASS |
| REF-28 | [Escoria Viva, Masa de la fundición](#living_slag) | `living_slag` | — | 1×2 (reglas) | 27.972 | 26 | PARTIAL |
| REF-29 | [Mole del Rescoldo, Bestia de la caldera](#pit_behemoth) | `pit_behemoth` | — | 2×2 (propuesta) | 45.996 | 26 | PASS |
| REF-30 | Pendiente de confirmación: el inventario anuncia 30 cartas y solo describe 29. No se ha inventado ninguna | — | — | — | — | — | PENDIENTE |

## Cobertura de la ampliación

| Entrada | Figura propia | Id | Huella | Triángulos | Clips | Estado |
|---|---|---|---|---|---|---|
| LIT-1 | [Ivenna, La Sacerdotisa del Cáliz](#chalice_priestess) | `chalice_priestess` | 1×1 | 88.478 | 26 | PASS |
| LIT-2 | [Custodio del Cáliz, Armadura sin nadie dentro](#chalice_warden) | `chalice_warden` | 1×1 | 80.568 | 26 | PASS |
| LIT-3 | [Renacido, Llamado antes de tiempo](#risen_penitent) | `risen_penitent` | 1×1 | 60.458 | 26 | PASS |
| CRI-1 | [Vigía de Ceniza, Farolero de la Orden](#ash_watch) | `ash_watch` | 1×1 | 90.364 | 26 | PASS |
| CRI-2 | [Sabueso de Escoria, Lo que rebosó del molde](#slag_hound) | `slag_hound` | 1×1 | 44.500 | 26 | PASS |
| CRI-3 | [Autómata de Hollín, El fogonero que no se cansa](#soot_automaton) | `soot_automaton` | 1×1 | 91.568 | 26 | PASS |
| CRI-4 | [Vhar, Custodio del Crisol](#vhar) | `vhar` | 1×1 | 119.472 | 29 | PASS |
| CAL-1 | [Veyr, Custodio de las Brasas](#veyr) | `veyr` | 1×1 | 112.766 | 26 | PASS |
| SAR-1 | [Lady Eliza Farrow, La Señora de Kastellion](#eliza) | `eliza` | 1×1 | 77.998 | 26 | PASS |
| MON-001 | [Cenizón de Fragua, Lo que quedó encendido](#forge_cinder) | `forge_cinder` | 1×1 | 31.438 | 26 | PARTIAL |
| MON-002 | [Centinela de la Cornisa, Gárgola de chapa](#ledge_sentinel) | `ledge_sentinel` | 1×2 | 83.540 | 26 | PARTIAL |
| MON-003 | [Crustáceo de la Salmuera, Señor de los canales ciegos](#brine_crab) | `brine_crab` | 2×2 | 43.370 | 26 | PASS |
| MON-004 | [Mariscador Carroñero, Zancuda de las aguas malas](#carrion_wader) | `carrion_wader` | 1×2 | 45.688 | 26 | PASS |
| MON-005 | [Adivina de Hollín, Lectora de chimeneas](#soot_seer) | `soot_seer` | 1×1 | 56.494 | 26 | PARTIAL |
| MON-006 | [Escarabajo Trinchador, Barrena de galería](#carver_beetle) | `carver_beetle` | 1×2 | 41.000 | 26 | PASS |
| MON-007 | [Acechadora de Riscos, Rapaz de las peñas](#crag_stalker) | `crag_stalker` | 1×1 | 34.992 | 26 | PARTIAL |
| MON-008 | [Larva del Sumidero, Cría de lo que tapona el desagüe](#sump_larva) | `sump_larva` | 1×2 | 29.500 | 26 | PARTIAL |
| MON-009 | [Salteador del Diezmo, Cobrador de caminos](#tithe_robber) | `tithe_robber` | 1×1 | 63.458 | 26 | PASS |
| MON-010 | [Eco de la Bóveda, Última nota de un coro](#vault_echo) | `vault_echo` | 1×1 | 64.680 | 26 | PARTIAL |
| MON-011 | [Tirador de Osario, Costillas y tendón](#ossuary_archer) | `ossuary_archer` | 1×1 | 42.492 | 26 | PARTIAL |
| MON-012 | [Bóveda Ambulante, Cripta que se cansó de esperar](#walking_vault) | `walking_vault` | 2×2 | 42.500 | 26 | PARTIAL |
| MON-013 | [Vigía del Último Cirio, El que vela cuando no queda nadie](#last_taper) | `last_taper` | 1×1 | 53.196 | 26 | PASS |
| MON-014 | [Mastín de la Caldera, Perro de fundición](#cauldron_mastiff) | `cauldron_mastiff` | 1×2 | 30.974 | 26 | PASS |
| MON-015 | [Perforalajas, Topo de granito](#slab_borer) | `slab_borer` | 1×2 | 30.964 | 26 | PARTIAL |
| MON-016 | [Fauces de la Nieve, Lo que hay bajo la ventisca](#snow_maw) | `snow_maw` | 2×2 | 34.888 | 26 | PASS |
| MON-017 | [Víbora de Vitrales, Plomo y luz rota](#glass_viper) | `glass_viper` | 1×2 | 44.000 | 26 | PASS |
| MON-018 | [Tábano de la Putrefacción, Nacido del muladar](#rot_fly) | `rot_fly` | 1×1 | 57.806 | 26 | PARTIAL |
| MON-019 | [Hombre del Mimbre, Ofrenda que se levantó](#wicker_man) | `wicker_man` | 1×1 | 92.890 | 26 | PASS |
| MON-020 | [Tritón de Esclusa, Guardián de la compuerta](#sluice_newt) | `sluice_newt` | 1×1 | 58.498 | 26 | PARTIAL |
| MON-021 | [Custodio de la Cantera, Bloque que aprendió a mandar](#quarry_warden) | `quarry_warden` | 2×2 | 83.090 | 26 | PASS |
| MON-022 | [Tejedora de la Marisma, Araña de junco](#marsh_weaver) | `marsh_weaver` | 1×2 | 46.978 | 26 | PASS |
| MON-023 | [Errante del Espejo Roto, Alguien de otro reflejo](#mirror_wanderer) | `mirror_wanderer` | 1×1 | 60.886 | 26 | PARTIAL |
| MON-024 | [Colmillo de Cenagal, Lagarto de los pontones](#mire_fang) | `mire_fang` | 2×2 | 36.000 | 26 | PASS |
| MON-025 | [Ciervo de las Campanas, El que llama a vísperas](#bell_stag) | `bell_stag` | 1×2 | 39.492 | 26 | PASS |
| MON-026 | [Desollador de Raíces, Tronco con hambre](#root_flayer) | `root_flayer` | 2×2 | 92.500 | 26 | PASS |
| MON-027 | [Peregrino de Obsidiana, Penitente del volcán](#obsidian_pilgrim) | `obsidian_pilgrim` | 1×1 | 63.024 | 26 | PASS |
| MON-028 | [Carnero del Precipicio, Testuz de los puertos altos](#cliff_ram) | `cliff_ram` | 1×2 | 39.404 | 26 | PASS |
| MON-029 | [Mendigo de las Espinas, Zarza con manos](#thorn_beggar) | `thorn_beggar` | 1×1 | 64.978 | 26 | PASS |
| MON-030 | [Monje del Cristal Frío, Voto de silencio y escarcha](#cold_crystal_monk) | `cold_crystal_monk` | 1×1 | 61.196 | 26 | PASS |
| MON-031 | [Búho del Mausoleo, Ojo de los que no cierran los suyos](#mausoleum_owl) | `mausoleum_owl` | 1×1 | 54.180 | 26 | PASS |
| MON-032 | [Cántaro de Ecos, Barro que guarda voces](#echo_jar) | `echo_jar` | 1×1 | 52.198 | 26 | PARTIAL |
| MON-033 | [Corredor del Alquitrán, Galgo de la brea](#tar_runner) | `tar_runner` | 1×2 | 30.496 | 26 | PASS |
| MON-034 | [Oso de la Carbonera, Dueño de la pila humeante](#charcoal_bear) | `charcoal_bear` | 2×2 | 34.380 | 26 | PASS |
| MON-035 | [Portador de la Urna, Quien carga con los demás](#urn_bearer) | `urn_bearer` | 1×1 | 56.860 | 26 | PARTIAL |
| MON-036 | [Luciérnaga Carmesí, Farol de los perdidos](#crimson_firefly) | `crimson_firefly` | 1×1 | 48.108 | 26 | PARTIAL |
| MON-037 | [Buey de Plomo, Bestia de fundición](#lead_ox) | `lead_ox` | 2×2 | 36.000 | 26 | PASS |
| MON-038 | [Oráculo de las Mareas, Quien lee lo que trae el agua](#tide_oracle) | `tide_oracle` | 1×1 | 69.756 | 26 | PASS |
| MON-039 | [Custodio de Astas Rotas, Jinete sin torneo](#broken_lance) | `broken_lance` | 1×2 | 75.982 | 26 | PASS |
| MON-040 | [Hidra de las Cisternas, Lo que beben los pozos](#cistern_hydra) | `cistern_hydra` | 2×3 | 50.996 | 26 | PARTIAL |
| BOSS-001 | [La Guardiana de los Contrapesos, Máquina de la torre alta](#counterweight_warden) | `counterweight_warden` | 2×2 | 103.960 | 26 | PARTIAL |
| BOSS-002 | [El Cartógrafo Ciego, Quien dibujó el abismo](#blind_cartographer) | `blind_cartographer` | 1×1 | 85.990 | 26 | PASS |
| BOSS-003 | [La Madre de los Faroles, Quien no deja a nadie a oscuras](#lantern_mother) | `lantern_mother` | 1×2 | 94.592 | 26 | PASS |
| BOSS-004 | [El Juramento de Cobre, Armadura que no se rinde](#copper_oath) | `copper_oath` | 1×1 | 90.776 | 26 | PASS |
| BOSS-005 | [La Boca de la Esclusa, Garganta del canal](#sluice_mouth) | `sluice_mouth` | 2×3 | 65.998 | 26 | PASS |
| BOSS-006 | [La Viuda de la Cantera, Raíz y luto](#quarry_widow) | `quarry_widow` | 2×2 | 136.592 | 26 | PARTIAL |
| BOSS-007 | [El Alquimista de la Sal Negra, Destilador de cosechas muertas](#black_salt_alchemist) | `black_salt_alchemist` | 1×1 | 88.887 | 26 | PASS |

## Fichas

<a id="hollow_guard"></a>

### Guardia Hueco, Guerrero esquelético · `hollow_guard`

![Guardia Hueco](hollow_guard/cinematic.webp)

*Huesos atados por juramentos rotos. Avanzan hacia el más débil.*

- **Referencia:** REF-15. **Papel:** Cuerpo a cuerpo. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** esqueleto humano completo de pie, encorvado tras el escudo; yelmo redondo y capa corta
- **Materiales y paleta:** hueso viejo, hierro picado, cota de malla y lana color vino
- **Equipo:** yelmo remachado, almófar, escudo de tablas, espada mellada y la chapa de plomo de su turno cosida al hombro
- **En las reglas:** vida 5, movimiento 4, defensa acero. Hoja oxidada (carmesí + carmesí).
- **Modelo:** [`hollow_guard.glb`](../../../apps/web/public/assets/models/characters/hollow_guard.glb), 42.400 triángulos, 28 huesos, 26 clips, 1 dibujado, 2027 KB.
- **Láminas:** [vistas](hollow_guard/turnaround.webp) · [clips](hollow_guard/clips.webp) · [cinemática](hollow_guard/cinematic.webp) · [en el juego](hollow_guard/game.webp).
- **Estado:** PASS. La calavera ya es anatómica, con mandíbula de verdad y sin la sonrisa de caricatura, y yelmo, escudo, espada y capa se leen de un vistazo en el juego y aguantan los clips. Detalles menores: el cuello son dos tubos lisos en vez de vértebras y la tela roja corta la malla del pecho en parches (primer plano).

<a id="hollow_guard_captain"></a>

### Guardia Hueco, Guerrero esquelético (capitán) · `hollow_guard_captain`

![Guardia Hueco](hollow_guard_captain/cinematic.webp)

- **Referencia:** REF-15. **Papel:** Cuerpo a cuerpo. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** el que cantaba los turnos: más derecho, yelmo con cimera de crin y carrilleras, dos hombreras y un asta a la espalda
- **Materiales y paleta:** las del guardia, con crin roja y plomo
- **Equipo:** las chapas de su guardia muerta colgadas del cinto y el pendón del puesto
- **Modelo:** [`hollow_guard_captain.glb`](../../../apps/web/public/assets/models/characters/hollow_guard_captain.glb), 52.986 triángulos, 28 huesos, 26 clips, 1 dibujado, 2342 KB.
- **Láminas:** [vistas](hollow_guard_captain/turnaround.webp) · [clips](hollow_guard_captain/clips.webp) · [cinemática](hollow_guard_captain/cinematic.webp) · [en el juego](hollow_guard_captain/game.webp).
- **Estado:** PASS. Comparte la calavera corregida del guardia, el asta del pendón ya va sujeta a la nuca con una correa (perfil y espalda) y la crin y el pendón lo distinguen en el juego. Detalles menores: el mismo cuello de tubos y los parches de malla del guardia, y puntas de correa levantadas sobre los hombros (primer plano).

<a id="crypt_brute"></a>

### Bruto de la Cripta, Coloso no muerto · `crypt_brute`

![Bruto de la Cripta](crypt_brute/cinematic.webp)

*Cosido con huesos de muchos. Golpea hasta que nada queda en pie.*

- **Referencia:** REF-18. **Papel:** Pesado, ataques en área. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** dos albañiles emparedados que salieron siendo uno: una segunda cabeza hundida en el hombro y un brazo que aún abraza las costillas
- **Materiales y paleta:** carne gris remendada, argamasa seca, soga y piedra
- **Equipo:** el dintel que los sepultó, usado como maza
- **En las reglas:** vida 12, movimiento 3, defensa obsidiana. Mazo aplastante (carmesí + carmesí + carmesí); Barrido (carmesí + carmesí).
- **Modelo:** [`crypt_brute.glb`](../../../apps/web/public/assets/models/characters/crypt_brute.glb), 38.000 triángulos, 28 huesos, 26 clips, 1 dibujado, 1900 KB.
- **Láminas:** [vistas](crypt_brute/turnaround.webp) · [clips](crypt_brute/clips.webp) · [cinemática](crypt_brute/cinematic.webp) · [en el juego](crypt_brute/game.webp).
- **Estado:** PASS. Las agujas de piel de los codos han desaparecido de perfil y en los fotogramas 5, 9 y 12; el codo cierra como carne. Quedan menores: dos hoyuelos oscuros en cada codo vistos por detrás, una mota suelta sobre el codo en el fotograma 5 y los dedos abiertos sobre el mango en el 8.

<a id="crypt_brute_captain"></a>

### Bruto de la Cripta, Coloso no muerto (capitán) · `crypt_brute_captain`

![Bruto de la Cripta](crypt_brute_captain/cinematic.webp)

- **Referencia:** REF-18. **Papel:** Pesado, ataques en área. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** los dos primeros que rompieron el muro: el bruto con una lápida entera a la espalda
- **Materiales y paleta:** las del bruto, con cera y llama
- **Equipo:** la lápida encadenada con las velas encendidas, un casquete de hierro clavado y púas en el dintel
- **Modelo:** [`crypt_brute_captain.glb`](../../../apps/web/public/assets/models/characters/crypt_brute_captain.glb), 48.996 triángulos, 28 huesos, 26 clips, 1 dibujado, 2165 KB.
- **Láminas:** [vistas](crypt_brute_captain/turnaround.webp) · [clips](crypt_brute_captain/clips.webp) · [cinemática](crypt_brute_captain/cinematic.webp) · [en el juego](crypt_brute_captain/game.webp).
- **Estado:** PASS. Codos limpios de perfil y en los fotogramas 5, 9 y 12: las agujas ya no están y la lápida con velas le da silueta propia. Queda menor que la losa se tumbe casi plana sobre la cabeza al agacharse (fotograma 8) y una mota suelta junto al codo en el 5.

<a id="seradyn"></a>

### Seradyn, La Voz del Vacío · `seradyn`

![Seradyn](seradyn/cinematic.webp)

*Fue la primera en escuchar al vacío. Ahora es lo único que habla por él.*

- **Referencia:** REF-04. **Papel:** Jefe final de la campaña. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** reina delgada y erguida bajo un velo de duelo que hace de silueta triangular; corona alta
- **Materiales y paleta:** piel sin sangre con lágrimas negras, seda morada casi negra, oro viejo y cristal violeta
- **Equipo:** corona, broche y lanza de cristal del vacío; un astrolabio de esquirlas le flota junto a la mano
- **En las reglas:** vida 20 + 8 por héroe, movimiento 4, defensa obsidiana + ceniza. Lanza del vacío (carmesí + carmesí + ámbar, alcance 5, Debilitado); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado); Coro de acólitos (apoyo).
- **Modelo:** [`seradyn.glb`](../../../apps/web/public/assets/models/characters/seradyn.glb), 45.700 triángulos, 30 huesos, 26 clips, 1 dibujado, 2107 KB.
- **Láminas:** [vistas](seradyn/turnaround.webp) · [clips](seradyn/clips.webp) · [cinemática](seradyn/cinematic.webp) · [en el juego](seradyn/game.webp).
- **Estado:** PASS. Reina de proporciones realistas, cara creíble con lágrimas negras y una silueta de velo, corona y lanza que se lee sin duda en el juego. Detalles menores: motas claras que atraviesan la falda a la izquierda del bajo (vista desde arriba), dedos de la mano derecha extendidos en vez de cerrados sobre el asta (frente y tres cuartos) y pelo en dos mechones lisos junto a la cara (primer plano).

<a id="seradyn_echo"></a>

### Seradyn, El Eco · `seradyn_echo`

![Seradyn](seradyn_echo/cinematic.webp)

*Lo que queda de Seradyn en el scriptorium no es ella: es su voz, repetida por el agua hasta tener cuerpo.*

- **Referencia:** REF-04. **Papel:** Heraldo del Scriptorium. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** la misma reina, rota desde el dobladillo; los trozos siguen flotando en su sitio
- **Materiales y paleta:** vidrio azogado y agua: plata fría y azul, sin nada de carne
- **Equipo:** la lanza y un halo de espejo partido
- **En las reglas:** vida 10 + 4 por héroe, movimiento 4, defensa acero + ceniza. Lanza del eco (carmesí, alcance 5); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado).
- **Modelo:** [`seradyn_echo.glb`](../../../apps/web/public/assets/models/characters/seradyn_echo.glb), 50.786 triángulos, 30 huesos, 26 clips, 1 dibujado, 2525 KB.
- **Láminas:** [vistas](seradyn_echo/turnaround.webp) · [clips](seradyn_echo/clips.webp) · [cinemática](seradyn_echo/cinematic.webp) · [en el juego](seradyn_echo/game.webp).
- **Estado:** PASS. El vestido de vidrio azogado, el bajo roto con esquirlas suspendidas, la cara de plata y el halo partido se leen al instante en el juego y la separan de Seradyn. Detalle menor: las grietas son líneas curvas que de cerca parecen vetas de mármol (perfil y espalda).

<a id="seradyn_herald"></a>

### Seradyn, La Voz del Vacío · `seradyn_herald`

![Seradyn](seradyn_herald/cinematic.webp)

*Los Huecos la llevaron en andas hasta la fosa. Allí canta, y cada verso es un nombre que el Hueco se queda.*

- **Referencia:** REF-04. **Papel:** Heraldo de la Procesión. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** la reina en luto de procesión, ensanchada por una cola de cintas escritas
- **Materiales y paleta:** negro mate, lino con nombres en rojo oscuro, cera y llama violeta
- **Equipo:** doce cintas, una por portador, y un candelabro de hierro a la espalda
- **En las reglas:** vida 10 + 4 por héroe, movimiento 4, defensa acero + ceniza. Lanza del eco (carmesí, alcance 5); Colapso del vacío (carmesí + carmesí + ámbar, alcance 8, Inmovilizado).
- **Modelo:** [`seradyn_herald.glb`](../../../apps/web/public/assets/models/characters/seradyn_herald.glb), 61.782 triángulos, 30 huesos, 26 clips, 1 dibujado, 2533 KB.
- **Láminas:** [vistas](seradyn_herald/turnaround.webp) · [clips](seradyn_herald/clips.webp) · [cinemática](seradyn_herald/cinematic.webp) · [en el juego](seradyn_herald/game.webp).
- **Estado:** PARTIAL. Las cintas ya son de lino con escritura roja y ensanchan la cola. Sus puntas quedan en el aire como un abanico de tablillas rígidas que no se mueve en ningún clip (3/4, juego y todos los fotogramas), una tira rayada cuelga suelta de la axila (juego y fotogramas 5, 10 y 12) y la manga derecha muestra un agujero (fotograma 10).

<a id="odrana"></a>

### Odrana, La Genealogista · `odrana`

![Odrana](odrana/cinematic.webp)

*Guarda la línea de su casa llevándola puesta: cada antepasado dio un hueso para el vestido. Cuando lee un nombre, alguien contesta.*

- **Referencia:** REF-05. **Papel:** Lugarteniente, llama a su estirpe. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** anciana alta y tiesa, falda en campana y gorguera; el pecho lleva un costillar cosido por fuera
- **Materiales y paleta:** terciopelo negro bordado con nombres, hueso amarillo, encaje viejo e hilo rojo
- **Equipo:** libro de linajes, báculo rematado en cráneo y horquillas de falange
- **En las reglas:** vida 8 + 3 por héroe, movimiento 4, defensa acero. Esquirlas de hueso (carmesí, alcance 5, perforante 1); Maleficio de ceniza (carmesí + ámbar, alcance 5, Debilitado); Llamada de los huecos (apoyo).
- **Modelo:** [`odrana.glb`](../../../apps/web/public/assets/models/characters/odrana.glb), 63.896 triángulos, 29 huesos, 26 clips, 1 dibujado, 2641 KB.
- **Láminas:** [vistas](odrana/turnaround.webp) · [clips](odrana/clips.webp) · [cinemática](odrana/cinematic.webp) · [en el juego](odrana/game.webp).
- **Estado:** PARTIAL. El nacimiento del pelo sigue siendo el borde grueso de un gorro, separado de la frente y las sienes (primer plano), y los huesos largos del frente de la falda siguen flotando sin hilo (frente y render de cripta). Además, al levantar los brazos las mangas se abren en jirones dentados bajo el codo (render de cripta y fotogramas 8, 9 y 13).

<a id="varkhul"></a>

### Varkhul, Señor de las Cenizas · `varkhul`

![Varkhul](varkhul/cinematic.webp)

*Rey caído que ardió sin consumirse. Su trono es la cripta entera.*

- **Referencia:** REF-07. **Papel:** Jefe final. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** rey enorme y erguido, corona de fuego y espadón más alto que un hombre
- **Materiales y paleta:** placa negra ribeteada de oro, piel cenicienta, pelo blanco y un horno detrás de las costillas
- **Equipo:** espadón de ascuas, corona ardiendo y capa quemada
- **En las reglas:** vida 12 + 5 por héroe, movimiento 3, defensa obsidiana. Espadón de ceniza (carmesí + carmesí + carmesí); Erupción de ceniza (carmesí + carmesí, alcance 8, Ardiendo); Llamada de los huecos (apoyo).
- **Modelo:** [`varkhul.glb`](../../../apps/web/public/assets/models/characters/varkhul.glb), 63.180 triángulos, 28 huesos, 26 clips, 1 dibujado, 2783 KB.
- **Láminas:** [vistas](varkhul/turnaround.webp) · [clips](varkhul/clips.webp) · [cinemática](varkhul/cinematic.webp) · [en el juego](varkhul/game.webp).
- **Estado:** PASS. Cara cenicienta creíble, placas negras con ribete de oro, las dos manos cerradas en el espadón y una corona ardiente que manda en la mesa; los clips aguantan. Detalles menores: dientes algo gruesos y mechones como cuerdas (primer plano).

<a id="ilvar"></a>

### Ilvar, El Custodio Caído · `ilvar`

![Ilvar](ilvar/cinematic.webp)

*Guardó el Ascua durante tres siglos. Una noche dejó de guardarla para el pueblo y empezó a guardarla para el Hueco.*

- **Referencia:** REF-08. **Papel:** Heraldo del Relicario. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** caballero partido en dos: medio cuerpo dorado, medio armadura vacía; medio halo roto
- **Materiales y paleta:** latón gastado frente a hierro carbonizado; una grieta violeta los separa
- **Equipo:** mandoble, corona partida y capa de custodio con el bordado perdido
- **En las reglas:** vida 8 + 3 por héroe, movimiento 5, defensa acero. Hoja del custodio (ámbar).
- **Modelo:** [`ilvar.glb`](../../../apps/web/public/assets/models/characters/ilvar.glb), 62.978 triángulos, 29 huesos, 26 clips, 1 dibujado, 2534 KB.
- **Láminas:** [vistas](ilvar/turnaround.webp) · [clips](ilvar/clips.webp) · [cinemática](ilvar/cinematic.webp) · [en el juego](ilvar/game.webp).
- **Estado:** PASS. La malla de la manga ya no cuelga como un saco al alzar el brazo, y la mitad dorada y la mitad vacía se leen de un vistazo en el juego. Detalles menores: un pequeño abombamiento de malla bajo la hombrera y las plumas de latón rozando el pelo (fotograma 10).

<a id="ulvane"></a>

### Ulvane, El Campanero Alado · `ulvane`

![Ulvane](ulvane/cinematic.webp)

*Dobló por los muertos de Vallegrís hasta que no quedó nadie para enterrarlo a él. Se cosió las alas con las mortajas que le debían.*

- **Referencia:** REF-09. **Papel:** Lugarteniente, vuela y envenena. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** hombre consumido con dos alas de mortaja abiertas; vendas en los ojos
- **Materiales y paleta:** piel amarillenta, lino de sudario, bronce con cardenillo y una gota de veneno verde
- **Equipo:** bastón con campana y una campanilla por cada entierro
- **En las reglas:** vida 7 + 3 por héroe, movimiento 5, defensa acero. Lanza de cardenillo (carmesí, alcance 2, Envenenado); Barrido (carmesí + carmesí).
- **Modelo:** [`ulvane.glb`](../../../apps/web/public/assets/models/characters/ulvane.glb), 61.278 triángulos, 36 huesos, 26 clips, 1 dibujado, 2498 KB.
- **Láminas:** [vistas](ulvane/turnaround.webp) · [clips](ulvane/clips.webp) · [cinemática](ulvane/cinematic.webp) · [en el juego](ulvane/game.webp).
- **Estado:** PASS. Las lágrimas verdes ya van pegadas a la mejilla y siguen su relieve (primer plano y render de cripta); alas, vendas, costillas y brazos aguantan en todos los clips y la campana lo identifica en el juego. Menor: las lágrimas arrancan un poco por debajo del brillo de la venda, sin tocarlo.

<a id="brannoc"></a>

### Brannoc, El Herrero de Cadenas · `brannoc`

![Brannoc](brannoc/cinematic.webp)

*Forjó las cadenas que atan a los huecos. Ahora se las ciñe a sí mismo.*

- **Referencia:** REF-10. **Papel:** Jefe de las Forjas. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** montaña de herrero, hombros más anchos que la puerta y cabeza pequeña dentro de un bozal
- **Materiales y paleta:** piel quemada y sudada, hierro negro, cuero y cadenas al rojo
- **Equipo:** bozal con la fragua dentro, cadenas vivas y mandil
- **En las reglas:** vida 16 + 7 por héroe, movimiento 3, defensa obsidiana. Látigo de cadenas (carmesí + carmesí, alcance 2); Colada de hierro (carmesí + carmesí, alcance 8, Ardiendo); Llamada de los huecos (apoyo).
- **Modelo:** [`brannoc.glb`](../../../apps/web/public/assets/models/characters/brannoc.glb), 61.862 triángulos, 28 huesos, 26 clips, 1 dibujado, 2553 KB.
- **Láminas:** [vistas](brannoc/turnaround.webp) · [clips](brannoc/clips.webp) · [cinemática](brannoc/cinematic.webp) · [en el juego](brannoc/game.webp).
- **Estado:** PARTIAL. El muslo ya no atraviesa el mandil. El mandil es ahora una campana rígida con un bulto de globo en la cadera y un aro por cintura, como una vasija de la que sale el torso (juego y fotogramas 6 a 10), y su lateral sigue sobresaliendo por detrás como una concha dura (perfil y espalda).

<a id="hollow_maw"></a>

### La Boca del Hueco, El hambre sin cuerpo · `hollow_maw`

![La Boca del Hueco](hollow_maw/cinematic.webp)

*Un anillo de dientes de obsidiana alrededor de un pozo de nada. Lo que se acerca demasiado se queda sin fuerzas.*

- **Referencia:** REF-11. **Papel:** Heraldo final, grande. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** un brocal de rocas con tres anillos de dientes y seis brazos de ceniza; no hay cuerpo detrás
- **Materiales y paleta:** piedra agrietada, obsidiana que refleja, ceniza gris y luz violeta al fondo del pozo
- **Equipo:** lo que le han dado de comer: cráneos, huesos, una espada y una corona
- **En las reglas:** vida 20 + 6 por héroe, movimiento 2, defensa obsidiana + ceniza. Dentellada (carmesí + carmesí + ámbar); Barrido (carmesí + carmesí).
- **Modelo:** [`hollow_maw.glb`](../../../apps/web/public/assets/models/characters/hollow_maw.glb), 47.676 triángulos, 27 huesos, 26 clips, 1 dibujado, 2230 KB.
- **Láminas:** [vistas](hollow_maw/turnaround.webp) · [clips](hollow_maw/clips.webp) · [cinemática](hollow_maw/cinematic.webp) · [en el juego](hollow_maw/game.webp).
- **Estado:** PASS. Idea y silueta únicas: brocal de roca, dientes de obsidiana, luz violeta con profundidad y brazos de anatomía convincente, que dominan la mesa. Detalles menores: varios dientes muestran la raíz redondeada suelta, sin encía que los sujete (primer plano y tres cuartos), la parte trasera es una cúpula lisa (espalda) y en los fotogramas 6 y 13 de los clips la base de escombros se inclina entera.

<a id="sootling"></a>

### Tiznado, Ratero de las chimeneas · `sootling`

![Tiznado](sootling/cinematic.webp)

*Limpiaban las chimeneas de Vallegrís y siguieron limpiando después del incendio. Roban en cuadrilla y se cuentan el plan a golpes en la piedra.*

- **Referencia:** REF-12. **Papel:** Rápido, apuñala por la espalda. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** hombre pequeño y agachado, brazos largos y capucha de trapo que abulta más que él
- **Materiales y paleta:** hollín, trapo negro, cuero y un ascua en el farol
- **Equipo:** garfios hechos con sus raspadores, cepillo de chimenea y anteojos subidos a la frente
- **En las reglas:** vida 3, movimiento 6, defensa ceniza. Navaja de hollín (ámbar, perforante 1).
- **Modelo:** [`sootling.glb`](../../../apps/web/public/assets/models/characters/sootling.glb), 56.200 triángulos, 28 huesos, 26 clips, 1 dibujado, 2203 KB.
- **Láminas:** [vistas](sootling/turnaround.webp) · [clips](sootling/clips.webp) · [cinemática](sootling/cinematic.webp) · [en el juego](sootling/game.webp).
- **Estado:** PASS. La fila de dientes suelta ha desaparecido y la boca se lee como una boca entreabierta; capucha, garfios y escobas funcionan en el juego y en todos los ataques. Detalles menores: el labio inferior queda algo desplazado y alguna ramita de las escobas flota suelta (primer plano).

<a id="chain_jailer"></a>

### Carcelero de Cadenas, Guardián de la fundición · `chain_jailer`

![Carcelero de Cadenas](chain_jailer/cinematic.webp)

*Ató a los forjadores a sus yunques. Todavía lleva las cadenas, y todavía busca a quién atar.*

- **Referencia:** REF-13. **Papel:** Largo alcance, arrastra. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** alto y estrecho, casco cilíndrico y un delantal largo; una cadena le sube por el brazo
- **Materiales y paleta:** hierro oxidado, cuero engrasado y ojos de brasa tras la rendija
- **Equipo:** garfio con cadena, manojo de llaves y pica
- **En las reglas:** vida 5, movimiento 4, defensa acero. Garfio de cadena (carmesí, alcance 3, Inmovilizado).
- **Modelo:** [`chain_jailer.glb`](../../../apps/web/public/assets/models/characters/chain_jailer.glb), 43.984 triángulos, 28 huesos, 26 clips, 1 dibujado, 2008 KB.
- **Láminas:** [vistas](chain_jailer/turnaround.webp) · [clips](chain_jailer/clips.webp) · [cinemática](chain_jailer/cinematic.webp) · [en el juego](chain_jailer/game.webp).
- **Estado:** PARTIAL. La manga y el hombro izquierdos están rehechos, sin agujero ni jirones. La mano izquierda sigue abierta, con el pulgar levantado, junto al astil en vez de cerrarse sobre él (3/4, juego y fotogramas 5 a 7), y en el fotograma 8 el astil atraviesa la cadera.

<a id="hathar"></a>

### Hathar, El Capitán sin Compañía · `hathar`

![Hathar](hathar/cinematic.webp)

*El último de cuarenta. Lleva a la espalda los estandartes rotos de los demás y lucha como si aún le cubrieran el flanco.*

- **Referencia:** REF-14. **Papel:** Lugarteniente, flanquea y perfora. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** veterano ancho con cuatro estandartes rotos en abanico a la espalda
- **Materiales y paleta:** acero oxidado y abollado, malla, lana parda y telas roja, azul y ocre
- **Equipo:** partesana, celada abierta, chapas de la compañía y los estandartes
- **En las reglas:** vida 9 + 3 por héroe, movimiento 5, defensa acero. Acero de la compañía (carmesí + carmesí, perforante 1); Barrido (carmesí + carmesí).
- **Modelo:** [`hathar.glb`](../../../apps/web/public/assets/models/characters/hathar.glb), 71.256 triángulos, 29 huesos, 26 clips, 1 dibujado, 2687 KB.
- **Láminas:** [vistas](hathar/turnaround.webp) · [clips](hathar/clips.webp) · [cinemática](hathar/cinematic.webp) · [en el juego](hathar/game.webp).
- **Estado:** PASS. El faldón izquierdo ya es una sola cota de malla abierta por delante, con la lana debajo y sin parches que se crucen (frente, 3/4, juego y render de cripta), y el roto del costado se lee como desgarro. Menor: en los fotogramas 6 y 7 el asta entra por delante del faldón y sale por detrás de la cadera izquierda.

<a id="mire_mother"></a>

### Légamo Viejo, Lo que hay bajo la poza · `mire_mother`

![Légamo Viejo](mire_mother/cinematic.webp)

*Es más viejo que la riada que le abrió la cueva. Se arrastra con dos manos y con el resto sujeta lo que atrapa.*

- **Referencia:** REF-16. **Papel:** Enorme, azota y atrapa. **Huella:** 2×2 (inventario).
- **Anatomía y silueta:** masa anfibia baja y ancha: se arrastra con dos manos y tiene más brazos de los que hacen falta
- **Materiales y paleta:** piel mojada verde y parda, vientre pálido, ventosas y limo
- **Equipo:** juncos, restos de barca y los ahogados que le crecen en el lomo
- **En las reglas:** vida 12, movimiento 3, defensa acero. Azote de légamo (carmesí + carmesí, alcance 2, Inmovilizado); Barrido (carmesí + carmesí).
- **Modelo:** [`mire_mother.glb`](../../../apps/web/public/assets/models/characters/mire_mother.glb), 53.996 triángulos, 46 huesos, 26 clips, 1 dibujado, 2570 KB.
- **Láminas:** [vistas](mire_mother/turnaround.webp) · [clips](mire_mother/clips.webp) · [cinemática](mire_mother/cinematic.webp) · [en el juego](mire_mother/game.webp).
- **Estado:** PASS. Los tentáculos con ventosas se mueven bien en los clips, la boca está cerrada y llena su 2×2 con una silueta clara. Detalles menores: en reposo un tentáculo le tapa un ojo (primer plano y juego) y algunos doblan con un codo algo duro (perfil).

<a id="brood_strider"></a>

### Zancuda de Puesta, Madre paciente · `brood_strider`

![Zancuda de Puesta](brood_strider/cinematic.webp)

*Lleva toda la puesta colgada debajo, tibia y encendida por dentro. Donde alguien cae, ella la deja.*

- **Referencia:** REF-17. **Papel:** Veloz, envenena. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** cuerpo pequeño sobre patas altísimas; la puesta cuelga debajo como un farol
- **Materiales y paleta:** quitina parda mate y huevos translúcidos con embriones
- **Equipo:** ninguno
- **En las reglas:** vida 5, movimiento 5, defensa ceniza. Aguijón de puesta (ámbar, Envenenado).
- **Modelo:** [`brood_strider.glb`](../../../apps/web/public/assets/models/characters/brood_strider.glb), 43.996 triángulos, 28 huesos, 26 clips, 1 dibujado, 1842 KB.
- **Láminas:** [vistas](brood_strider/turnaround.webp) · [clips](brood_strider/clips.webp) · [cinemática](brood_strider/cinematic.webp) · [en el juego](brood_strider/game.webp).
- **Estado:** PASS. Silueta inconfundible de patas altísimas con la puesta colgando, buena cabeza de insecto y crías andando sobre los huevos; las patas mantienen su forma en los clips. Detalles menores: las patas son tubos muy lisos con poco relieve (perfil) y los huevos se ven opacos, más fruta naranja que cáscara translúcida (perfil y juego).

<a id="rat_tide"></a>

### Marea de Ratas, Enjambre de las bodegas · `rat_tide`

![Marea de Ratas](rat_tide/cinematic.webp)

*No es una manada: es una sola hambre. Lleva encima al enterrador que les daba de comer.*

- **Referencia:** REF-19. **Papel:** Grande, se lanza en manada. **Huella:** 1×2 (inventario).
- **Anatomía y silueta:** una ola de ratas montadas unas sobre otras que ocupa dos casillas; la más vieja va arriba
- **Materiales y paleta:** pelo gris, pardo y claro, colas desnudas y llagas
- **Equipo:** la cabeza del enterrador que les daba de comer
- **En las reglas:** vida 6, movimiento 5, defensa ninguna. Mil dientes (ámbar).
- **Modelo:** [`rat_tide.glb`](../../../apps/web/public/assets/models/characters/rat_tide.glb), 62.468 triángulos, 76 huesos, 26 clips, 1 dibujado, 3268 KB.
- **Láminas:** [vistas](rat_tide/turnaround.webp) · [clips](rat_tide/clips.webp) · [cinemática](rat_tide/cinematic.webp) · [en el juego](rat_tide/game.webp).
- **Estado:** PARTIAL. En los ataques las ratas ya trepan en una columna unida, sin quedar sueltas en el aire. El pelo sigue siendo barro liso y facetado sin un solo mechón (primer plano y render de cripta), y se ve un agujero de lado a lado bajo el montón (fotogramas 10 y 13).

<a id="umbral_wyrm"></a>

### Sierpe de Penumbra, Dragón sin sol · `umbral_wyrm`

![Sierpe de Penumbra](umbral_wyrm/cinematic.webp)

*Creció en una mina sin luz y nunca aprendió los colores. Guarda el fuego tras las costillas porque es lo único que ve.*

- **Referencia:** REF-20. **Papel:** Colosal, fuego y sombra. **Huella:** 2×3 (inventario).
- **Anatomía y silueta:** dragón largo y bajo, cuello en arco, alas plegadas y cola que llena la tercera fila
- **Materiales y paleta:** escama de pizarra, membrana fina, ojos velados y fuego entre las costillas
- **Equipo:** ninguno
- **En las reglas:** vida 18, movimiento 4, defensa obsidiana + ceniza. Fauces de penumbra (carmesí + carmesí + ámbar); Aliento de fuego (carmesí + carmesí, alcance 6, Ardiendo).
- **Modelo:** [`umbral_wyrm.glb`](../../../apps/web/public/assets/models/characters/umbral_wyrm.glb), 53.998 triángulos, 36 huesos, 26 clips, 1 dibujado, 2019 KB.
- **Láminas:** [vistas](umbral_wyrm/turnaround.webp) · [clips](umbral_wyrm/clips.webp) · [cinemática](umbral_wyrm/cinematic.webp) · [en el juego](umbral_wyrm/game.webp).
- **Estado:** PARTIAL. Las alas ya nacen detrás de los hombros y se mueven bien en los clips. Un paño plano de membrana sigue pegado al costado hasta la cadera, sin pertenecer al ala (perfil, 3/4 y juego), y las escamas de las patas siguen siendo guijarros redondos que no casan con las finas del cuerpo (perfil y juego).

<a id="drowned"></a>

### Ahogado, Minero de la veta inundada · `drowned`

![Ahogado](drowned/cinematic.webp)

*Bajaron a la veta madre cuando el agua subía. Siguen allí abajo, tirando de quien pasa.*

- **Referencia:** REF-21. **Papel:** Arrastra con sus brazos largos. **Huella:** 1×1 (inventario).
- **Anatomía y silueta:** minero hinchado y encorvado, brazos demasiado largos y algas por pelo
- **Materiales y paleta:** piel gris mojada, percebes, tela podrida y casco oxidado
- **Equipo:** casco con lámpara verde, soga y la pica rota al cinto
- **En las reglas:** vida 5, movimiento 3, defensa acero. Arrastrar (carmesí, alcance 2, Inmovilizado).
- **Modelo:** [`drowned.glb`](../../../apps/web/public/assets/models/characters/drowned.glb), 56.370 triángulos, 28 huesos, 26 clips, 1 dibujado, 2206 KB.
- **Láminas:** [vistas](drowned/turnaround.webp) · [clips](drowned/clips.webp) · [cinemática](drowned/cinematic.webp) · [en el juego](drowned/game.webp).
- **Estado:** PASS. El codo ya está resuelto: el brazo desnudo sale de la manga, dobla y sigue hasta la mano sin hueco, en reposo y en los fotogramas 6, 7, 10 y 13. Menor: con el brazo plegado del todo el codo queda romo, como un tubo apoyado sobre la manga (render de cripta, casi igual que antes, y fotograma 9), y hay puntas de alga sueltas.

<a id="veil_spider"></a>

### Tejedora Ciega, Araña de los velos · `veil_spider`

![Tejedora Ciega](veil_spider/cinematic.webp)

*Se le cerraron los ojos y aprendió a tejer al tacto. Su último invitado todavía empuja la seda desde dentro.*

- **Referencia:** REF-22. **Papel:** Inmoviliza a distancia. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** araña de caverna de patas finas con un capullo del tamaño de una persona en el abdomen
- **Materiales y paleta:** quitina parda, carne pálida donde hubo ojos y seda sucia
- **Equipo:** un huésped envuelto que aún empuja desde dentro
- **En las reglas:** vida 4, movimiento 5, defensa acero. Hebra de mortaja (ámbar, alcance 4, Inmovilizado); Aguijón de puesta (ámbar, Envenenado).
- **Modelo:** [`veil_spider.glb`](../../../apps/web/public/assets/models/characters/veil_spider.glb), 34.996 triángulos, 34 huesos, 26 clips, 1 dibujado, 1774 KB.
- **Láminas:** [vistas](veil_spider/turnaround.webp) · [clips](veil_spider/clips.webp) · [cinemática](veil_spider/cinematic.webp) · [en el juego](veil_spider/game.webp).
- **Estado:** PASS. Araña creíble, con ocho patas bien articuladas que se encogen al morir, ojos cerrados de carne pálida y un capullo con la cara del huésped que se reconoce desde la mesa. Detalles menores: los palpos acaban en puntas romas sin detalle (primer plano) y las vendas del capullo parecen cuero recortado más que seda (perfil).

<a id="ossuary"></a>

### Osario Andante, Lo que guardaba la fosa · `ossuary`

![Osario Andante](ossuary/cinematic.webp)

*Una noche el osario de Vallegrís se levantó. Anda con los huesos que llegan al suelo, y nada en él se pone de acuerdo.*

- **Referencia:** REF-23. **Papel:** Grande, lanza esquirlas. **Huella:** 1×2 (propuesta).
- **Anatomía y silueta:** montón de huesos con seis patas distintas, dos brazos de más y una boca hecha de costillares
- **Materiales y paleta:** hueso de tres edades, tendón seco y luz violeta en el hueco
- **Equipo:** cadenas, sudarios y joyas de los enterrados
- **En las reglas:** vida 9, movimiento 3, defensa acero. Puño de la fosa (carmesí + carmesí); Esquirlas de hueso (carmesí, alcance 5, perforante 1).
- **Modelo:** [`ossuary.glb`](../../../apps/web/public/assets/models/characters/ossuary.glb), 38.000 triángulos, 33 huesos, 26 clips, 1 dibujado, 2385 KB.
- **Láminas:** [vistas](ossuary/turnaround.webp) · [clips](ossuary/clips.webp) · [cinemática](ossuary/cinematic.webp) · [en el juego](ossuary/game.webp).
- **Estado:** PASS. La boca de costillares, las patas de huesos largos atados y el montón de cráneos forman una criatura original, con hueso de varios tonos y lectura clara en el juego. Detalle menor: los tendones largos hacen aros y un marco bajo el vientre que cuelgan de pata a pata como mimbre (frente, perfil y espalda); convendría pegarlos más al cuerpo.

<a id="edrec"></a>

### Edrec, El Boticario Pálido · `edrec`

![Edrec](edrec/cinematic.webp)

*Curó la peste de Vallegrís con una pócima suya, y la probó antes que nadie. Lo que le brilla en las venas sigue trabajando.*

- **Referencia:** REF-24. **Papel:** Lugarteniente, a distancia. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** boticario flaco y encorvado, cuello alto y un alambique a la espalda
- **Materiales y paleta:** piel enfermiza con venas verdes, cuero manchado, vidrio y latón
- **Equipo:** redoma encendida, lanceta, bandolera de frascos y monóculo cosido
- **En las reglas:** vida 6 + 2 por héroe, movimiento 4, defensa acero. Éter verde (carmesí, alcance 6).
- **Modelo:** [`edrec.glb`](../../../apps/web/public/assets/models/characters/edrec.glb), 57.546 triángulos, 29 huesos, 26 clips, 1 dibujado, 2123 KB.
- **Láminas:** [vistas](edrec/turnaround.webp) · [clips](edrec/clips.webp) · [cinemática](edrec/cinematic.webp) · [en el juego](edrec/game.webp).
- **Estado:** PASS. Ya no queda ningún trozo de tela flotando en los ataques ni en el render de cripta, y redoma, monóculo y alambique lo identifican en el juego. Detalles menores: la axila de la chaqueta acaba en picos (fotogramas 9 y 13) y el mandil se abomba en la cadera (fotograma 10).

<a id="borrowed_face"></a>

### Rostro Prestado, Coleccionista de caras · `borrowed_face`

![Rostro Prestado](borrowed_face/cinematic.webp)

*No tiene cara, así que lleva las que ha pedido prestadas. Entra en las compañías como ese al que nadie recuerda haber contado.*

- **Referencia:** REF-26. **Papel:** Debilita cuerpo a cuerpo. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** cortesano de cabeza lisa que lleva puestas las caras de otros
- **Materiales y paleta:** cera, cuatro pieles distintas, brocado ciruela y oro
- **Equipo:** espejo de mano, navaja y las caras de repuesto al cinto
- **En las reglas:** vida 5, movimiento 5, defensa acero. Mano prestada (carmesí, Debilitado).
- **Modelo:** [`borrowed_face.glb`](../../../apps/web/public/assets/models/characters/borrowed_face.glb), 50.716 triángulos, 28 huesos, 26 clips, 1 dibujado, 2007 KB.
- **Láminas:** [vistas](borrowed_face/turnaround.webp) · [clips](borrowed_face/clips.webp) · [cinemática](borrowed_face/cinematic.webp) · [en el juego](borrowed_face/game.webp).
- **Estado:** PASS. El reflejo del espejo ya es plano, queda dentro del marco y se entiende en el juego; caretas, mangas y agarre aguantan los clips. Detalles menores: algún retal suelto junto a la cintura (fotogramas 7 y 13) y los cordones de las caretas levantados en el aire detrás del cinto (fotogramas 9 y 12).

<a id="bell_golem"></a>

### Gólem de Campana, Bronce que aún toca · `bell_golem`

![Gólem de Campana](bell_golem/cinematic.webp)

*La campana mayor de Vallegrís, descolgada y con piernas. No tiene voz propia: cada golpe que recibe da la hora.*

- **Referencia:** REF-27. **Papel:** Grande, empuja y resiste. **Huella:** 1×2 (propuesta).
- **Anatomía y silueta:** una campana mayor con piernas de forja y dos brazos de cadena; la cabeza es el yugo
- **Materiales y paleta:** bronce con cardenillo, hierro remachado y madera vieja
- **Equipo:** el badajo, usado como puño
- **En las reglas:** vida 10, movimiento 2, defensa obsidiana. Toque de bronce (carmesí + carmesí).
- **Modelo:** [`bell_golem.glb`](../../../apps/web/public/assets/models/characters/bell_golem.glb), 62.786 triángulos, 28 huesos, 26 clips, 1 dibujado, 2611 KB.
- **Láminas:** [vistas](bell_golem/turnaround.webp) · [clips](bell_golem/clips.webp) · [cinemática](bell_golem/cinematic.webp) · [en el juego](bell_golem/game.webp).
- **Estado:** PASS. Ahora sí es una campana andante: yugo por cabeza, brazos de cadena, badajo por puño, bronce con cardenillo y hierro remachado, con peso y articulaciones correctas en los clips. Detalle menor: los ojos son dos rendijas naranjas planas (primer plano).

<a id="living_slag"></a>

### Escoria Viva, Masa de la fundición · `living_slag`

![Escoria Viva](living_slag/cinematic.webp)

*Escoria que no se enfrió nunca. Donde pisa, el suelo sigue quemando un rato.*

- **Referencia:** REF-28. **Papel:** Grande, deja un rastro ardiente. **Huella:** 1×2 (reglas).
- **Anatomía y silueta:** bloque de hombros sin cabeza, más estrecho abajo, que gotea al andar
- **Materiales y paleta:** escoria negra agrietada sobre metal fundido, vidrio y hierro a medio tragar
- **Equipo:** herramientas de la fundición atrapadas dentro
- **En las reglas:** vida 8, movimiento 3, defensa obsidiana. Puño de escoria (carmesí, Ardiendo).
- **Modelo:** [`living_slag.glb`](../../../apps/web/public/assets/models/characters/living_slag.glb), 27.972 triángulos, 28 huesos, 26 clips, 1 dibujado, 1755 KB.
- **Láminas:** [vistas](living_slag/turnaround.webp) · [clips](living_slag/clips.webp) · [cinemática](living_slag/cinematic.webp) · [en el juego](living_slag/game.webp).
- **Estado:** PARTIAL. Los puños ya son puños y las losas de los hombros conservan mejor la forma. Con el brazo derecho levantado la lava del costado sigue estirándose en vetas de goma hasta el codo (render de cripta y fotogramas 9 y 10), y la mano se curva en gancho (fotogramas 5 y 12).

<a id="pit_behemoth"></a>

### Mole del Rescoldo, Bestia de la caldera · `pit_behemoth`

![Mole del Rescoldo](pit_behemoth/cinematic.webp)

*El buey que movía la rueda de la forja honda. Cerraron el pozo y nadie se acordó de él; siguió dando vueltas.*

- **Referencia:** REF-29. **Papel:** Enorme, aplasta y abrasa. **Huella:** 2×2 (propuesta).
- **Anatomía y silueta:** buey colosal de cruz altísima con el yugo todavía puesto
- **Materiales y paleta:** pelo chamuscado, costra de escoria con brasas y cuerno
- **Equipo:** yugo, cadenas y un trozo de la rueda
- **En las reglas:** vida 16, movimiento 3, defensa obsidiana + ceniza. Pisotón de rescoldo (carmesí + carmesí + carmesí, Ardiendo); Erupción de ceniza (carmesí + carmesí, alcance 8, Ardiendo).
- **Modelo:** [`pit_behemoth.glb`](../../../apps/web/public/assets/models/characters/pit_behemoth.glb), 45.996 triángulos, 24 huesos, 26 clips, 1 dibujado, 2089 KB.
- **Láminas:** [vistas](pit_behemoth/turnaround.webp) · [clips](pit_behemoth/clips.webp) · [cinemática](pit_behemoth/cinematic.webp) · [en el juego](pit_behemoth/game.webp).
- **Estado:** PASS. Buey colosal de anatomía sólida, con cruz altísima, yugo, cadenas y cuernos bien resueltos; llena su 2×2 y los clips mantienen el peso y las articulaciones. Detalles menores: el pelo chamuscado es casi piel lisa en grupa y patas (perfil y espalda) y la costra repite un dibujo de celdas muy regular, el mismo de la Escoria Viva (vista desde arriba y juego).

<a id="chalice_priestess"></a>

### Ivenna, La Sacerdotisa del Cáliz · `chalice_priestess`

![Ivenna](chalice_priestess/cinematic.webp)

*Enterró a su hermano dos veces. La segunda no pesaba nada. Desde entonces canta para que se lo devuelvan, y paga por adelantado.*

- **Referencia:** LIT-1. **Papel:** Heraldo. Paga con su sangre el rito que la rodea. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** mujer alta y serena; tres túnicas superpuestas en campana, velo hasta la cadera y una diadema de rayos como un ostensorio
- **Materiales y paleta:** paño carbón y granate con cenefa de oro labrado, máscara dorada de párpados cerrados que llora granates
- **Equipo:** cáliz del que sube la sangre en hilos y aguja de coser mortajas enhebrada en rojo
- **En las reglas:** vida 20 + 5 por héroe, movimiento 3, defensa acero. Hilo de sangre (carmesí + ámbar, alcance 4); Ofrenda (apoyo); Gran invocación (apoyo).
- **Modelo:** [`chalice_priestess.glb`](../../../apps/web/public/assets/models/characters/chalice_priestess.glb), 88.478 triángulos, 29 huesos, 26 clips, 1 dibujado, 2912 KB.
- **Láminas:** [vistas](chalice_priestess/turnaround.webp) · [clips](chalice_priestess/clips.webp) · [cinemática](chalice_priestess/cinematic.webp) · [en el juego](chalice_priestess/game.webp).
- **Estado:** PASS. Sacerdotisa de proporciones realistas, con máscara dorada de párpados cerrados que llora granates, diadema de rayos, estola bordada y el cáliz del que sube la sangre; se reconoce al instante en el juego, las dos manos sujetan bien y los clips aguantan. Detalles menores: el cordón dorado del cinturón asoma solo a trozos y sus puntas quedan al aire en la cadera derecha (perfil y render de cripta), las cadenillas se hunden en la falda y se ven como puntos sueltos (frente y 3/4), y el aro de la diadema es más ancho que la cabeza (vista alta y juego).

<a id="chalice_warden"></a>

### Custodio del Cáliz, Armadura sin nadie dentro · `chalice_warden`

![Custodio del Cáliz](chalice_warden/cinematic.webp)

*Se vaciaron por dentro para que cupiera lo que ella les pidió guardar.*

- **Referencia:** LIT-2. **Papel:** Recibe parte de los golpes de quien celebra a su lado. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** arnés vacío que anda: el yelmo es una copa y rebosa; en las juntas hay hilos donde debería haber un cuerpo
- **Materiales y paleta:** acero negro con óxido en los bordes, filetes de latón, malla y paño granate roto
- **Equipo:** maza de incensario encendida
- **En las reglas:** vida 8, movimiento 3, defensa obsidiana. Golpe de incensario (carmesí + ámbar).
- **Modelo:** [`chalice_warden.glb`](../../../apps/web/public/assets/models/characters/chalice_warden.glb), 80.568 triángulos, 28 huesos, 26 clips, 1 dibujado, 3113 KB.
- **Láminas:** [vistas](chalice_warden/turnaround.webp) · [clips](chalice_warden/clips.webp) · [cinemática](chalice_warden/cinematic.webp) · [en el juego](chalice_warden/game.webp).
- **Estado:** PASS. El yelmo en forma de copa rebosante, la ventana de cáliz del peto y la maza de incensario encendida dan una idea propia, muy legible en el juego, con acero ennegrecido creíble, proporciones realistas y buen agarre en reposo; los clips aguantan. Detalles menores: el mango de la maza se hunde en la cota de malla y su pomo dorado reaparece más abajo, separado a la vista (3/4, juego y fotograma 14), la malla se estira por delante, con una costura vertical y lascas (frente y render de cripta), hace un escalón rígido en la cadera (perfil), y el yelmo tiene alguna esquirla negra sobre los ojos (primer plano).

<a id="risen_penitent"></a>

### Renacido, Llamado antes de tiempo · `risen_penitent`

![Renacido](risen_penitent/cinematic.webp)

*Lleva la mortaja con la que lo enterraron y contesta a los rezos con medio compás de retraso.*

- **Referencia:** LIT-3. **Papel:** Sale de la sangre que nadie borra. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** muerto encorvado dentro de su sudario, con los brazos abiertos y los pies descalzos
- **Materiales y paleta:** lino sucio de tierra, vendas y piel gris con las marcas del rito todavía abiertas
- **Equipo:** chapa de plomo del osario y sello de cera
- **En las reglas:** vida 3, movimiento 3, defensa ceniza. Mano de mortaja (carmesí, Debilitado).
- **Modelo:** [`risen_penitent.glb`](../../../apps/web/public/assets/models/characters/risen_penitent.glb), 60.458 triángulos, 28 huesos, 26 clips, 1 dibujado, 2244 KB.
- **Láminas:** [vistas](risen_penitent/turnaround.webp) · [clips](risen_penitent/clips.webp) · [cinemática](risen_penitent/cinematic.webp) · [en el juego](risen_penitent/game.webp).
- **Estado:** PASS. Muerto encorvado con el sudario roto y manchado, vendas en brazos y espinillas, pies descalzos, regueros de sangre en el vientre y una cara creíble de ojos sangrantes y boca abierta con dientes rotos; las piernas salen limpias bajo los jirones, se lee en el juego y los clips aguantan. Detalles menores: la mano izquierda se hunde en el muslo, donde solo asoman el pulgar y la punta de un dedo (frente y 3/4), y en la tela de la cadera (fotogramas 2 y 3), un trocito de venda flota suelto junto al codo izquierdo (render de cripta y fotograma 9) y el sudario de la cabeza recuerda a una melena larga (clips).

<a id="ash_watch"></a>

### Vigía de Ceniza, Farolero de la Orden · `ash_watch`

![Vigía de Ceniza](ash_watch/cinematic.webp)

*Apunta en una libreta quién entra y quién sale. La primera columna tiene once páginas. La segunda, tres líneas.*

- **Referencia:** CRI-1. **Papel:** Guarda las estaciones y dispara desde lejos. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** farolero de pie, vertical y quieto: capucha corta y una máscara de loza que no parpadea, remendada con cobre; ascuas al fondo de las lentes
- **Materiales y paleta:** loza vidriada y craquelada, fieltro negro, cuero y cobre con hollín
- **Equipo:** pértiga de gancho con farol encendido, brigantina de baldosas, llaves y aceitera
- **En las reglas:** vida 5, movimiento 3, defensa acero. Farol de pavesas (ámbar, alcance 5).
- **Modelo:** [`ash_watch.glb`](../../../apps/web/public/assets/models/characters/ash_watch.glb), 90.364 triángulos, 28 huesos, 26 clips, 1 dibujado, 2848 KB.
- **Láminas:** [vistas](ash_watch/turnaround.webp) · [clips](ash_watch/clips.webp) · [cinemática](ash_watch/cinematic.webp) · [en el juego](ash_watch/game.webp).
- **Estado:** PASS. Las lascas que flotaban junto al cinto y bajo las axilas han desaparecido. La máscara de loza bajo la capucha y la pértiga con farol dan una silueta vertical propia, muy legible en su mapa, con proporciones realistas y buen agarre. Detalles menores: el extremo de la pértiga se hunde en la falda (fotogramas 8 y 9), la rodilla izquierda asoma a través de la casaca (perfil, 3/4 y juego), el peto parece un muro de ladrillo y la capucha cae hasta el pecho, más larga de lo pedido.

<a id="slag_hound"></a>

### Sabueso de Escoria, Lo que rebosó del molde · `slag_hound`

![Sabueso de Escoria](slag_hound/cinematic.webp)

*Los fundieron para que oliesen el vidrio caliente. Duermen junto al horno, y por la mañana hay que despegarlos del suelo.*

- **Referencia:** CRI-2. **Papel:** Rápido, va a por quien lleva la carga. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** cuadrúpedo bajo de escoria enfriada a medias; bandas de loza en el lomo, media calavera de máscara y dos respiraderos tras las orejas
- **Materiales y paleta:** escoria negra con grietas al rojo, loza craquelada y pasadores de cobre
- **Equipo:** nada: garras de hierro y la boca encendida
- **En las reglas:** vida 4, movimiento 6, defensa ceniza. Dentellada de escoria (carmesí, Ardiendo).
- **Modelo:** [`slag_hound.glb`](../../../apps/web/public/assets/models/characters/slag_hound.glb), 44.500 triángulos, 25 huesos, 26 clips, 1 dibujado, 2288 KB.
- **Láminas:** [vistas](slag_hound/turnaround.webp) · [clips](slag_hound/clips.webp) · [cinemática](slag_hound/cinematic.webp) · [en el juego](slag_hound/game.webp).
- **Estado:** PASS. La boca ya es una boca: colmillos separados arriba y abajo, garganta honda con la brasa al fondo y ojos limpios que brillan en el juego. Cuadrúpedo bajo y largo de placas de loza sobre escoria, con las cuatro patas legibles y clips que aguantan. Detalles menores: de frente y a distancia los dientes de abajo todavía dibujan un marco cuadrado (frente y fotogramas 11 y 16), los discos de los hombros parecen tapas pegadas y una placa del lomo tiene un agujero en el borde (render de cripta).

<a id="soot_automaton"></a>

### Autómata de Hollín, El fogonero que no se cansa · `soot_automaton`

![Autómata de Hollín](soot_automaton/cinematic.webp)

*El primero lo construyeron para sustituir a un hombre. Al hombre lo pusieron dentro, para que le enseñara.*

- **Referencia:** CRI-3. **Papel:** Se cierra, marca el suelo y luego embiste. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** horno que anda: panza de caldera con parrilla encendida, hombro derecho de cúpula y el izquierdo de tejas, chimenea alta y otra rota
- **Materiales y paleta:** hierro remachado con óxido, loza en muslos y antebrazo, fuelles de cuero
- **Equipo:** puño de pistón, tenaza de tres dedos, termómetro y la pala del fogonero a la espalda
- **En las reglas:** vida 10, movimiento 3, defensa obsidiana. Puño de émbolo (carmesí + carmesí); Boca del horno (carmesí + carmesí, alcance 5, Ardiendo).
- **Modelo:** [`soot_automaton.glb`](../../../apps/web/public/assets/models/characters/soot_automaton.glb), 91.568 triángulos, 28 huesos, 26 clips, 1 dibujado, 2881 KB.
- **Láminas:** [vistas](soot_automaton/turnaround.webp) · [clips](soot_automaton/clips.webp) · [cinemática](soot_automaton/cinematic.webp) · [en el juego](soot_automaton/game.webp).
- **Estado:** PASS. La manguera va ahora sujeta del brazo al antebrazo y acompaña al codo en todos los fotogramas en que se ve. Un horno andante con peso de verdad: caldera remachada, fuelles a los lados, puño de prensa contra pinza, hombros desiguales y manómetro visible en su mapa. Detalles menores: desde la cámara del juego el fuego de la rejilla no se ve y el ojo queda apagado, la manguera hace un codo brusco que sobresale tras el puño (fotograma 9) y el hombro de loza parece un cojín acolchado (primer plano).

<a id="vhar"></a>

### Vhar, Custodio del Crisol · `vhar`

![Vhar](vhar/cinematic.webp)

*Entró de aprendiz con las manos enteras. La Orden le fue cambiando lo que se quemaba por cerámica, pieza a pieza, y él nunca preguntó cuántas quedaban.*

- **Referencia:** CRI-4. **Papel:** Heraldo. Alimenta la presión y, si lo sorprenden haciéndolo, se agrieta. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** viejo ancho con media cabeza, un brazo y una pierna rehechos en loza y cosidos con grapas de cobre; peto agrietado con la colada dentro
- **Materiales y paleta:** hierro oscuro laminado, loza craquelada, malla, mandil quemado y manto corto color vino
- **Equipo:** báculo corto con un crisol torcido y lleno en la punta; posturas propias al canalizar, sobrecalentarse y agrietarse
- **En las reglas:** vida 10 + 5 por héroe, movimiento 3, defensa acero. Báculo del crisol (carmesí + ámbar, Ardiendo); Cucharada de metal (ámbar + ámbar, alcance 6); Lluvia de cerámica (carmesí + carmesí, alcance 8, Ardiendo); Alimentar el crisol (apoyo).
- **Modelo:** [`vhar.glb`](../../../apps/web/public/assets/models/characters/vhar.glb), 119.472 triángulos, 28 huesos, 29 clips, 1 dibujado, 3679 KB.
- **Láminas:** [vistas](vhar/turnaround.webp) · [clips](vhar/clips.webp) · [cinemática](vhar/cinematic.webp) · [en el juego](vhar/game.webp).
- **Estado:** PASS. Media cara de loza grapada a la carne quemada, coraza agrietada con brasa dentro, capa corta color vino y báculo de crisol: un jefe propio, con cuatro perfiles distintos y posturas que se distinguen en el juego, sobre todo la de rodillas. Los jirones de las axilas casi han desaparecido. Detalles menores: dos migas siguen flotando delante del pecho (fotogramas 3, 5 y 16), el asta se hunde en el mandil (fotogramas 4, 6 y 11) y la mano izquierda no llega a cerrarse sobre ella (frente y fotograma 11), el sobrecalentamiento no se ve más caliente que la guardia (juego), la capa hace un canto rígido en el hombro (perfil) y el mandil es una lámina lisa de textura borrosa (frente). Corregido después de esta revisión, sin volver a pasarla: las migas del pecho y el brillo del sobrecalentamiento.

<a id="veyr"></a>

### Veyr, Custodio de las Brasas · `veyr`

![Veyr](veyr/cinematic.webp)

*Arrizon le encargó que recordase por él. Leyó el archivo entero, trece veces, y a la decimotercera entendió por qué se lo habían encargado a otro.*

- **Referencia:** CAL-1. **Papel:** Heraldo. Arrastra con sus cadenas, marca el suelo con brasas y cierra pasos con ceniza. **Huella:** 1×1 (propuesta).
- **Anatomía y silueta:** archivero muy alto y estrecho bajo una capucha; una máscara lisa de piedra negra sin boca, rajada sobre un ojo, y el pecho abierto con una brasa dentro
- **Materiales y paleta:** piedra negra pulida, hierro clavado a trozos, lana quemada por el bajo y hojas de registro cosidas a los hombros como tejas
- **Equipo:** báculo con un cuenco de brasas y un candado, cadena de archivo por el pecho y el brazo, cinturón de ocho sellos de lacre y un registro encadenado a la cadera
- **En las reglas:** vida 10 + 4 por héroe, movimiento 3, defensa acero. Látigo de cadenas (carmesí + carmesí, alcance 2); Erupción de ceniza (carmesí + carmesí, alcance 8, Ardiendo).
- **Modelo:** [`veyr.glb`](../../../apps/web/public/assets/models/characters/veyr.glb), 112.766 triángulos, 28 huesos, 26 clips, 1 dibujado, 3739 KB.
- **Láminas:** [vistas](veyr/turnaround.webp) · [clips](veyr/clips.webp) · [cinemática](veyr/cinematic.webp) · [en el juego](veyr/game.webp).
- **Estado:** PASS. Máscara de piedra negra partida por una grieta de brasa, torso de placas irregulares sobre ascua viva, cadenas, lacres por delante y por detrás y báculo de brasero: un jefe propio, de proporciones humanas, que en su sala se lee encendido incluso de lejos. La esclavina de papel va cosida a su tela y acompaña a los dos brazos en todos los clips, y ni al andar ni al caer asoman las piernas por la túnica. Corregidos después de la revisión y mirados de cerca por su autor, sin otra revisión independiente: el bulto de tela que atravesaba una hoja del hombro izquierdo y la muesca de la coronilla de la capucha. Detalles menores: el bajo trasero de la túnica, ya más suave, todavía dobla a la altura de la pantorrilla al andar, la cadena del candado no cuelga (fotogramas 7, 10 y 12) y mangas y capucha se ven lisas, sin trama de tela, junto al fuego (archivo).

<a id="eliza"></a>

### Lady Eliza Farrow, La Señora de Kastellion · `eliza`

![Lady Eliza Farrow](eliza/cinematic.webp)

*Se casó de rojo y no se ha vuelto a cambiar. El corazón se le paró aquella misma noche; el hambre, no.*

- **Referencia:** SAR-1. **Papel:** Vampira. Atraviesa a quien se le ponga delante. **Huella:** 1×1 (reglas).
- **Anatomía y silueta:** dama erguida de falda ancha hasta el suelo, mangas de farol y un cuello alto abierto en abanico detrás de la cabeza; moño y melena negra a la espalda
- **Materiales y paleta:** terciopelo carmesí, seda negra adamascada con estrellas de oro y piel sin sangre
- **Equipo:** estoque de lazo en la derecha, tiara de espinas de plata con un rubí, gargantilla y cinturón de cuentas
- **En las reglas:** vida 8 + 3 por héroe, movimiento 5, defensa acero. Estoque de novia (ámbar).
- **Modelo:** [`eliza.glb`](../../../apps/web/public/assets/models/characters/eliza.glb), 77.998 triángulos, 28 huesos, 26 clips, 1 dibujado, 2656 KB.
- **Láminas:** [vistas](eliza/turnaround.webp) · [clips](eliza/clips.webp) · [cinemática](eliza/cinematic.webp) · [en el juego](eliza/game.webp).
- **Estado:** PASS. Cara pálida, cuello alto, estoque y vestido rojo se leen sin duda en el juego. Cae rígida hacia delante con la falda entera y las botas ya no asoman en ninguna captura de la partida. Detalles menores: la falda queda en el suelo tiesa como una caja plisada, se ven muescas de piel clara en los hombros y no se descarta que una bota asome un instante al empezar a caer.

<a id="forge_cinder"></a>

### Cenizón de Fragua, Lo que quedó encendido · `forge_cinder`

![Cenizón de Fragua](forge_cinder/cinematic.webp)

*Cuando apagaron la forja honda barrieron la escoria hacia un rincón. Un puñado se negó a enfriarse y aprendió a andar con tres patas.*

- **Referencia:** MON-001. **Papel:** Marca el suelo y lo quema. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** cuerpecillo de escoria hueca sobre tres patas de carbón; una cara que nadie talló
- **Materiales y paleta:** escoria agrietada, carbón y brasa ámbar en las juntas
- **Equipo:** un clavo que se tragó y su penacho de humo
- **En las reglas:** vida 5, movimiento 4, defensa ceniza. Escupitajo de escoria (ámbar, alcance 5); Brasero vivo (apoyo); Pies de brasa (apoyo).
- **Brasero vivo:** Marca una casilla visible a 3. Al empezar su próximo turno, quien siga en ella sufre 1 de daño y la marca se apaga. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`, `damage`; en pantalla casillas naranjas, texto al pasar el cursor y crónica)
- **Pies de brasa:** Si empieza su turno sobre terreno incandescente o junto a él, gana 1 de movimiento ese turno.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 5 / 7 / 7 / 9 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forge, volcano, mine.
- **Modelo:** [`forge_cinder.glb`](../../../apps/web/public/assets/models/characters/forge_cinder.glb), 31.438 triángulos, 21 huesos, 26 clips, 1 dibujado, 2263 KB.
- **Láminas:** [vistas](forge_cinder/turnaround.webp) · [clips](forge_cinder/clips.webp) · [cinemática](forge_cinder/cinematic.webp) · [en el juego](forge_cinder/game.webp).
- **Estado:** PARTIAL. Se reconoce como criatura de fragua por la escoria agrietada con brasa en las juntas y se lee en el juego. El humo es una trenza maciza que parece una cola o un tentáculo, las patas son bloques casi iguales apilados como cuentas y no aparece ninguna cara (todas las vistas); bajo el cuerpo flotan esquirlas sueltas (perfil y render de cripta).

<a id="ledge_sentinel"></a>

### Centinela de la Cornisa, Gárgola de chapa · `ledge_sentinel`

![Centinela de la Cornisa](ledge_sentinel/cinematic.webp)

*La pusieron en la cornisa para espantar a los cuervos. Lleva ochenta inviernos mirando la escalera y ya no distingue.*

- **Referencia:** MON-002. **Papel:** Grande, pelea desde lo alto. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** autómata erguido de yelmo ciego; el manto son placas rectangulares articuladas como alas
- **Materiales y paleta:** bronce con cardenillo y hierro oscuro
- **Equipo:** pica corta y el trozo de cornisa que se trajo al bajar
- **En las reglas:** vida 8, movimiento 4, defensa acero. Pico de cizalla (ámbar); Ancla de hierro (apoyo); Aleteo de láminas (apoyo).
- **Ancla de hierro:** Si termina su turno en una casilla más alta que las de alrededor, gana Escudado 1 hasta su próximo turno. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Aleteo de láminas:** Una vez por turno el primer desnivel no le cuesta: gana 1 de movimiento si empieza junto a una casilla más alta.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** tower, mountain, ruins.
- **Modelo:** [`ledge_sentinel.glb`](../../../apps/web/public/assets/models/characters/ledge_sentinel.glb), 83.540 triángulos, 32 huesos, 26 clips, 1 dibujado, 3000 KB.
- **Láminas:** [vistas](ledge_sentinel/turnaround.webp) · [clips](ledge_sentinel/clips.webp) · [cinemática](ledge_sentinel/cinematic.webp) · [en el juego](ledge_sentinel/game.webp).
- **Estado:** PARTIAL. El bronce con cardenillo y las alas de placas rectangulares funcionan, y las dos manos sujetan la pica. Los hombros son esferas lisas e infladas, de muñeco articulado (frente, render de cripta y fotograma 5), y en lugar del yelmo ciego del concepto lleva un pico de águila con ojos encendidos (primer plano).

<a id="brine_crab"></a>

### Crustáceo de la Salmuera, Señor de los canales ciegos · `brine_crab`

![Crustáceo de la Salmuera](brine_crab/cinematic.webp)

*Se metió de joven en el depósito de sal y creció hasta que ninguna reja lo dejó salir. Ahora la reja la lleva puesta.*

- **Referencia:** MON-003. **Papel:** Enorme, sujeta el paso. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** crustáceo bajo y ancho, una pinza de triturar y otra de cortar
- **Materiales y paleta:** caparazón pálido, sal cristalizada en cubos y juntas rosadas
- **Equipo:** algas y la costra de sal que usa de casa
- **En las reglas:** vida 12, movimiento 2, defensa acero. Pinza de arrastre (carmesí); Presa lateral (apoyo); Caparazón basculante (apoyo).
- **Presa lateral:** Cuando su pinza hiere, arrastra al objetivo 1 casilla libre de lado. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Caparazón basculante:** Si no se mueve en su turno, gana Escudado 1 hasta el siguiente.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 12 / 17 / 16 / 21 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, coast, cave.
- **Modelo:** [`brine_crab.glb`](../../../apps/web/public/assets/models/characters/brine_crab.glb), 43.370 triángulos, 40 huesos, 26 clips, 1 dibujado, 2224 KB.
- **Láminas:** [vistas](brine_crab/turnaround.webp) · [clips](brine_crab/clips.webp) · [cinemática](brine_crab/cinematic.webp) · [en el juego](brine_crab/game.webp).
- **Estado:** PASS. Cangrejo creíble, con dos pinzas distintas, cubos de sal en el caparazón y algas colgando; llena su 2×2 y se reconoce al instante en el juego. Detalles menores: patas y pinzas algo lisas y manchas de color un poco grandes (render de cripta).

<a id="carrion_wader"></a>

### Mariscador Carroñero, Zancuda de las aguas malas · `carrion_wader`

![Mariscador Carroñero](carrion_wader/cinematic.webp)

*Sigue a los ejércitos por la orilla. Cuando los hombres empiezan a hablar bajo, se acerca.*

- **Referencia:** MON-004. **Papel:** Grande, entra y sale del agua. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** zancuda enorme de cuello en ese; las alas se le quedaron en muñones
- **Materiales y paleta:** piel gris húmeda, patas negras y pico de concha partida
- **Equipo:** ninguno
- **En las reglas:** vida 7, movimiento 5, defensa ceniza. Pico de concha (ámbar); Zambullida (apoyo); Marca de limo (apoyo).
- **Zambullida:** Pasa de una casilla de agua a otra conectada, a 3 como mucho, sin atravesar figuras. (disparador en su turno, dentro del agua; duración inmediata; coste 1 de sus 2 acciones; objetivo una casilla libre a 3; límite su bloque entero debe caber; eventos `moved`; en pantalla movimiento y crónica)
- **Marca de limo:** Si ataca el turno en que sale del agua, señala al objetivo: el siguiente ataque de un aliado suyo hace +1 de daño.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, marsh, coast.
- **Modelo:** [`carrion_wader.glb`](../../../apps/web/public/assets/models/characters/carrion_wader.glb), 45.688 triángulos, 24 huesos, 26 clips, 1 dibujado, 2246 KB.
- **Láminas:** [vistas](carrion_wader/turnaround.webp) · [clips](carrion_wader/clips.webp) · [cinemática](carrion_wader/cinematic.webp) · [en el juego](carrion_wader/game.webp).
- **Estado:** PASS. Ave zancuda creíble, con cuello en S, alas reducidas a muñones, patas negras muy finas y pico partido con dientes; se distingue de cualquier otra figura en el juego y los clips salen limpios. Detalle menor: cuello y pico algo brillantes en el primer plano.

<a id="soot_seer"></a>

### Adivina de Hollín, Lectora de chimeneas · `soot_seer`

![Adivina de Hollín](soot_seer/cinematic.webp)

*Lee el hollín como otros leen las manos. A los que pagan les miente; a los que van a morir, no.*

- **Referencia:** MON-005. **Papel:** Guía el golpe de los suyos. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** mujer menuda envuelta en lino quemado; una máscara sin boca por cara
- **Materiales y paleta:** lino carbonizado, cerámica esmaltada y pigmento
- **Equipo:** cuencos de hollín y ocre, y la escobilla con que lee
- **En las reglas:** vida 6, movimiento 3, defensa ceniza. Dardo de hollín (ámbar, alcance 5); Augurio (apoyo); Niebla votiva (apoyo).
- **Augurio:** Un aliado visible a 3 puede volver a tirar un dado de potencia en su próximo ataque. (disparador en su turno; duración una activación; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 3; límite no se acumula sobre la misma figura; eventos `log`; en pantalla crónica y estado de la figura)
- **Niebla votiva:** Una vez por ronda, si muere un aliado a su lado, queda en su casilla un humo que dura una ronda y no tapa la vista.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 6 / 9 / 8 / 11 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** cult, city, ruins.
- **Modelo:** [`soot_seer.glb`](../../../apps/web/public/assets/models/characters/soot_seer.glb), 56.494 triángulos, 29 huesos, 26 clips, 1 dibujado, 2345 KB.
- **Láminas:** [vistas](soot_seer/turnaround.webp) · [clips](soot_seer/clips.webp) · [cinemática](soot_seer/cinematic.webp) · [en el juego](soot_seer/game.webp).
- **Estado:** PARTIAL. La mancha blanca de la capucha ha desaparecido y la llama ya tiene degradado y lenguas, pero no está unida al cuenco: en la cripta flota por encima con un hueco visible. Además gira con la mano, así que en reposo arde de lado (perfil y vista alta) y en la captura de juego cuelga hacia abajo.

<a id="carver_beetle"></a>

### Escarabajo Trinchador, Barrena de galería · `carver_beetle`

![Escarabajo Trinchador](carver_beetle/cinematic.webp)

*Los mineros lo criaban para abrir vetas. Nadie le enseñó dónde acababa la piedra y empezaban ellos.*

- **Referencia:** MON-006. **Papel:** Grande, carga en línea recta. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** escarabajo largo de mandíbula en cuña
- **Materiales y paleta:** élitros negros estriados y patas de brillo cobrizo
- **Equipo:** ninguno
- **En las reglas:** vida 9, movimiento 4, defensa ceniza. Cuerno trinchador (carmesí); Cuña articulada (apoyo); Resina dura (apoyo).
- **Cuña articulada:** Avanza hasta 2 casillas en línea recta y ataca a quien quede a su lado. No atraviesa figuras ni puertas. (disparador en su turno; duración inmediata; coste 1 de sus 2 acciones; objetivo un héroe al final de una carrera recta de 2; límite avanza y golpea en la misma acción; no cruza figuras ni terreno mortal; eventos `moved`, `attack`; en pantalla movimiento, dados y crónica)
- **Resina dura:** Una vez por ronda, si lo hieren a distancia, el siguiente daño que reciba esa ronda baja en 1.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 9 / 13 / 12 / 16 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** mine, cave, ruins.
- **Modelo:** [`carver_beetle.glb`](../../../apps/web/public/assets/models/characters/carver_beetle.glb), 41.000 triángulos, 30 huesos, 26 clips, 1 dibujado, 1548 KB.
- **Láminas:** [vistas](carver_beetle/turnaround.webp) · [clips](carver_beetle/clips.webp) · [cinemática](carver_beetle/cinematic.webp) · [en el juego](carver_beetle/game.webp).
- **Estado:** PASS. Escarabajo sólido: élitros negros acanalados, patas cobrizas y mandíbulas grandes que se abren en el ataque; llena su 1×2 y se lee a la primera en el juego. Detalles menores: patas algo tubulares y una mancha clara en el borde de los élitros (render de cripta).

<a id="crag_stalker"></a>

### Acechadora de Riscos, Rapaz de las peñas · `crag_stalker`

![Acechadora de Riscos](crag_stalker/cinematic.webp)

*Anida donde se despeñan las mulas. Ha aprendido que con un empujón no hace falta esperar.*

- **Referencia:** MON-007. **Papel:** Salta, araña y se retira. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** ave de presa a cuatro patas, con membranas finas entre los miembros
- **Materiales y paleta:** pluma gris y hueso, membrana de pizarra y pico oscuro
- **Equipo:** ninguno
- **En las reglas:** vida 6, movimiento 5, defensa ceniza. Garras de risco (ámbar); Salto de risco (apoyo); Garras de retirada (apoyo).
- **Salto de risco:** En vez de caminar salta hasta 2 casillas a la vista, por encima de lo que haya, y ataca al caer. (disparador en su turno; duración inmediata; coste 1 de sus 2 acciones; objetivo un héroe al final de un salto de 2; límite avanza y golpea en la misma acción; no cruza figuras ni terreno mortal; eventos `moved`, `attack`; en pantalla movimiento, dados y crónica)
- **Garras de retirada:** Después de atacar puede retroceder 1 casilla si no ha saltado ese turno.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 6 / 9 / 8 / 11 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** mountain, forest, tower.
- **Modelo:** [`crag_stalker.glb`](../../../apps/web/public/assets/models/characters/crag_stalker.glb), 34.992 triángulos, 32 huesos, 26 clips, 1 dibujado, 2097 KB.
- **Láminas:** [vistas](crag_stalker/turnaround.webp) · [clips](crag_stalker/clips.webp) · [cinemática](crag_stalker/cinematic.webp) · [en el juego](crag_stalker/game.webp).
- **Estado:** PARTIAL. El ave de presa sobre cuatro patas se reconoce y la cabeza está bien resuelta. El plumaje del cuerpo es un ruido rugoso que parece piedra o corcho (primer plano, 3/4 y render de cripta), y las alas plegadas quedan como placas rígidas que se cruzan sobre el lomo y ensucian la silueta en el juego y en la vista trasera.

<a id="sump_larva"></a>

### Larva del Sumidero, Cría de lo que tapona el desagüe · `sump_larva`

![Larva del Sumidero](sump_larva/cinematic.webp)

*El pocero dijo que era solo un atasco. Bajó con una pértiga, y subió la pértiga.*

- **Referencia:** MON-008. **Papel:** Grande, enfanga el paso. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** gusano grueso de anillos marcados, erguido por delante
- **Materiales y paleta:** carne translúcida, barro seco en los pliegues y puntos turquesa que alumbran
- **Equipo:** ninguno
- **En las reglas:** vida 8, movimiento 3, defensa acero. Embate de limo (ámbar); Fango vivo (apoyo); Muda protectora (apoyo).
- **Fango vivo:** Ensucia una casilla a su lado durante una ronda: la primera figura que entre gasta 1 de movimiento más. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 1; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; se gasta al pisarla; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Muda protectora:** La primera vez que baja a la mitad de su vida suelta un cascarón que no estorba y se queda con Escudado 1.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, marsh, mine.
- **Modelo:** [`sump_larva.glb`](../../../apps/web/public/assets/models/characters/sump_larva.glb), 29.500 triángulos, 13 huesos, 26 clips, 1 dibujado, 1306 KB.
- **Láminas:** [vistas](sump_larva/turnaround.webp) · [clips](sump_larva/clips.webp) · [cinemática](sump_larva/cinematic.webp) · [en el juego](sump_larva/game.webp).
- **Estado:** PARTIAL. Gusano anillado de carne pálida que levanta bien la parte delantera (fotogramas 6, 8 y 13). Los puntos luminosos son bolas turquesa lisas al final de unas antenas, con aspecto de juguete, y de frente la cabeza es un bulto sin boca legible (primer plano); el barro son manchas borrosas y en el render de cripta el cuerpo solo apoya en un punto.

<a id="tithe_robber"></a>

### Salteador del Diezmo, Cobrador de caminos · `tithe_robber`

![Salteador del Diezmo](tithe_robber/cinematic.webp)

*Lleva la máscara del recaudador al que colgó. Pide lo mismo que pedía él, y con los mismos modales.*

- **Referencia:** MON-009. **Papel:** A distancia, se cubre y releva. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** hombre encorvado bajo una capucha encerada
- **Materiales y paleta:** lona, cuero gastado y latón
- **Equipo:** ballesta de madera torcida, máscara de latón y la bolsa del diezmo
- **En las reglas:** vida 6, movimiento 4, defensa ceniza. Virote del diezmo (ámbar, alcance 5); Tiro desde parapeto (apoyo); Mano de relevo (apoyo).
- **Tiro desde parapeto:** Si empieza su turno junto a un muro o un obstáculo, gana 1 de movimiento antes de disparar. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Mano de relevo:** Una vez por ronda, si un héroe lo tiene al lado, cambia de sitio con un aliado contiguo del mismo tamaño que pelee cuerpo a cuerpo.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 6 / 9 / 8 / 11 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** road, city, ruins.
- **Modelo:** [`tithe_robber.glb`](../../../apps/web/public/assets/models/characters/tithe_robber.glb), 63.458 triángulos, 28 huesos, 26 clips, 1 dibujado, 2195 KB.
- **Láminas:** [vistas](tithe_robber/turnaround.webp) · [clips](tithe_robber/clips.webp) · [cinemática](tithe_robber/cinematic.webp) · [en el juego](tithe_robber/game.webp).
- **Estado:** PASS. Hombre encorvado con capucha encerada, máscara de latón y ballesta de madera torcida bien sujeta; anatomía, telas y clips aguantan y se lee en el juego. Detalles menores: figura muy oscura y la nariz asoma por debajo de la máscara en el primer plano.

<a id="vault_echo"></a>

### Eco de la Bóveda, Última nota de un coro · `vault_echo`

![Eco de la Bóveda](vault_echo/cinematic.webp)

*Cuarenta monjes cantaron mientras tapiaban la puerta. Esto es lo que todavía no ha terminado de sonar.*

- **Referencia:** MON-010. **Papel:** A distancia, frena a los héroes. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** una campana partida que flota con jirones de vidrio y polvo; debajo no hay cuerpo
- **Materiales y paleta:** bronce viejo, vidrio azulado y ceniza en suspensión
- **Equipo:** el badajo, que ya no toca nada
- **En las reglas:** vida 7, movimiento 3, defensa acero. Esquirla sonora (ámbar, alcance 5); Campanada sorda (apoyo); Forma fluctuante (apoyo).
- **Campanada sorda:** Marca 2 casillas contiguas a la vista. Al empezar su próximo turno, los héroes que sigan en ellas pierden 1 de movimiento. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Forma fluctuante:** Una vez por ronda, si un ataque lo falla, se desliza 1 casilla libre.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** crypt, temple, ruins.
- **Modelo:** [`vault_echo.glb`](../../../apps/web/public/assets/models/characters/vault_echo.glb), 64.680 triángulos, 28 huesos, 26 clips, 1 dibujado, 2694 KB.
- **Láminas:** [vistas](vault_echo/turnaround.webp) · [clips](vault_echo/clips.webp) · [cinemática](vault_echo/cinematic.webp) · [en el juego](vault_echo/game.webp).
- **Estado:** PARTIAL. La campana de bronce con cardenillo y los jirones de vidrio son buenos y la figura es única. El polvo es una cola gris maciza con forma de zanahoria y un aro de bolitas que parece un collar de cuentas (todas las vistas); la cara blanca atraviesa la pared de la campana al atacar (fotogramas 6 a 10 y render de cripta).

<a id="ossuary_archer"></a>

### Tirador de Osario, Costillas y tendón · `ossuary_archer`

![Tirador de Osario](ossuary_archer/cinematic.webp)

*El arco es de su propia clavícula. La cuerda, de alguien a quien quería.*

- **Referencia:** MON-011. **Papel:** A distancia, prepara el tiro. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** esqueleto incompleto en postura de tiro
- **Materiales y paleta:** hueso erosionado, vendas endurecidas y madera pálida
- **Equipo:** arco de tejo y carcaj liso
- **En las reglas:** vida 5, movimiento 3, defensa ceniza. Arco de clavícula (ámbar, alcance 6); Cuerda funeraria (apoyo); Restos sueltos (apoyo).
- **Cuerda funeraria:** Prepara el tiro: su próximo ataque gana 1 de alcance. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo ella misma; límite no se acumula; eventos `log`, `status`; en pantalla crónica y estado de la figura)
- **Restos sueltos:** Al morir deja sus huesos en la casilla durante una ronda. No estorban a nadie.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 5 / 7 / 7 / 9 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** crypt, graveyard, tower.
- **Modelo:** [`ossuary_archer.glb`](../../../apps/web/public/assets/models/characters/ossuary_archer.glb), 42.492 triángulos, 28 huesos, 26 clips, 1 dibujado, 2222 KB.
- **Láminas:** [vistas](ossuary_archer/turnaround.webp) · [clips](ossuary_archer/clips.webp) · [cinemática](ossuary_archer/cinematic.webp) · [en el juego](ossuary_archer/game.webp).
- **Estado:** PARTIAL. Buen esqueleto vendado con aljaba, legible en el juego. No llega a tensar el arco: lleva la flecha en el puño como una daga, la cuerda cuelga rota en trozos (frente, 3/4 y fotograma 6) y el arco atraviesa la pelvis y la pierna en los fotogramas 7 y 8 y le cruza la cara en el 13 y en el render de cripta.

<a id="walking_vault"></a>

### Bóveda Ambulante, Cripta que se cansó de esperar · `walking_vault`

![Bóveda Ambulante](walking_vault/cinematic.webp)

*Una familia entera, su capilla y la deuda con el cantero. La deuda es lo que la mueve.*

- **Referencia:** MON-012. **Papel:** Enorme, protege a los suyos. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** un sarcófago sobre cuatro patas de piedra, más ancho que cualquier puerta
- **Materiales y paleta:** basalto, plomo en las grietas y talla propia
- **Equipo:** su tapa, que no acaba de cerrar
- **En las reglas:** vida 15, movimiento 2, defensa acero. Golpe de dintel (ámbar); Custodia de dintel (apoyo); Paso de carga (apoyo).
- **Custodia de dintel:** Una vez por ronda, cuando hieren a un aliado contiguo, la bóveda recibe 1 de ese daño en su lugar. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Paso de carga:** Si avanza justo 1 casilla, deja detrás un polvo que dura una ronda y no estorba.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 15 / 21 / 20 / 26 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** crypt, mine, fortress.
- **Modelo:** [`walking_vault.glb`](../../../apps/web/public/assets/models/characters/walking_vault.glb), 42.500 triángulos, 20 huesos, 26 clips, 1 dibujado, 1664 KB.
- **Láminas:** [vistas](walking_vault/turnaround.webp) · [clips](walking_vault/clips.webp) · [cinemática](walking_vault/cinematic.webp) · [en el juego](walking_vault/game.webp).
- **Estado:** PARTIAL. Ya hay un hueco real bajo la tapa, pero la caja sigue deformándose como goma al atacar: la esquina delantera se abre en láminas rizadas y picos en los fotogramas 7 y 14, y en el 12 el frontal se arruga hasta perder el relieve. El basalto debería moverse rígido.

<a id="last_taper"></a>

### Vigía del Último Cirio, El que vela cuando no queda nadie · `last_taper`

![Vigía del Último Cirio](last_taper/cinematic.webp)

*Juró no dejar que se apagara el cirio del santuario. El santuario ya no está. El cirio sí.*

- **Referencia:** MON-013. **Papel:** A distancia, protege a los suyos. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** monje flaco con la cara tapada por la cera que le cayó encima
- **Materiales y paleta:** cera, túnica deshilachada y hierro
- **Equipo:** lámpara y el último cirio encendido
- **En las reglas:** vida 7, movimiento 3, defensa ceniza. Chispa de cera (ámbar, alcance 5); Cirio de vigilia (apoyo); Apagar llamas (apoyo).
- **Cirio de vigilia:** Un aliado visible a 3 gana Escudado 1. No se acumula. (disparador en su turno; duración 2 rondas o hasta absorber; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 3; límite no se acumula sobre la misma figura; eventos `status`, `log`; en pantalla crónica y estado de la figura)
- **Apagar llamas:** La primera vez que baja a la mitad de su vida apaga lo que arde: los suyos a 2 casillas dejan de estar Ardiendo.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** sanctuary, crypt, graveyard.
- **Modelo:** [`last_taper.glb`](../../../apps/web/public/assets/models/characters/last_taper.glb), 53.196 triángulos, 29 huesos, 26 clips, 1 dibujado, 2132 KB.
- **Láminas:** [vistas](last_taper/turnaround.webp) · [clips](last_taper/clips.webp) · [cinemática](last_taper/cinematic.webp) · [en el juego](last_taper/game.webp).
- **Estado:** PASS. La cabeza cubierta de cera con el cirio encendido es memorable y se reconoce en el juego; las manos salen bien del puño y la manga ancha cuelga por debajo, con vara y farol bien cogidos. Menor: motas sueltas junto a la axila en los fotogramas 6, 7 y 13, y extremos de manga que parecen cerrados en el fotograma 9.

<a id="cauldron_mastiff"></a>

### Mastín de la Caldera, Perro de fundición · `cauldron_mastiff`

![Mastín de la Caldera](cauldron_mastiff/cinematic.webp)

*Lo hicieron de una caldera reventada para que guardara a las demás. Come carbón, y no solo carbón.*

- **Referencia:** MON-014. **Papel:** Grande y rápido, muerde caliente. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** perro ancho de hocico corto y lomo acorazado
- **Materiales y paleta:** piel cenicienta, placas de escoria y brillo cobrizo en la boca
- **Equipo:** collar de la caldera
- **En las reglas:** vida 9, movimiento 5, defensa ceniza. Dentellada de caldera (carmesí); Resuello (apoyo); Zarpada de carbón (apoyo).
- **Resuello:** Enfría su propia marca de calor y se mueve 1 casilla libre. No ataca. (disparador en su turno, con una marca propia en el suelo; duración inmediata; coste 1 de sus 2 acciones; objetivo su propia marca; límite la apaga y da un paso; eventos `marks`, `moved`; en pantalla la casilla se apaga; crónica)
- **Zarpada de carbón:** Si este turno ha pisado terreno caliente o ha pasado junto a él, quien reciba su primer golpe sufre 1 de daño más al final de la ronda.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 9 / 13 / 12 / 16 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** volcano, forge, fortress.
- **Modelo:** [`cauldron_mastiff.glb`](../../../apps/web/public/assets/models/characters/cauldron_mastiff.glb), 30.974 triángulos, 25 huesos, 26 clips, 1 dibujado, 2070 KB.
- **Láminas:** [vistas](cauldron_mastiff/turnaround.webp) · [clips](cauldron_mastiff/clips.webp) · [cinemática](cauldron_mastiff/cinematic.webp) · [en el juego](cauldron_mastiff/game.webp).
- **Estado:** PASS. Perro pesado de piel de ceniza con placas de escoria encendidas sobre el lomo, muy legible en el juego y con ataques limpios. Detalles menores: el collar apenas se distingue, la boca no tiene brillo y la cabeza tira a oso; hay un par de motas sueltas sobre el lomo en el render de cripta.

<a id="slab_borer"></a>

### Perforalajas, Topo de granito · `slab_borer`

![Perforalajas](slab_borer/cinematic.webp)

*Las galerías que no salen en los planos son suyas. Las que salen, también: solo que él llegó antes.*

- **Referencia:** MON-015. **Papel:** Grande, rompe barreras. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** animal largo y bajo, de pecho blindado y dientes de barrena
- **Materiales y paleta:** pelo lleno de polvo, placa de piedra e incisivos minerales
- **Equipo:** ninguno
- **En las reglas:** vida 10, movimiento 3, defensa acero. Colmillos de barrena (carmesí); Arado de piedra (apoyo); Costillas de granito (apoyo).
- **Arado de piedra:** Avanza 1 casilla y destroza un barril o un derrumbe que tenga al lado. (disparador en su turno, junto a un barril, zarzas o un derrumbe; duración inmediata; coste 1 de sus 2 acciones; objetivo un obstáculo contiguo; límite uno por acción; eventos `object`; en pantalla el obstáculo se rompe; crónica)
- **Costillas de granito:** La primera vez por ronda que un ataque no le hace daño, se sacude un estado negativo.
- **Amenaza:** coste 4 / 6 / 5 / 7 y vida 10 / 14 / 13 / 17 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** mine, mountain, cave.
- **Modelo:** [`slab_borer.glb`](../../../apps/web/public/assets/models/characters/slab_borer.glb), 30.964 triángulos, 25 huesos, 26 clips, 1 dibujado, 2359 KB.
- **Láminas:** [vistas](slab_borer/turnaround.webp) · [clips](slab_borer/clips.webp) · [cinemática](slab_borer/cinematic.webp) · [en el juego](slab_borer/game.webp).
- **Estado:** PARTIAL. El topo de hocico estrellado tiene buena masa, garras y pelaje polvoriento, y se lee en el juego. Las lajas son tacos rectangulares pegados en los costados que se separan del cuerpo al erguirse (fotogramas 6 y 13 y render de cripta), el pecho no lleva coraza y la placa de la frente queda como una ranura negra (primer plano).

<a id="snow_maw"></a>

### Fauces de la Nieve, Lo que hay bajo la ventisca · `snow_maw`

![Fauces de la Nieve](snow_maw/cinematic.webp)

*Los guías cuentan las cuerdas al volver, no a las personas. Con las personas se pierde la cuenta.*

- **Referencia:** MON-016. **Papel:** Enorme, embosca y frena. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** fiera de montaña de hombros altos y barba de hielo
- **Materiales y paleta:** pelo marfil con manchas negras y hielo
- **Equipo:** ninguno
- **En las reglas:** vida 13, movimiento 3, defensa acero. Mordisco de ventisca (ámbar); Ventisca local (apoyo); Aislado (apoyo).
- **Ventisca local:** Marca 2 casillas junto a su cuerpo. En su próximo turno se vuelven terreno difícil durante una ronda. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 1; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Aislado:** Si no tiene aliados a 2 casillas, gana 1 de movimiento en su turno.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 13 / 18 / 17 / 22 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** snow, mountain, cave.
- **Modelo:** [`snow_maw.glb`](../../../apps/web/public/assets/models/characters/snow_maw.glb), 34.888 triángulos, 25 huesos, 26 clips, 1 dibujado, 2808 KB.
- **Láminas:** [vistas](snow_maw/turnaround.webp) · [clips](snow_maw/clips.webp) · [cinemática](snow_maw/cinematic.webp) · [en el juego](snow_maw/game.webp).
- **Estado:** PASS. Bestia de hombros altos, pelaje marfil con manchas negras y barba de hielo; llena el 2×2 y se reconoce de inmediato en el juego, con clips limpios. Detalle menor: los mechones se ven facetados, como yeso, en el render de cripta.

<a id="glass_viper"></a>

### Víbora de Vitrales, Plomo y luz rota · `glass_viper`

![Víbora de Vitrales](glass_viper/cinematic.webp)

*La vidriera contaba la vida de un santo. Cuando cayó, los trozos se quedaron con la parte de la serpiente.*

- **Referencia:** MON-017. **Papel:** Grande, dispara desde su rincón. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** serpiente hecha con los paños de una vidriera
- **Materiales y paleta:** vidrio opaco de colores apagados emplomado y ojos de aceite
- **Equipo:** ninguno
- **En las reglas:** vida 9, movimiento 3, defensa ceniza. Rayo de esquirlas (ámbar, alcance 5); Refracción (apoyo); Sangre de vidrio (apoyo).
- **Refracción:** Prepara una casilla a 3: su próximo ataque desde ella puede volver a tirar un dado de potencia. (disparador en su turno; duración 3 rondas; coste 1 de sus 2 acciones; objetivo la casilla que ocupa; límite una a la vez; eventos `marks`; en pantalla casilla dorada y crónica)
- **Sangre de vidrio:** La primera vez que baja a la mitad de su vida deja al lado un fragmento que brilla una ronda. No hace daño.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 9 / 13 / 12 / 16 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** temple, ruins, canal.
- **Modelo:** [`glass_viper.glb`](../../../apps/web/public/assets/models/characters/glass_viper.glb), 44.000 triángulos, 15 huesos, 26 clips, 1 dibujado, 1792 KB.
- **Láminas:** [vistas](glass_viper/turnaround.webp) · [clips](glass_viper/clips.webp) · [cinemática](glass_viper/cinematic.webp) · [en el juego](glass_viper/game.webp).
- **Estado:** PASS. Serpiente de vidrieras emplomadas con capucha de paneles, colores apagados y ojos encendidos; la idea se entiende en todas las vistas y los clips no rompen la malla. Detalle menor: el vidrio es opaco y parece esmalte.

<a id="rot_fly"></a>

### Tábano de la Putrefacción, Nacido del muladar · `rot_fly`

![Tábano de la Putrefacción](rot_fly/cinematic.webp)

*Donde va, alguien ha muerto. Donde se queda, alguien está a punto.*

- **Referencia:** MON-018. **Papel:** Volador, remata lo marcado. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** mosca del tamaño de un perro, vientre hinchado y alas nervadas
- **Materiales y paleta:** quitina verde irisada, ala transparente y pelo negro
- **Equipo:** ninguno
- **En las reglas:** vida 4, movimiento 5, defensa ceniza. Aguja de bilis (ámbar, alcance 4); Nube de alas (apoyo); Ojos huecos (apoyo).
- **Nube de alas:** Marca una casilla a 2: el primer ataque contra un aliado que esté en ella hace 1 de daño menos. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 2; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas doradas, texto al pasar el cursor y crónica)
- **Ojos huecos:** Vuela: cruza fosos, agua y desniveles, y se posa siempre en una casilla libre.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 4 / 6 / 6 / 8 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** marsh, graveyard, forest.
- **Modelo:** [`rot_fly.glb`](../../../apps/web/public/assets/models/characters/rot_fly.glb), 57.806 triángulos, 32 huesos, 26 clips, 1 dibujado, 2341 KB.
- **Láminas:** [vistas](rot_fly/turnaround.webp) · [clips](rot_fly/clips.webp) · [cinemática](rot_fly/cinematic.webp) · [en el juego](rot_fly/game.webp).
- **Estado:** PARTIAL. Las alas ya tienen nervios y agujeros, pero siguen opacas: chapa gris con luz neutra y lámina blanca en la cripta, no el ala transparente del concepto. En la cripta siguen flotando varias cerdas sueltas entre el ojo y la pata delantera, y las patas acaban en tubo cortado.

<a id="wicker_man"></a>

### Hombre del Mimbre, Ofrenda que se levantó · `wicker_man`

![Hombre del Mimbre](wicker_man/cinematic.webp)

*Cada aldea lo trenzaba y lo quemaba al final del verano. El año del hambre lo trenzaron y no tuvieron con qué encenderlo.*

- **Referencia:** MON-019. **Papel:** Empuja y repara a los suyos. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** figura de ramas trenzadas a la que le falta medio cuerpo por dentro
- **Materiales y paleta:** mimbre, corteza y nudos de resina
- **Equipo:** máscaras de corteza sin terminar
- **En las reglas:** vida 7, movimiento 3, defensa ceniza. Zurriagazo de mimbre (ámbar); Atadura flexible (apoyo); Resina curativa (apoyo).
- **Atadura flexible:** Un aliado contiguo gana 1 de movimiento en su próximo turno. (disparador en su turno; duración una activación; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 1; límite no se acumula sobre la misma figura; eventos `log`; en pantalla crónica y estado de la figura)
- **Resina curativa:** La primera vez que baja a la mitad de su vida, un aliado contiguo recupera 1 de vida.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forest, village, ruins.
- **Modelo:** [`wicker_man.glb`](../../../apps/web/public/assets/models/characters/wicker_man.glb), 92.890 triángulos, 28 huesos, 26 clips, 1 dibujado, 3787 KB.
- **Láminas:** [vistas](wicker_man/turnaround.webp) · [clips](wicker_man/clips.webp) · [cinemática](wicker_man/cinematic.webp) · [en el juego](wicker_man/game.webp).
- **Estado:** PASS. Cuerpo de mimbre trenzado con el pecho hueco, nudos de resina y máscara de corteza sin terminar; delicado, inquietante y sin roturas en los clips. Detalle menor: muy oscuro en el juego, donde lo salvan la corona de varas y la resina.

<a id="sluice_newt"></a>

### Tritón de Esclusa, Guardián de la compuerta · `sluice_newt`

![Tritón de Esclusa](sluice_newt/cinematic.webp)

*Abría y cerraba la esclusa por un puñado de peces. Cuando dejaron de traérselos, se quedó con la esclusa.*

- **Referencia:** MON-020. **Papel:** Nada, ancla y arrastra al agua. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** anfibio erguido de cola plana
- **Materiales y paleta:** piel oscura moteada y ojos de perla
- **Equipo:** tridente de cobre y arnés de redes
- **En las reglas:** vida 8, movimiento 4, defensa acero. Tridente de esclusa (ámbar); Palanca de esclusa (apoyo); Tridente de anclaje (apoyo).
- **Palanca de esclusa:** Si está junto a la palanca de una esclusa, la acciona. Solo en los mapas que tienen una. (disparador en su turno, junto a la palanca de una esclusa; duración hasta que alguien la mueva; coste 1 de sus 2 acciones; objetivo la esclusa del mapa; límite solo donde la misión tiene esclusa; eventos `log`, el agua cambia; en pantalla el agua sube; crónica)
- **Tridente de anclaje:** Una vez por ronda marca una casilla contigua: el primer héroe que entre termina ahí su movimiento.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, coast, marsh.
- **Modelo:** [`sluice_newt.glb`](../../../apps/web/public/assets/models/characters/sluice_newt.glb), 58.498 triángulos, 31 huesos, 26 clips, 1 dibujado, 2115 KB.
- **Láminas:** [vistas](sluice_newt/turnaround.webp) · [clips](sluice_newt/clips.webp) · [cinemática](sluice_newt/cinematic.webp) · [en el juego](sluice_newt/game.webp).
- **Estado:** PARTIAL. Anfibio erguido con ojos de perla, branquias rojas y tridente de cobre bien empuñado; se lee en el juego. El arnés de red son alambres sueltos que se separan del costado (frente y fotogramas 6 y 7), el asta atraviesa la base de la cola (perfil, fotogramas 6 y 8) y la piel es un negro liso y brillante, casi traje de goma, sin el moteado del concepto.

<a id="quarry_warden"></a>

### Custodio de la Cantera, Bloque que aprendió a mandar · `quarry_warden`

![Custodio de la Cantera](quarry_warden/cinematic.webp)

*Tallaron un capataz en la pared para que los presos creyeran que los vigilaban. Funcionó demasiado bien.*

- **Referencia:** MON-021. **Papel:** Enorme, no lo mueve nadie. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** gigante de sillares sin argamasa; la cara es un bloque gastado
- **Materiales y paleta:** piedra tallada, cuarzo encendido y cadena
- **Equipo:** las cadenas que le hacen de tendones
- **En las reglas:** vida 16, movimiento 2, defensa acero. Puño de sillar (carmesí); Clavija (apoyo); Retumbo de placas (apoyo).
- **Clavija:** Se fija al suelo hasta su próximo turno: nada lo desplaza y gana Escudado 1. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo ella misma; límite no se acumula; eventos `log`, `status`; en pantalla crónica y estado de la figura)
- **Retumbo de placas:** Si un ataque desde más de 3 casillas no le hace daño, gana 1 de movimiento en su próximo turno.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 16 / 22 / 21 / 27 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** mine, mountain, fortress.
- **Modelo:** [`quarry_warden.glb`](../../../apps/web/public/assets/models/characters/quarry_warden.glb), 83.090 triángulos, 28 huesos, 26 clips, 1 dibujado, 3191 KB.
- **Láminas:** [vistas](quarry_warden/turnaround.webp) · [clips](quarry_warden/clips.webp) · [cinemática](quarry_warden/cinematic.webp) · [en el juego](quarry_warden/game.webp).
- **Estado:** PASS. Gigante de sillares con cara de bloque gastado, cadenas y cuarzo encendido, con peso real y silueta clara en su 2×2. Detalle menor: el cuarzo se ve plano y quemado, casi papel arrugado, en el frente y en el juego.

<a id="marsh_weaver"></a>

### Tejedora de la Marisma, Araña de junco · `marsh_weaver`

![Tejedora de la Marisma](marsh_weaver/cinematic.webp)

*Hila con el agua mala. Lo que cae en su tela no se ahoga: se queda esperando.*

- **Referencia:** MON-022. **Papel:** Grande, tiende hilos en el paso. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** araña de patas palmeadas con un juncal por abdomen
- **Materiales y paleta:** quitina parda, junco y seda verdosa mojada
- **Equipo:** ninguno
- **En las reglas:** vida 9, movimiento 3, defensa ceniza. Hebra de cieno (ámbar, alcance 4); Hilos de tensión (apoyo); Sacudir la tela (apoyo).
- **Hilos de tensión:** Marca 2 casillas libres contiguas a 3: entrar en cada una cuesta 1 de movimiento más hasta su próximo turno. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Sacudir la tela:** Al recoger sus hilos, al empezar su turno, gana 1 de movimiento.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 9 / 13 / 12 / 16 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** marsh, cave, forest.
- **Modelo:** [`marsh_weaver.glb`](../../../apps/web/public/assets/models/characters/marsh_weaver.glb), 46.978 triángulos, 34 huesos, 26 clips, 1 dibujado, 2362 KB.
- **Láminas:** [vistas](marsh_weaver/turnaround.webp) · [clips](marsh_weaver/clips.webp) · [cinemática](marsh_weaver/cinematic.webp) · [en el juego](marsh_weaver/game.webp).
- **Estado:** PASS. Araña con un cañaveral por abdomen, patas palmeadas y seda verdosa: concepto cumplido, silueta única y clips limpios. Detalle menor: las patas son tubos lisos con las articulaciones claras muy redondas.

<a id="mirror_wanderer"></a>

### Errante del Espejo Roto, Alguien de otro reflejo · `mirror_wanderer`

![Errante del Espejo Roto](mirror_wanderer/cinematic.webp)

*Se miró en el espejo del palacio la noche del incendio. Salió uno de los dos.*

- **Referencia:** MON-023. **Papel:** Deja un reflejo y vuelve a él. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** persona incompleta hecha de trozos de espejo; faltan los que no aparecieron
- **Materiales y paleta:** azogue, vidrio y luz azul en las grietas
- **Equipo:** una hoja de su propio cristal
- **En las reglas:** vida 7, movimiento 4, defensa acero. Filo de azogue (ámbar); Retorno breve (apoyo); Reflejo residual (apoyo).
- **Retorno breve:** Vuelve a su reflejo si sigue libre, a la vista y a 3 casillas como mucho. El reflejo se gasta. (disparador en su turno, con un reflejo dejado antes; duración inmediata; coste 1 de sus 2 acciones; objetivo una casilla libre a 3; límite su bloque entero debe caber; eventos `moved`; en pantalla movimiento y crónica)
- **Reflejo residual:** Una vez por ronda, al moverse deja un reflejo en la casilla de la que sale. No estorba, y un héroe que la pise lo deshace.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** city, temple, ruins.
- **Modelo:** [`mirror_wanderer.glb`](../../../apps/web/public/assets/models/characters/mirror_wanderer.glb), 60.886 triángulos, 28 huesos, 26 clips, 1 dibujado, 2882 KB.
- **Láminas:** [vistas](mirror_wanderer/turnaround.webp) · [clips](mirror_wanderer/clips.webp) · [cinemática](mirror_wanderer/cinematic.webp) · [en el juego](mirror_wanderer/game.webp).
- **Estado:** PARTIAL. La figura brilla y se distingue en el juego, con luz azul en los huecos y hoja de vidrio. Las piezas parecen placas de una armadura cromada más que trozos de espejo, porque el cuerpo está completo y es liso (todas las vistas), y la costura dorada de la cara es un cordón de bolitas separado del rostro (perfil y primer plano).

<a id="mire_fang"></a>

### Colmillo de Cenagal, Lagarto de los pontones · `mire_fang`

![Colmillo de Cenagal](mire_fang/cinematic.webp)

*Los barqueros le echaban el primer cordero de cada viaje. Ahora hay pocos viajes.*

- **Referencia:** MON-024. **Papel:** Enorme, amenaza y remata. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** lagarto chato de seis patas cortas
- **Materiales y paleta:** escudos verdes en el lomo, vientre pálido y barro seco
- **Equipo:** ninguno
- **En las reglas:** vida 14, movimiento 3, defensa acero. Mandíbula de piedra (carmesí); Amenaza de fauces (apoyo); Impulso de barro (apoyo).
- **Amenaza de fauces:** Fija la vista en un héroe contiguo: si sigue a su lado en el próximo turno, su primer ataque le hace +1 de daño. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo un héroe contiguo; límite una presa a la vez; eventos `log`; en pantalla crónica)
- **Impulso de barro:** Si empieza su turno en el agua gana 1 de movimiento.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 14 / 19 / 19 / 24 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** marsh, canal, coast.
- **Modelo:** [`mire_fang.glb`](../../../apps/web/public/assets/models/characters/mire_fang.glb), 36.000 triángulos, 30 huesos, 26 clips, 1 dibujado, 1898 KB.
- **Láminas:** [vistas](mire_fang/turnaround.webp) · [clips](mire_fang/clips.webp) · [cinemática](mire_fang/cinematic.webp) · [en el juego](mire_fang/game.webp).
- **Estado:** PASS. Lagarto chato de seis patas con escudos verdes, barro seco y una boca que se abre con fuerza; llena el 2×2 y funciona muy bien en el juego. Detalle menor: los escudos brillan como plástico fundido en el render de cripta.

<a id="bell_stag"></a>

### Ciervo de las Campanas, El que llama a vísperas · `bell_stag`

![Ciervo de las Campanas](bell_stag/cinematic.webp)

*Le colgaron las campanas de las aldeas que iba dejando atrás la nieve. Cuando suenan todas, no es el viento.*

- **Referencia:** MON-025. **Papel:** Grande, apresura a los suyos. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** ciervo enorme y flaco con la cornamenta cargada
- **Materiales y paleta:** pelo pardo con liquen, asta vieja y cobre
- **Equipo:** una docena de campanillas ajenas
- **En las reglas:** vida 9, movimiento 5, defensa ceniza. Barrido de astas (ámbar); Campaneo (apoyo); Voz del bosque (apoyo).
- **Campaneo:** Hasta 2 aliados visibles a 3 ganan 1 de movimiento en su próximo turno. (disparador en su turno; duración una activación; coste 1 de sus 2 acciones; objetivo 2 aliados a la vista a 3; límite no se acumula sobre la misma figura; eventos `log`; en pantalla crónica y estado de la figura)
- **Voz del bosque:** La primera vez que baja a la mitad de su vida, los suyos a 2 casillas se libran de un estado negativo.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 9 / 13 / 12 / 16 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forest, snow, ruins.
- **Modelo:** [`bell_stag.glb`](../../../apps/web/public/assets/models/characters/bell_stag.glb), 39.492 triángulos, 24 huesos, 26 clips, 1 dibujado, 2192 KB.
- **Láminas:** [vistas](bell_stag/turnaround.webp) · [clips](bell_stag/clips.webp) · [cinemática](bell_stag/cinematic.webp) · [en el juego](bell_stag/game.webp).
- **Estado:** PASS. Ciervo enorme y flaco, con costillas marcadas, liquen y campanillas en una cornamenta espléndida; silueta inconfundible y clips sin roturas. Detalle menor: la franja clara del hocico es un rectángulo pintado (primer plano).

<a id="root_flayer"></a>

### Desollador de Raíces, Tronco con hambre · `root_flayer`

![Desollador de Raíces](root_flayer/cinematic.webp)

*El leñador contó los anillos antes de talarlo. Se equivocó en uno, y por ese salió el brazo.*

- **Referencia:** MON-026. **Papel:** Enorme, golpea lejos si se planta. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** un tronco que anda sobre sus raíces, con brazos de fibra
- **Materiales y paleta:** corteza desgajada, raíz nervuda y savia de miel oscura
- **Equipo:** ninguno
- **En las reglas:** vida 13, movimiento 3, defensa acero. Raíz desolladora (carmesí); Cepa tensa (apoyo); Raíz rota (apoyo).
- **Cepa tensa:** Si no se mueve en su turno, su siguiente ataque cuerpo a cuerpo llega a 2 casillas. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Raíz rota:** La primera vez que baja a la mitad de su vida, una casilla contigua se vuelve terreno difícil hasta el final de la ronda siguiente.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 13 / 18 / 17 / 22 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forest, marsh, ruins.
- **Modelo:** [`root_flayer.glb`](../../../apps/web/public/assets/models/characters/root_flayer.glb), 92.500 triángulos, 28 huesos, 26 clips, 1 dibujado, 3264 KB.
- **Láminas:** [vistas](root_flayer/turnaround.webp) · [clips](root_flayer/clips.webp) · [cinemática](root_flayer/cinematic.webp) · [en el juego](root_flayer/game.webp).
- **Estado:** PASS. Tronco andante con corteza rasgada, setas, savia encendida y brazos de fibra; pesa, llena el 2×2 y ataca sin romperse. Detalle menor: los brazos parecen más músculo peludo que raíz en la vista trasera y en el perfil.

<a id="obsidian_pilgrim"></a>

### Peregrino de Obsidiana, Penitente del volcán · `obsidian_pilgrim`

![Peregrino de Obsidiana](obsidian_pilgrim/cinematic.webp)

*Prometió llegar al cráter de rodillas. Llegó, y el cráter se quedó con las rodillas.*

- **Referencia:** MON-027. **Papel:** A distancia, siembra astillas. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** caminante de capa pesada con una máscara de obsidiana
- **Materiales y paleta:** cuero oscuro, obsidiana y cobre
- **Equipo:** bastón con cuentas de vidrio
- **En las reglas:** vida 7, movimiento 3, defensa acero. Lasca de obsidiana (ámbar, alcance 5); Astillas votivas (apoyo); Calor contenido (apoyo).
- **Astillas votivas:** Clava una astilla a 3: su próximo disparo a alguien junto a ella gana 1 de alcance y la gasta. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas doradas, texto al pasar el cursor y crónica)
- **Calor contenido:** La primera vez que baja a la mitad de su vida deja de estar Ardiendo y suelta el calor en una casilla contigua, sin dañar a nadie.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 7 / 10 / 10 / 13 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** volcano, temple, city.
- **Modelo:** [`obsidian_pilgrim.glb`](../../../apps/web/public/assets/models/characters/obsidian_pilgrim.glb), 63.024 triángulos, 29 huesos, 26 clips, 1 dibujado, 2365 KB.
- **Láminas:** [vistas](obsidian_pilgrim/turnaround.webp) · [clips](obsidian_pilgrim/clips.webp) · [cinemática](obsidian_pilgrim/cinematic.webp) · [en el juego](obsidian_pilgrim/game.webp).
- **Estado:** PASS. Caminante de capa pesada, máscara de obsidiana con ojos encendidos y bastón con cuentas de vidrio bien sujeto; materiales distintos y clips limpios. Detalle menor: la capa tiene un relieve ondulado algo repetido (vista trasera).

<a id="cliff_ram"></a>

### Carnero del Precipicio, Testuz de los puertos altos · `cliff_ram`

![Carnero del Precipicio](cliff_ram/cinematic.webp)

*Patea tres veces antes de embestir. Los pastores dicen que es cortesía.*

- **Referencia:** MON-028. **Papel:** Grande, anuncia y embiste. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** carnero bajo y macizo de testuz de piedra
- **Materiales y paleta:** pelo moteado y pizarra en capas
- **Equipo:** cuernos en espiral, su única arma
- **En las reglas:** vida 12, movimiento 4, defensa acero. Testarazo (carmesí); Embestida anunciada (apoyo); Pezuñas de anclaje (apoyo).
- **Embestida anunciada:** Marca 2 casillas en línea recta. En su próximo turno avanza por ellas si siguen libres y ataca a quien quede a su lado. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 1 en línea; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; resolverla le ocupa el turno entero; nunca tapa una salida; eventos `marks`, `attack`; en pantalla casillas rojas con aviso, texto al pasar el cursor y crónica)
- **Pezuñas de anclaje:** Una vez por ronda ignora un desplazamiento forzado.
- **Amenaza:** coste 4 / 6 / 5 / 7 y vida 12 / 17 / 16 / 21 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** mountain, forest, snow.
- **Modelo:** [`cliff_ram.glb`](../../../apps/web/public/assets/models/characters/cliff_ram.glb), 39.404 triángulos, 23 huesos, 26 clips, 1 dibujado, 2657 KB.
- **Láminas:** [vistas](cliff_ram/turnaround.webp) · [clips](cliff_ram/clips.webp) · [cinemática](cliff_ram/cinematic.webp) · [en el juego](cliff_ram/game.webp).
- **Estado:** PASS. Carnero macizo con cuernos en espiral que dominan la silueta y un vellón áspero, casi de roca; se reconoce al instante en el juego y embiste sin roturas. Detalle menor: la pizarra en capas se queda en unas pocas lascas sueltas y el vellón parece grava de cerca.

<a id="thorn_beggar"></a>

### Mendigo de las Espinas, Zarza con manos · `thorn_beggar`

![Mendigo de las Espinas](thorn_beggar/cinematic.webp)

*Pide limosna con la palma abierta. La palma es lo que pincha.*

- **Referencia:** MON-029. **Papel:** A distancia, siembra púas. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** hombre doblado bajo una capa de brezo
- **Materiales y paleta:** zarza, cuero cosido y hierro oxidado
- **Equipo:** guantes de labrador y un haz de dardos
- **En las reglas:** vida 6, movimiento 3, defensa ceniza. Puñado de púas (ámbar, alcance 4); Púa lanzada (apoyo); Paso lateral (apoyo).
- **Púa lanzada:** Marca una casilla libre a 3: el primer héroe que termine ahí su movimiento sufre 1 de daño y la púa se gasta. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`, `damage`; en pantalla casillas naranjas, texto al pasar el cursor y crónica)
- **Paso lateral:** Cuando un héroe gasta una de sus púas a 2 casillas o menos, se aparta 1 casilla libre.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 6 / 9 / 8 / 11 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** road, city, forest.
- **Modelo:** [`thorn_beggar.glb`](../../../apps/web/public/assets/models/characters/thorn_beggar.glb), 64.978 triángulos, 28 huesos, 26 clips, 1 dibujado, 2515 KB.
- **Láminas:** [vistas](thorn_beggar/turnaround.webp) · [clips](thorn_beggar/clips.webp) · [cinemática](thorn_beggar/cinematic.webp) · [en el juego](thorn_beggar/game.webp).
- **Estado:** PASS. Hombre doblado bajo una capa de brezo con flores y zarzas, de cara envejecida creíble, guantes de faena y dardo en la mano; de las mejores figuras humanas del grupo. Detalles menores: mechones gruesos como cuerdas y el brazo cruza la capa en el fotograma 7.

<a id="cold_crystal_monk"></a>

### Monje del Cristal Frío, Voto de silencio y escarcha · `cold_crystal_monk`

![Monje del Cristal Frío](cold_crystal_monk/cinematic.webp)

*Dejó de hablar para oír el hielo. El hielo le contó algo, y desde entonces reza por el hielo.*

- **Referencia:** MON-030. **Papel:** A distancia, guarda de las áreas. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** monje quieto en el que el hielo ya es más que la carne
- **Materiales y paleta:** lana blanca sucia, hielo mineral y plata ennegrecida
- **Equipo:** cáliz azul y cadenillas
- **En las reglas:** vida 8, movimiento 3, defensa acero. Aguja de escarcha (ámbar, alcance 5); Cáliz frío (apoyo); Prisma silencioso (apoyo).
- **Cáliz frío:** Un aliado visible a 3 recibe 1 menos del próximo daño de área, hasta el final de la ronda siguiente. (disparador en su turno; duración una activación; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 3; límite no se acumula sobre la misma figura; eventos `log`; en pantalla crónica y estado de la figura)
- **Prisma silencioso:** Una vez por ronda, si un aliado a 3 pierde su escudo, el monje recupera 1 de vida.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** snow, temple, cave.
- **Modelo:** [`cold_crystal_monk.glb`](../../../apps/web/public/assets/models/characters/cold_crystal_monk.glb), 61.196 triángulos, 29 huesos, 26 clips, 1 dibujado, 2679 KB.
- **Láminas:** [vistas](cold_crystal_monk/turnaround.webp) · [clips](cold_crystal_monk/clips.webp) · [cinemática](cold_crystal_monk/cinematic.webp) · [en el juego](cold_crystal_monk/game.webp).
- **Estado:** PASS. Rostro, barba y corona de hielo sobre lana blanca sucia con escarcha en el bajo, y cáliz azul bien sujeto; se lee en el juego. Menor: un jirón suelto junto a la axila en los fotogramas 6 y 7, un cristal suelto junto al codo en el render de cripta y un hielo más opaco y moteado que translúcido.

<a id="mausoleum_owl"></a>

### Búho del Mausoleo, Ojo de los que no cierran los suyos · `mausoleum_owl`

![Búho del Mausoleo](mausoleum_owl/cinematic.webp)

*Anida en las cuencas de la estatua del fundador. Dicen que la estatua ve desde entonces.*

- **Referencia:** MON-031. **Papel:** Volador, señala a los héroes. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** búho más alto que un niño, plantado sobre sus garras
- **Materiales y paleta:** pluma color hueso muy gastada, ojos lechosos y garra negra
- **Equipo:** ninguno
- **En las reglas:** vida 5, movimiento 5, defensa ceniza. Garras calladas (ámbar); Ojo funerario (apoyo); Planeo corto (apoyo).
- **Ojo funerario:** Una vez por ronda señala al héroe a la vista con menos vida: los suyos ganan 1 de alcance contra él esa ronda. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Planeo corto:** Vuela: cruza fosos, agua y desniveles, y se posa siempre en una casilla libre.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 5 / 7 / 7 / 9 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** graveyard, forest, tower.
- **Modelo:** [`mausoleum_owl.glb`](../../../apps/web/public/assets/models/characters/mausoleum_owl.glb), 54.180 triángulos, 24 huesos, 26 clips, 1 dibujado, 2824 KB.
- **Láminas:** [vistas](mausoleum_owl/turnaround.webp) · [clips](mausoleum_owl/clips.webp) · [cinemática](mausoleum_owl/cinematic.webp) · [en el juego](mausoleum_owl/game.webp).
- **Estado:** PASS. Búho imponente de plumas gastadas, collar de huesos, alas forradas de hueso y garras negras, limpio en los clips. Menor: ojos oscuros en vez de lechosos, patas gruesas y desnudas que de frente recuerdan a un disfraz, y el collar se hunde en el pecho en el fotograma 8.

<a id="echo_jar"></a>

### Cántaro de Ecos, Barro que guarda voces · `echo_jar`

![Cántaro de Ecos](echo_jar/cinematic.webp)

*Metían en él las últimas palabras para que no se perdieran. Nadie pensó en cuántas cabían.*

- **Referencia:** MON-032. **Papel:** A distancia, anuncia ondas. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** tinaja rota que flota dentro de sus propios aros
- **Materiales y paleta:** barro cocido, bronce y humo violeta
- **Equipo:** los aros y los pedazos que aún la siguen
- **En las reglas:** vida 8, movimiento 2, defensa acero. Voz contenida (ámbar, alcance 5); Onda anunciada (apoyo); Cerámica resonante (apoyo).
- **Onda anunciada:** Marca 2 casillas en línea a 3. Al empezar su próximo turno, quien siga en ellas sufre 1 de daño. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`, `damage`; en pantalla casillas naranjas, texto al pasar el cursor y crónica)
- **Cerámica resonante:** Una vez por ronda, si un aliado lo ayuda, se libra de un estado negativo.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** crypt, city, temple.
- **Modelo:** [`echo_jar.glb`](../../../apps/web/public/assets/models/characters/echo_jar.glb), 52.198 triángulos, 18 huesos, 26 clips, 1 dibujado, 1998 KB.
- **Láminas:** [vistas](echo_jar/turnaround.webp) · [clips](echo_jar/clips.webp) · [cinemática](echo_jar/cinematic.webp) · [en el juego](echo_jar/game.webp).
- **Estado:** PARTIAL. La tinaja de barro con aros de bronce es muy buena y su silueta es única en el juego. El humo violeta es una criatura maciza con cara y brazos de raíz (todas las vistas), y en los fotogramas 6, 8, 10 y 13 y en el render de cripta se dobla sobre el borde como goma, con la cabeza del revés.

<a id="tar_runner"></a>

### Corredor del Alquitrán, Galgo de la brea · `tar_runner`

![Corredor del Alquitrán](tar_runner/cinematic.webp)

*Se escapó del foso de calafatear con el foso encima. Corre para que no se le seque.*

- **Referencia:** MON-033. **Papel:** Grande, deja brea donde pisa. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** galgo larguísimo de brea endurecida
- **Materiales y paleta:** petróleo seco, resina negra y brillo húmedo en las articulaciones
- **Equipo:** lo que cayó al pozo y sigue dentro
- **En las reglas:** vida 10, movimiento 4, defensa acero. Dentellada de brea (ámbar); Charco de brea (apoyo); Costra seca (apoyo).
- **Charco de brea:** Una vez por ronda, al echar a andar deja en su casilla de salida terreno difícil durante una ronda. (disparador siempre; duración permanente; coste ninguno; objetivo según el texto; límite no gasta acción; eventos los del ataque; en pantalla texto de la carta y crónica)
- **Costra seca:** Si termina su turno en seco y sin haber atacado, gana Escudado 1 hasta el siguiente.
- **Amenaza:** coste 4 / 6 / 5 / 7 y vida 10 / 14 / 13 / 17 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forge, canal, city.
- **Modelo:** [`tar_runner.glb`](../../../apps/web/public/assets/models/characters/tar_runner.glb), 30.496 triángulos, 25 huesos, 26 clips, 1 dibujado, 1404 KB.
- **Láminas:** [vistas](tar_runner/turnaround.webp) · [clips](tar_runner/clips.webp) · [cinemática](tar_runner/cinematic.webp) · [en el juego](tar_runner/game.webp).
- **Estado:** PASS. Galgo larguísimo de alquitrán con brillo húmedo, goterones y costillas tragadas a la vista; clips limpios y lectura clara en el juego. Menor: el negro es muy uniforme y se come parte del modelado.

<a id="charcoal_bear"></a>

### Oso de la Carbonera, Dueño de la pila humeante · `charcoal_bear`

![Oso de la Carbonera](charcoal_bear/cinematic.webp)

*Hibernó dentro de una carbonera. La encendieron en marzo.*

- **Referencia:** MON-034. **Papel:** Enorme, abre paso a zarpazos. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** oso enorme de hombros cargados
- **Materiales y paleta:** pelo gris carbón, madera quemada y zarpas claras
- **Equipo:** los tablones de la pila, clavados en el lomo
- **En las reglas:** vida 15, movimiento 3, defensa acero. Zarpa de carbón (carmesí); Zarpas de excavación (apoyo); Pelaje humeante (apoyo).
- **Zarpas de excavación:** Destroza un barril o un derrumbe que tenga al lado y avanza 1 casilla. (disparador en su turno, junto a un barril, zarzas o un derrumbe; duración inmediata; coste 1 de sus 2 acciones; objetivo un obstáculo contiguo; límite uno por acción; eventos `object`; en pantalla el obstáculo se rompe; crónica)
- **Pelaje humeante:** La primera vez por ronda que lo alcanza un ataque de área, gana 1 de movimiento en su próximo turno.
- **Amenaza:** coste 5 / 7 / 6 / 8 y vida 15 / 21 / 20 / 26 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forest, mine, volcano.
- **Modelo:** [`charcoal_bear.glb`](../../../apps/web/public/assets/models/characters/charcoal_bear.glb), 34.380 triángulos, 22 huesos, 26 clips, 1 dibujado, 2489 KB.
- **Láminas:** [vistas](charcoal_bear/turnaround.webp) · [clips](charcoal_bear/clips.webp) · [cinemática](charcoal_bear/cinematic.webp) · [en el juego](charcoal_bear/game.webp).
- **Estado:** PASS. Oso enorme de hombros pesados, con tablones y brasas en el lomo y garras claras, que llena bien su huella de 2×2. Menor: la cara queda embarrada en el primer plano, con un ojo casi invisible, y los mechones de pelo parecen piedra.

<a id="urn_bearer"></a>

### Portador de la Urna, Quien carga con los demás · `urn_bearer`

![Portador de la Urna](urn_bearer/cinematic.webp)

*Lleva las cenizas de su compañía. De vez en cuando mete la mano y reparte.*

- **Referencia:** MON-035. **Papel:** Cura una vez y deja refugio. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** difunto vendado y descalzo que anda abrazado a una urna
- **Materiales y paleta:** venda oscura, piel seca y terracota
- **Equipo:** urna cuadrada encadenada al pecho
- **En las reglas:** vida 8, movimiento 3, defensa acero. Golpe de urna (ámbar); Urna de rescoldo (apoyo); Ceniza de despedida (apoyo).
- **Urna de rescoldo:** Una sola vez: un aliado contiguo recupera 2 de vida. (disparador en su turno; duración inmediata; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 1; límite 1 vez por partida; eventos `heal`; en pantalla crónica y estado de la figura)
- **Ceniza de despedida:** Al morir deja un refugio durante una ronda: el primer aliado que termine ahí su turno gana Escudado 1.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** graveyard, crypt, sanctuary.
- **Modelo:** [`urn_bearer.glb`](../../../apps/web/public/assets/models/characters/urn_bearer.glb), 56.860 triángulos, 28 huesos, 26 clips, 1 dibujado, 2443 KB.
- **Láminas:** [vistas](urn_bearer/turnaround.webp) · [clips](urn_bearer/clips.webp) · [cinemática](urn_bearer/cinematic.webp) · [en el juego](urn_bearer/game.webp).
- **Estado:** PARTIAL. El difunto vendado y descalzo con la urna de brasas encadenada se reconoce. No la abraza: los brazos cuelgan o boxean en todos los clips; los bucles de cadena quedan en el aire detrás de la cintura (3/4, fotograma 6 y render de cripta), y entre la venda y unas manos como guantes asoma una muñeca negra y fina que parece otra pieza.

<a id="crimson_firefly"></a>

### Luciérnaga Carmesí, Farol de los perdidos · `crimson_firefly`

![Luciérnaga Carmesí](crimson_firefly/cinematic.webp)

*Quien la sigue encuentra el camino. No el suyo.*

- **Referencia:** MON-036. **Papel:** Voladora, alumbra a los héroes. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** insecto suspendido de seis alas en lanza
- **Materiales y paleta:** quitina negra, ala fina y vientre rojo encendido
- **Equipo:** ninguno
- **En las reglas:** vida 4, movimiento 5, defensa ceniza. Destello rojo (ámbar, alcance 4); Luz de búsqueda (apoyo); Destello de retirada (apoyo).
- **Luz de búsqueda:** Ilumina una casilla a 3 hasta su próximo turno: contra quien esté en ella los suyos ganan 1 de alcance. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas doradas, texto al pasar el cursor y crónica)
- **Destello de retirada:** Una vez por ronda, cuando un aliado contiguo se aleja, gana 1 de movimiento en su próximo turno.
- **Amenaza:** coste 2 / 3 / 3 / 4 y vida 4 / 6 / 6 / 8 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forest, cave, marsh.
- **Modelo:** [`crimson_firefly.glb`](../../../apps/web/public/assets/models/characters/crimson_firefly.glb), 48.108 triángulos, 41 huesos, 26 clips, 1 dibujado, 2144 KB.
- **Láminas:** [vistas](crimson_firefly/turnaround.webp) · [clips](crimson_firefly/clips.webp) · [cinemática](crimson_firefly/cinematic.webp) · [en el juego](crimson_firefly/game.webp).
- **Estado:** PARTIAL. Las patas delanteras ya nacen del tórax en todos los fotogramas y las puntas de las antenas son más discretas. Pero la raíz del ala trasera acaba en una bola separada del cuerpo, con fondo visible entre ambas en el primer plano y casi suelta en la cripta; no lo había apuntado antes.

<a id="lead_ox"></a>

### Buey de Plomo, Bestia de fundición · `lead_ox`

![Buey de Plomo](lead_ox/cinematic.webp)

*Arrastraba lingotes hasta que se le fueron pegando. Ya no hay quien separe el buey de la carga.*

- **Referencia:** MON-037. **Papel:** Enorme, se cubre un flanco. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** buey mecánico, más bajo y ancho que uno vivo
- **Materiales y paleta:** plomo mate, hierro ennegrecido y ascuas pequeñas
- **Equipo:** pistones, yugo y faroles de calor
- **En las reglas:** vida 17, movimiento 2, defensa acero. Cornada de plomo (carmesí); Placas abatibles (apoyo); Freno hidráulico (apoyo).
- **Placas abatibles:** Protege el flanco por el que lo amenazan hasta su próximo turno: el primer ataque desde ese lado hace 1 de daño menos. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo ella misma; límite no se acumula; eventos `log`, `status`; en pantalla crónica y estado de la figura)
- **Freno hidráulico:** Desde que baja a la mitad de su vida puede ignorar un desplazamiento forzado, una sola vez.
- **Amenaza:** coste 6 / 8 / 7 / 9 y vida 17 / 23 / 23 / 29 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** forge, fortress, mine.
- **Modelo:** [`lead_ox.glb`](../../../apps/web/public/assets/models/characters/lead_ox.glb), 36.000 triángulos, 24 huesos, 26 clips, 1 dibujado, 1905 KB.
- **Láminas:** [vistas](lead_ox/turnaround.webp) · [clips](lead_ox/clips.webp) · [cinemática](lead_ox/cinematic.webp) · [en el juego](lead_ox/game.webp).
- **Estado:** PASS. Buey mecánico de plomo mate y óxido, con pistones, yugo, chimeneas y rejilla de calor; silueta pesada, huella de 2×2 llena y clips limpios. Menor: va más alto de patas de lo que pide el concepto y el cuerno cercano parece cortado en plano en el render de cripta.

<a id="tide_oracle"></a>

### Oráculo de las Mareas, Quien lee lo que trae el agua · `tide_oracle`

![Oráculo de las Mareas](tide_oracle/cinematic.webp)

*Predijo la riada con tres días. No la avisó: la esperó.*

- **Referencia:** MON-038. **Papel:** A distancia, enturbia el agua. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** mujer cubierta por un velo de algas y conchas
- **Materiales y paleta:** alga, nácar, tela con costra de sal y cobre
- **Equipo:** bastón con un disco de cobre colgado
- **En las reglas:** vida 8, movimiento 3, defensa acero. Látigo de marea (ámbar, alcance 5); Pronóstico de marea (apoyo); Reflujo (apoyo).
- **Pronóstico de marea:** Marca una casilla de agua a 3: desde su próximo turno es terreno difícil durante una ronda. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo una casilla a 3 con agua; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Reflujo:** Una vez por ronda, cuando un aliado contiguo sale del agua, ella se mueve 1 casilla libre en seco.
- **Amenaza:** coste 3 / 4 / 4 / 5 y vida 8 / 11 / 11 / 14 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, coast, temple.
- **Modelo:** [`tide_oracle.glb`](../../../apps/web/public/assets/models/characters/tide_oracle.glb), 69.756 triángulos, 29 huesos, 26 clips, 1 dibujado, 2661 KB.
- **Láminas:** [vistas](tide_oracle/turnaround.webp) · [clips](tide_oracle/clips.webp) · [cinemática](tide_oracle/cinematic.webp) · [en el juego](tide_oracle/game.webp).
- **Estado:** PASS. El velo está cerrado por arriba y los brillos blancos han bajado; velo de algas, conchas, disco de cobre y agua se leen bien desde el tablero. Queda menor que el cinturón se separe como un aro rígido de la espalda (perfil y fotograma 5) y alguna concha suelta junto a la axila.

<a id="broken_lance"></a>

### Custodio de Astas Rotas, Jinete sin torneo · `broken_lance`

![Custodio de Astas Rotas](broken_lance/cinematic.webp)

*Su caballo cayó primero y él no quiso bajarse. Siguen sin ponerse de acuerdo sobre quién lleva a quién.*

- **Referencia:** MON-039. **Papel:** Grande, pica desde la segunda fila. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** soldado muerto que ocupa el paso con media lanza
- **Materiales y paleta:** acero abollado, madera lacada y paño podrido
- **Equipo:** asta partida, coraza y casco lacado
- **En las reglas:** vida 11, movimiento 3, defensa acero. Lanza astillada (carmesí); Guardia vacía (apoyo); Pica quebrada (carmesí, alcance 2).
- **Guardia vacía:** Se pone en guardia: Escudado 1 hasta su próximo turno. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo ella misma; límite no se acumula; eventos `log`, `status`; en pantalla crónica y estado de la figura)
- **Pica quebrada:** Puede atacar a 2 casillas a la vista, pero ese ataque pierde los dados de potencia.
- **Amenaza:** coste 4 / 6 / 5 / 7 y vida 11 / 15 / 15 / 19 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** graveyard, mountain, ruins.
- **Modelo:** [`broken_lance.glb`](../../../apps/web/public/assets/models/characters/broken_lance.glb), 75.982 triángulos, 28 huesos, 26 clips, 1 dibujado, 2702 KB.
- **Láminas:** [vistas](broken_lance/turnaround.webp) · [clips](broken_lance/clips.webp) · [cinemática](broken_lance/cinematic.webp) · [en el juego](broken_lance/game.webp).
- **Estado:** PASS. Soldado muerto de ojos pálidos, casco lacado en rojo, acero abollado con óxido y asta astillada cogida con las dos manos; el bulto oxidado del asta es su guardamano. Menor: la barba es un bloque de goterones grises (primer plano) y las placas de nuca del casco cuelgan separadas de la cabeza (perfil y espalda).

<a id="cistern_hydra"></a>

### Hidra de las Cisternas, Lo que beben los pozos · `cistern_hydra`

![Hidra de las Cisternas](cistern_hydra/cinematic.webp)

*Cada pozo de la ciudad baja a la misma cisterna. Cada pozo tiene su cabeza.*

- **Referencia:** MON-040. **Papel:** Colosal, vigila varias casillas. **Huella:** 2×3 (ampliación).
- **Anatomía y silueta:** reptil largo del que salen tres cabezas ciegas
- **Materiales y paleta:** piel mojada, crestas de cerámica y branquias rojas
- **Equipo:** ninguno
- **En las reglas:** vida 19, movimiento 2, defensa acero. Mordisco de hidra (ámbar); Cabezas vigía (apoyo); Regreso a la cisterna (apoyo).
- **Cabezas vigía:** Marca hasta 2 casillas junto a su cuerpo. En su próximo turno ataca a un héroe que siga en una de ellas. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 1; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; resolverla le ocupa el turno entero; nunca tapa una salida; eventos `marks`, `attack`; en pantalla casillas rojas con aviso, texto al pasar el cursor y crónica)
- **Regreso a la cisterna:** Una vez, si termina su turno con medio cuerpo en el agua y sin haber atacado, recupera 2 de vida.
- **Amenaza:** coste 7 / 10 / 8 / 11 y vida 19 / 26 / 25 / 32 (normal y capitán, Acto I; normal y capitán, Acto II). **Lugares:** canal, cave, marsh.
- **Modelo:** [`cistern_hydra.glb`](../../../apps/web/public/assets/models/characters/cistern_hydra.glb), 50.996 triángulos, 35 huesos, 26 clips, 1 dibujado, 2302 KB.
- **Láminas:** [vistas](cistern_hydra/turnaround.webp) · [clips](cistern_hydra/clips.webp) · [cinemática](cistern_hydra/cinematic.webp) · [en el juego](cistern_hydra/game.webp).
- **Estado:** PARTIAL. La cripta y el juego han mejorado mucho, con los cuellos laterales curvados y las cabezas legibles, pero la cabeza lateral cercana se hunde en su propio hombro en los fotogramas 9 y 12, donde solo asoman branquias y media boca. En el 6 el mismo cuello sigue doblado hacia atrás con la boca mirando al cielo.

<a id="counterweight_warden"></a>

### La Guardiana de los Contrapesos, Máquina de la torre alta · `counterweight_warden`

![La Guardiana de los Contrapesos](counterweight_warden/cinematic.webp)

*Subía y bajaba las puertas de la ciudad con su propio peso. Cuando la ciudad cayó, siguió cumpliendo: ya no abre ninguna.*

- **Referencia:** BOSS-001. **Papel:** Jefa enorme, anuncia franjas de golpe. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** máquina con forma de mujer: los faldones son pesas y un brazo acaba en martillo
- **Materiales y paleta:** hierro ennegrecido, cable tenso y latón en los ejes
- **Equipo:** martillo rectangular y sus contrapesos
- **En las reglas:** vida 24, movimiento 2, defensa acero. Martillo de contrapeso (carmesí); Peso anunciado (apoyo); Contrapeso (apoyo).
- **Peso anunciado:** Marca una franja recta de hasta 3 casillas. En su próximo turno golpea a todos los que sigan en ella: una tirada, y cada uno se defiende. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 3 casillas a 1 en línea; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; resolverla le ocupa el turno entero; nunca tapa una salida; eventos `marks`, `attack`; en pantalla casillas rojas con aviso, texto al pasar el cursor y crónica)
- **Contrapeso:** Al bajar a la mitad de su vida cae una palanca a la vista: el héroe que la accione anula una franja anunciada, una sola vez.
- **Amenaza:** encuentro propio; vida 24 / 32 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** tower, fortress, mine.
- **Modelo:** [`counterweight_warden.glb`](../../../apps/web/public/assets/models/characters/counterweight_warden.glb), 103.960 triángulos, 29 huesos, 26 clips, 1 dibujado, 3483 KB.
- **Láminas:** [vistas](counterweight_warden/turnaround.webp) · [clips](counterweight_warden/clips.webp) · [cinemática](counterweight_warden/cinematic.webp) · [en el juego](counterweight_warden/game.webp).
- **Estado:** PARTIAL. Los cables rígidos que acababan en el aire han desaparecido y no hay roturas en reposo. Falla nuevo en la cripta: el martillo alzado se traga la corona de almenas y la frente entra en el bloque, de modo que parece llevar una caja por cabeza.

<a id="blind_cartographer"></a>

### El Cartógrafo Ciego, Quien dibujó el abismo · `blind_cartographer`

![El Cartógrafo Ciego](blind_cartographer/cinematic.webp)

*Midió cada galería con los dedos y el plano le salió perfecto. En el plano estáis vosotros.*

- **Referencia:** BOSS-002. **Papel:** Jefe a distancia, entorpece el paso. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** anciano enjuto de capa encerada, con los ojos vendados en cuero
- **Materiales y paleta:** tela encerada, pergamino quemado y tiza que alumbra
- **Equipo:** compás, rollos de mapas y la tiza
- **En las reglas:** vida 20, movimiento 4, defensa acero. Aguja de compás (ámbar, alcance 5); Tiza del abismo (apoyo); Plano quemado (apoyo).
- **Tiza del abismo:** Dibuja hasta 3 marcas seguidas en casillas vacías: la primera figura que pise cada una gasta 1 de movimiento más y la borra. (disparador en su turno; duración 3 rondas; coste 1 de sus 2 acciones; objetivo hasta 3 casillas a 4; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; se gasta al pisarla; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Plano quemado:** Al bajar a la mitad de su vida quema sus marcas. Una sola vez, puede cambiar su sitio por el de una marca suya a 3 casillas.
- **Amenaza:** encuentro propio; vida 20 / 26 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** mine, cave, ruins.
- **Modelo:** [`blind_cartographer.glb`](../../../apps/web/public/assets/models/characters/blind_cartographer.glb), 85.990 triángulos, 29 huesos, 26 clips, 1 dibujado, 2614 KB.
- **Láminas:** [vistas](blind_cartographer/turnaround.webp) · [clips](blind_cartographer/clips.webp) · [cinemática](blind_cartographer/cinematic.webp) · [en el juego](blind_cartographer/game.webp).
- **Estado:** PASS. La línea de tiza ya está pegada al mapa y el brillo plateado del hombro queda en una mancha gris tenue; anciano, venda, mapas y tiza encendida se leen. Queda menor que los rollos parezcan troncos de abedul y que el dibujo del mapa no se vea en la captura de juego.

<a id="lantern_mother"></a>

### La Madre de los Faroles, Quien no deja a nadie a oscuras · `lantern_mother`

![La Madre de los Faroles](lantern_mother/cinematic.webp)

*Encendía un farol por cada niño que no volvía del bosque. Se quedó sin ventanas donde colgarlos.*

- **Referencia:** BOSS-003. **Papel:** Jefa a distancia, escuda a los suyos. **Huella:** 1×2 (ampliación).
- **Anatomía y silueta:** mujer muy alta bajo una mortaja, dentro de un aro de faroles
- **Materiales y paleta:** paño funerario, latón y cristal empañado
- **Equipo:** un farol por cada niño y la vara con que los enciende
- **En las reglas:** vida 23, movimiento 3, defensa acero. Fulgor de farol (ámbar, alcance 5); Farol prestado (apoyo); Vidrio estallado (apoyo).
- **Farol prestado:** Un aliado visible a 3 gana Escudado 2. No se acumula. (disparador en su turno; duración 2 rondas o hasta absorber; coste 1 de sus 2 acciones; objetivo 1 aliado a la vista a 3; límite no se acumula sobre la misma figura; eventos `status`, `log`; en pantalla crónica y estado de la figura)
- **Vidrio estallado:** Al bajar a la mitad de su vida se apagan sus faroles: se pierden los escudos que prestó y desde entonces solo presta Escudado 1.
- **Amenaza:** encuentro propio; vida 23 / 30 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** graveyard, city, temple.
- **Modelo:** [`lantern_mother.glb`](../../../apps/web/public/assets/models/characters/lantern_mother.glb), 94.592 triángulos, 29 huesos, 26 clips, 1 dibujado, 3104 KB.
- **Láminas:** [vistas](lantern_mother/turnaround.webp) · [clips](lantern_mother/clips.webp) · [cinemática](lantern_mother/cinematic.webp) · [en el juego](lantern_mother/game.webp).
- **Estado:** PASS. Figura altísima bajo mortaja, máscara manchada y aro de faroles con algunos apagados; se reconoce al instante en el juego y la vara está bien sujeta. Menor: las perlas del borde de la máscara no llegan a tocarla (primer plano) y el paño claro delantero parece tablas.

<a id="copper_oath"></a>

### El Juramento de Cobre, Armadura que no se rinde · `copper_oath`

![El Juramento de Cobre](copper_oath/cinematic.webp)

*Juró no quitarse la coraza hasta vencer. No dijo a quién. Debajo ya no hay nadie que pueda aclararlo.*

- **Referencia:** BOSS-004. **Papel:** Jefe duelista, castiga a quien se queda. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** guerrero cerrado en cobre de pies a cabeza; dentro no se ve a nadie
- **Materiales y paleta:** cobre con cardenillo y manto ocre
- **Equipo:** espada corta mellada
- **En las reglas:** vida 25, movimiento 3, defensa acero. Alabarda de cobre (carmesí); Círculo de desafío (apoyo); Juramento partido (apoyo).
- **Círculo de desafío:** Marca 2 casillas a su alrededor: si el mismo héroe termina dos rondas seguidas en ellas, su primer ataque contra él hace +1 de daño. (disparador en su turno; duración 3 rondas; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 1; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Juramento partido:** Al bajar a la mitad de su vida se le rompe una placa: en cada ronda bloquea 1 menos en la primera defensa, y gana 1 de movimiento.
- **Amenaza:** encuentro propio; vida 25 / 33 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** sanctuary, fortress, ruins.
- **Modelo:** [`copper_oath.glb`](../../../apps/web/public/assets/models/characters/copper_oath.glb), 90.776 triángulos, 28 huesos, 26 clips, 1 dibujado, 3059 KB.
- **Láminas:** [vistas](copper_oath/turnaround.webp) · [clips](copper_oath/clips.webp) · [cinemática](copper_oath/cinematic.webp) · [en el juego](copper_oath/game.webp).
- **Estado:** PASS. Armadura cerrada de cobre con cardenillo, cuerno roto, manto ocre y espada corta mellada, con un brillo verdoso en la rendija y nadie dentro; sólida en todos los clips. Menor: una esquirla suelta junto al hombro izquierdo (frente y vista alta) y malla estirada en el faldón.

<a id="sluice_mouth"></a>

### La Boca de la Esclusa, Garganta del canal · `sluice_mouth`

![La Boca de la Esclusa](sluice_mouth/cinematic.webp)

*Taparon la esclusa para que no saliera el agua. No era el agua lo que quería salir.*

- **Referencia:** BOSS-005. **Papel:** Jefa colosal, domina el agua. **Huella:** 2×3 (ampliación).
- **Anatomía y silueta:** anfibio enorme cuya garganta es una compuerta
- **Materiales y paleta:** caparazón convexo, hierro oxidado, branquias rojas y cola acanalada
- **Equipo:** la reja que se le quedó dentro
- **En las reglas:** vida 30, movimiento 2, defensa acero. Mandíbula de compuerta (carmesí); Válvula abierta (apoyo); Corazón expuesto (apoyo).
- **Válvula abierta:** Señala hasta 4 casillas de agua unidas a su cuerpo. En su próximo turno, quien siga en ellas sufre 1 de daño y es empujado 1 casilla. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 4 casillas a 4 con agua; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`, `damage`; en pantalla casillas naranjas, texto al pasar el cursor y crónica)
- **Corazón expuesto:** Al bajar a la mitad de su vida abre el caparazón: pierde su escudo y la válvula solo alcanza 2 casillas.
- **Amenaza:** encuentro propio; vida 30 / 39 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** canal, marsh, cave.
- **Modelo:** [`sluice_mouth.glb`](../../../apps/web/public/assets/models/characters/sluice_mouth.glb), 65.998 triángulos, 26 huesos, 26 clips, 1 dibujado, 2404 KB.
- **Láminas:** [vistas](sluice_mouth/turnaround.webp) · [clips](sluice_mouth/clips.webp) · [cinemática](sluice_mouth/cinematic.webp) · [en el juego](sluice_mouth/game.webp).
- **Estado:** PASS. Anfibio enorme de caparazón convexo, branquias rojas y reja oxidada que se levanta de verdad y deja ver un hueco; llena su huella y manda en el juego. Menor: la compuerta va sobre la nuca y no en la garganta, lo que hay dentro es una bola roja lisa (fotogramas 6, 8 y 10 y render de cripta) y la piel brilla demasiado.

<a id="quarry_widow"></a>

### La Viuda de la Cantera, Raíz y luto · `quarry_widow`

![La Viuda de la Cantera](quarry_widow/cinematic.webp)

*La cantera se tragó a su marido y ella plantó un árbol encima. El árbol lo encontró.*

- **Referencia:** BOSS-006. **Papel:** Jefa enorme, cerca con raíces. **Huella:** 2×2 (ampliación).
- **Anatomía y silueta:** un árbol que varias generaciones tallaron en la roca hasta que tuvo forma de mujer
- **Materiales y paleta:** piedra de cantera, raíz rojiza y un vacío encendido en el torso
- **Equipo:** ninguno
- **En las reglas:** vida 27, movimiento 3, defensa acero. Garra de luto (ámbar); Raíces de luto (apoyo); Corte del tronco (apoyo).
- **Raíces de luto:** Marca 3 casillas libres a la vista: son terreno difícil hasta su próximo turno. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 3 casillas a 4; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`; en pantalla casillas moradas, texto al pasar el cursor y crónica)
- **Corte del tronco:** Al bajar a la mitad de su vida brota una raíz con 4 de vida. Si la destruís, sus marcas desaparecen y no puede poner más durante una ronda.
- **Amenaza:** encuentro propio; vida 27 / 36 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** forest, ruins, mine.
- **Modelo:** [`quarry_widow.glb`](../../../apps/web/public/assets/models/characters/quarry_widow.glb), 136.592 triángulos, 29 huesos, 26 clips, 1 dibujado, 3885 KB.
- **Láminas:** [vistas](quarry_widow/turnaround.webp) · [clips](quarry_widow/clips.webp) · [cinemática](quarry_widow/cinematic.webp) · [en el juego](quarry_widow/game.webp).
- **Estado:** PARTIAL. Buena idea y gran silueta: corona de ramas con velas, faldón de lajas, raíces rojas y hueco en el torso. Las lágrimas son varillas naranjas rígidas que cuelgan del mentón (primer plano), la luz del torso es una lámina plana que casi no se ve en el juego, y los hombros y brazos de culturista borran la forma de mujer (frente, espalda y render de cripta).

<a id="black_salt_alchemist"></a>

### El Alquimista de la Sal Negra, Destilador de cosechas muertas · `black_salt_alchemist`

![El Alquimista de la Sal Negra](black_salt_alchemist/cinematic.webp)

*Vendía sal para que las tierras del vecino no dieran nada. Al final se la vendió a todos.*

- **Referencia:** BOSS-007. **Papel:** Jefe a distancia, siembra sal. **Huella:** 1×1 (ampliación).
- **Anatomía y silueta:** hombre con capote y una máscara de porcelana por la que respira
- **Materiales y paleta:** lona blanca sucia, porcelana, vidrio con sal y cobre
- **Equipo:** retortas a la espalda y cinturón de frascos
- **En las reglas:** vida 22, movimiento 3, defensa acero. Frasco de sal (ámbar, alcance 5); Retorta de sal (apoyo); Péndulo roto (apoyo).
- **Retorta de sal:** Coloca hasta 2 marcas a 3 casillas. Al empezar su próximo turno, quien siga en ellas sufre 1 de daño. (disparador en su turno; duración hasta su próximo turno; coste 1 de sus 2 acciones; objetivo hasta 2 casillas a 3; límite una marca suya de cada clase a la vez; cada figura la sufre una sola vez; nunca tapa una salida; eventos `marks`, `damage`; en pantalla casillas naranjas, texto al pasar el cursor y crónica)
- **Péndulo roto:** Al bajar a la mitad de su vida pierde la retorta grande: solo coloca 1 marca cada vez, y gana 1 de movimiento.
- **Amenaza:** encuentro propio; vida 22 / 29 (Acto I / II), ×1,25 con 3 héroes y ×1,5 con 4. **Lugares:** forge, city, temple.
- **Modelo:** [`black_salt_alchemist.glb`](../../../apps/web/public/assets/models/characters/black_salt_alchemist.glb), 88.887 triángulos, 29 huesos, 26 clips, 1 dibujado, 2847 KB.
- **Láminas:** [vistas](black_salt_alchemist/turnaround.webp) · [clips](black_salt_alchemist/clips.webp) · [cinemática](black_salt_alchemist/cinematic.webp) · [en el juego](black_salt_alchemist/game.webp).
- **Estado:** PASS. Máscara de porcelana con filtros de cobre, capote blanco sucio con sal en el bajo, retorta a la espalda y cinturón de frascos: concepto entregado y muy reconocible en el juego. Menor: granos de sal suspendidos alrededor de las botas en todas las vistas y dos ranuras oscuras en la capucha sin explicación.
