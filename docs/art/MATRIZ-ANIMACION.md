# Matriz de cobertura de animación

Generada con `npx tsx tools/animation-matrix.ts` a partir del registro, las reglas y lo que el laboratorio ha jugado de verdad. No se edita a mano.

- **Clip:** «propio» si solo lo usa esa carta; «compartido» si otras cartas usan el mismo gesto. Un clip compartido no cuenta como animación única.
- Las cartas de mazo, que se compran con experiencia, y las de armas encontradas se jugaron con el arma de su clase en un héroe del arquetipo; cualquiera del mismo arquetipo puede usarlas.
- **Navegador:** la carta se jugó con el motor real en `/dev/animation-lab` y se vio sonar el clip esperado.
- **Pasivas y reacciones:** el motor las dispara solo cuando toca (`specialization.spec.ts`); el laboratorio enseña lo que se ve en ese momento. Una pasiva no tiene gesto: solo su nombre y su marca.
- **Multijugador:** la carta se jugó con dos navegadores en la misma sala. Las demás usan el mismo camino de código, pero no se han probado así.
- Fuente de todos los clips: `art/scripts/hero_clips.py` → `art/blender/heroes/hero_clips.blend` → `characters/hero-clips.glb`.

## Resumen

- Cartas jugadas: **229** entre 21 héroes; con fallo: **0**.
- Clips en la biblioteca: **271**. Gestos distintos usados por estas cartas: **62**, de los que 23 son propios de una sola carta.
- Cartas con entrada en el registro que el laboratorio no ha jugado: Flecha clavadora, Andanada, Nova de escarcha, Prender, Pira.

## Kael (`kael`)

Ficha: héroe original · postura `guard` · figura `characters/kael.glb` · revisión: con reservas: la espada roza el escudo en el tajo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` compartido con Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Formación de guardia `guard_formation` | jugable | `point` compartido con Cerrar filas, Guía del umbral, Piel de escamas, Piel de tormenta, Vorágine de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Punto firme `firm_footing` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Escolta de acero `iron_escort` | jugable | `dash` compartido con Paso de acero, Intercepción, Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | shield | shield | ✓ | no probada | — |
| Muralla itinerante `walking_wall` | jugable | `brace` compartido con Último bastión, Postura protectora | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Inquebrantable `unbreakable` | jugable | `last_stand` propio | impacto 0.98; estela 0.84–1.008 | shield | heavy | ✓ | no probada | — |
| Embestida `ram` | jugable | `ram` propio | impacto 0.437 | dust | heavy | ✓ | no probada | — |
| Intercepción `interception` | jugable | `dash` compartido con Escolta de acero, Paso de acero, Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | — | shield | ✓ | no probada | — |
| Último bastión `last_bastion` | jugable | `brace` compartido con Muralla itinerante, Postura protectora | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Hoja de retorno `returning_blade` | jugable | `throw_sword` propio | impacto 0.383 | blade | sword | ✓ | no probada | — |
| Hoja de Zaguán `w_doorway_blade` | jugable | `slash` compartido con Tajo de espada, Corte de sable, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Espada de la Vela Larga `w_long_vigil_sword` | jugable | `slash` compartido con Tajo de espada, Corte de sable, Hoja de Zaguán, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Lanza de Jabalí `w_boar_spear` | jugable | `thrust` compartido con Alabarda del Puente Viejo, Lanza de Espino Negro, Alabarda del Juramento Roto | impacto 0.418; estela 0.285–0.475 | estela | thrust | ✓ | no probada | — |
| Alabarda del Puente Viejo `w_bridge_halberd` | jugable | `thrust` compartido con Lanza de Jabalí, Lanza de Espino Negro, Alabarda del Juramento Roto | impacto 0.418; estela 0.285–0.475 | estela | thrust | ✓ | no probada | — |
| Hachas de Lanzar `w_throwing_hatchets` | jugable | `fling` compartido con Venablo de Vuelta, Arpón de Cadena | impacto 0.46; estela 0.34–0.56 | held | whirr | ✓ | no probada | — |
| Ballesta de Portillo `w_gate_crossbow` | jugable | `loose` compartido con Ballestilla de Manga, Trabuco de Galería, Arbalesta de Asedio, Ballestilla Doble, Mosquete de Ceniza | impacto 0.529 | quarrel | quarrel | ✓ | no probada | — |
| Ballestilla de Manga `w_sleeve_crossbow` | jugable | `loose` compartido con Ballesta de Portillo, Trabuco de Galería, Arbalesta de Asedio, Ballestilla Doble, Mosquete de Ceniza | impacto 0.529 | quarrel | quarrel | ✓ | no probada | — |
| Honda de Pastor `w_shepherd_sling` | jugable | `sling_shot` compartido con Red de Pajarero, Honda Cometa | impacto 0.743; estela 0.27–0.783 | stone | sling | ✓ | no probada | — |
| Red de Pajarero `w_fowler_net` | jugable | `sling_shot` compartido con Honda de Pastor, Honda Cometa | impacto 0.743; estela 0.27–0.783 | held | whirr | ✓ | no probada | — |
| Trabuco de Galería `w_gallery_blunderbuss` | jugable | `loose` compartido con Ballesta de Portillo, Ballestilla de Manga, Arbalesta de Asedio, Ballestilla Doble, Mosquete de Ceniza | impacto 0.529 | shot | gunshot | ✓ | no probada | — |
| Sable de Plata de Tumba `w_gravesilver_saber` | jugable | `slash` compartido con Tajo de espada, Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Espada del Regente Mudo `w_mute_regent_sword` | jugable | `slash` compartido con Tajo de espada, Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Lanza de Espino Negro `w_blackthorn_spear` | jugable | `thrust` compartido con Lanza de Jabalí, Alabarda del Puente Viejo, Alabarda del Juramento Roto | impacto 0.418; estela 0.285–0.475 | estela | thrust | ✓ | no probada | — |
| Alabarda del Juramento Roto `w_broken_oath_halberd` | jugable | `thrust` compartido con Lanza de Jabalí, Alabarda del Puente Viejo, Lanza de Espino Negro | impacto 0.418; estela 0.285–0.475 | estela | thrust | ✓ | no probada | — |
| Venablo de Vuelta `w_returning_javelin` | jugable | `fling` compartido con Hachas de Lanzar, Arpón de Cadena | impacto 0.46; estela 0.34–0.56 | held | whirr | ✓ | no probada | — |
| Hoja de Vísperas `w_vesper_blade` | jugable | `slash` compartido con Tajo de espada, Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Arbalesta de Asedio `w_siege_arbalest` | jugable | `loose` compartido con Ballesta de Portillo, Ballestilla de Manga, Trabuco de Galería, Ballestilla Doble, Mosquete de Ceniza | impacto 0.529 | quarrel | quarrel | ✓ | no probada | — |
| Ballestilla Doble `w_double_handbow` | jugable | `loose` compartido con Ballesta de Portillo, Ballestilla de Manga, Trabuco de Galería, Arbalesta de Asedio, Mosquete de Ceniza | impacto 0.529 | quarrel | quarrel | ✓ | no probada | — |
| Honda Cometa `w_comet_sling` | jugable | `sling_shot` compartido con Honda de Pastor, Red de Pajarero | impacto 0.743; estela 0.27–0.783 | ember | sling | ✓ | no probada | — |
| Arpón de Cadena `w_chain_harpoon` | jugable | `fling` compartido con Hachas de Lanzar, Venablo de Vuelta | impacto 0.46; estela 0.34–0.56 | held | chain | ✓ | no probada | — |
| Mosquete de Ceniza `w_ash_musket` | jugable | `loose` compartido con Ballesta de Portillo, Ballestilla de Manga, Trabuco de Galería, Arbalesta de Asedio, Ballestilla Doble | impacto 0.529 | shot | gunshot | ✓ | no probada | — |

## Sylra (`sylra`)

Ficha: héroe original · postura `bow` · figura `characters/sylra.glb` · revisión: con reservas: algo de capa abierta al disparar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Disparo preciso `precise_shot` | jugable | `shoot` compartido con Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Rastro leído `read_trail` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Puesto elevado `high_post` | jugable | `listen` compartido con Dominio del terreno, Detectar trampas de todas las posturas | impacto 0.65 | dust | step | ✓ | no probada | — |
| Disparo de contención `containing_shot` | jugable | `shoot_low` propio | impacto 0.744 | arrow | arrow | ✓ | no probada | — |
| Dominio del terreno `terrain_mastery` | jugable | `listen` compartido con Puesto elevado, Detectar trampas de todas las posturas | impacto 0.65 | magic | magic | ✓ | no probada | — |
| Lluvia de flechas `rain_of_arrows` | jugable | `shoot_sky` propio | impacto 0.93 | arrow | arrow | ✓ | no probada | — |
| Doble disparo `double_shot` | jugable | `shoot` compartido con Disparo preciso, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Disparo perforante `piercing_shot` | jugable | `shoot_far` propio | impacto 0.952 | arrow | arrow | ✓ | no probada | — |
| Flecha encantada `enchanted_shot` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de Seto `w_hedge_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de Garza `w_heron_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de Láminas `w_laminated_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco Silbador `w_whistling_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de Cornamenta `w_antler_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de la Viuda `w_widow_longbow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Recurvo de Tormenta `w_storm_recurve` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Arco de Niebla `w_mist_bow` | jugable | `shoot` compartido con Disparo preciso, Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta | impacto 0.69 | arrow | arrow | ✓ | no probada | — |

## Eldric (`eldric`)

Ficha: héroe original · postura `staff` · figura `characters/eldric.glb` · revisión: túnica cerrada al correr y manos limpias con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Proyectil arcano `arcane_bolt` | jugable | `bolt` compartido con Varilla de Rescoldo, Báculo de Carrizo, Pararrayos Doblado, Báculo de la Pira, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Trazar el sello `trace_seal` | jugable | `conjure` compartido con Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | magic | seal | ✓ | no probada | — |
| Resonancia latente `latent_resonance` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Cierre del umbral `threshold_closing` | jugable | `nova` compartido con Rompiente | impacto 0.552 | magic | seal | ✓ | no probada | — |
| Convergencia `convergence` | jugable | `cataclysm` compartido con Cataclismo arcano, Ventisca, Cámara imposible, Dragón desatado, Vorágine | impacto 1.122 | magic | magic | ✓ | no probada | — |
| Cataclismo arcano `arcane_cataclysm` | jugable | `cataclysm` compartido con Convergencia, Ventisca, Cámara imposible, Dragón desatado, Vorágine | impacto 1.122 | magic | magic | ✓ | no probada | — |
| Bola de fuego `fireball` | jugable | `hurl` compartido con Infierno, Mordisco del leviatán | impacto 0.696 | fire + fire | fire | ✓ | no probada | — |
| Infierno `inferno` | jugable | `hurl` compartido con Bola de fuego, Mordisco del leviatán | impacto 0.696 | fire + fire | fire | ✓ | no probada | — |
| Esquirla de hielo `ice_shard` | jugable | `bolt_sweep` propio | impacto 0.48; estela 0.34–0.56 | frost | frost | ✓ | no probada | — |
| Prisión glacial `glacial_prison` | jugable | `conjure` compartido con Trazar el sello, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | frost | frost | ✓ | no probada | — |
| Teletransporte `teleport` | jugable | `blink` compartido con Pliegue del espacio | impacto 0.28 | — | magic | ✓ | no probada | — |
| Ventisca `blizzard` | jugable | `cataclysm` compartido con Convergencia, Cataclismo arcano, Cámara imposible, Dragón desatado, Vorágine | impacto 1.122 | frost | frost | ✓ | no probada | — |
| Varilla de Rescoldo `w_cinder_wand` | jugable | `bolt` compartido con Proyectil arcano, Báculo de Carrizo, Pararrayos Doblado, Báculo de la Pira, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | fire | fire | ✓ | no probada | — |
| Báculo de Carrizo `w_reed_staff` | jugable | `bolt` compartido con Proyectil arcano, Varilla de Rescoldo, Pararrayos Doblado, Báculo de la Pira, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Pararrayos Doblado `w_bent_lightning_rod` | jugable | `bolt` compartido con Proyectil arcano, Varilla de Rescoldo, Báculo de Carrizo, Báculo de la Pira, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Bastón de Cascabeles `w_bell_staff` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | holy + holy | bell | ✓ | no probada | — |
| Báculo de la Pira `w_pyre_staff` | jugable | `bolt` compartido con Proyectil arcano, Varilla de Rescoldo, Báculo de Carrizo, Pararrayos Doblado, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | fire | fire | ✓ | no probada | — |
| Vara de Glaciar `w_glacier_rod` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Punto de anclaje, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | frost + frost | frost | ✓ | no probada | — |
| Varita del Ocaso `w_dusk_wand` | jugable | `bolt` compartido con Proyectil arcano, Varilla de Rescoldo, Báculo de Carrizo, Pararrayos Doblado, Báculo de la Pira, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |

## Maelis (`maelis`)

Ficha: héroe original · postura `mace` · figura `characters/maelis.glb` · revisión: costados cerrados y sin restos de dedos

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Golpe sagrado `sacred_strike` | jugable | `mace` compartido con Maza de Peaje, Garrote de Feria, Mayal de Cadena, Maza del Toque de Difuntos, Rosario de Hierro, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | sword | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `heal` compartido con Mano firme, Plegaria reparadora, Cetro de Raíz, Cetro del Coro | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Luz de refugio `shelter_light` | jugable | `ward` compartido con Égida radiante | impacto 0.529 | shield | shield | ✓ | no probada | — |
| Vigilia `vigil` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Mano firme `steady_hand` | jugable | `heal` compartido con Luz sanadora, Plegaria reparadora, Cetro de Raíz, Cetro del Coro | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Santuario móvil `moving_sanctuary` | jugable | `dawn` compartido con Segundo amanecer | impacto 0.9 | holy | heal | ✓ | no probada | — |
| Segundo amanecer `second_dawn` | jugable | `dawn` compartido con Santuario móvil | impacto 0.9 | holy | heal | ✓ | no probada | — |
| Égida radiante `radiant_ward` | jugable | `ward` compartido con Luz de refugio | impacto 0.529 | shield | shield | ✓ | no probada | — |
| Bendición `blessing` | jugable | `bless` propio | impacto 0.52 | holy | heal | ✓ | ✓ | — |
| Plegaria reparadora `mending_prayer` | jugable | `heal` compartido con Luz sanadora, Mano firme, Cetro de Raíz, Cetro del Coro | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Maza de Peaje `w_toll_mace` | jugable | `mace` compartido con Golpe sagrado, Garrote de Feria, Mayal de Cadena, Maza del Toque de Difuntos, Rosario de Hierro, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | blunt | ✓ | no probada | — |
| Garrote de Feria `w_fairground_cudgel` | jugable | `mace` compartido con Golpe sagrado, Maza de Peaje, Mayal de Cadena, Maza del Toque de Difuntos, Rosario de Hierro, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | blunt | ✓ | no probada | — |
| Mayal de Cadena `w_tether_flail` | jugable | `mace` compartido con Golpe sagrado, Maza de Peaje, Garrote de Feria, Maza del Toque de Difuntos, Rosario de Hierro, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | chain | ✓ | no probada | — |
| Cetro de Raíz `w_root_scepter` | jugable | `heal` compartido con Luz sanadora, Mano firme, Plegaria reparadora, Cetro del Coro | impacto 0.55 | holy | magic | ✓ | no probada | — |
| Maza del Toque de Difuntos `w_knell_mace` | jugable | `mace` compartido con Golpe sagrado, Maza de Peaje, Garrote de Feria, Mayal de Cadena, Rosario de Hierro, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | blunt | ✓ | no probada | — |
| Rosario de Hierro `w_iron_rosary` | jugable | `mace` compartido con Golpe sagrado, Maza de Peaje, Garrote de Feria, Mayal de Cadena, Maza del Toque de Difuntos, Mazazo | impacto 0.396; estela 0.27–0.486 | estela | chain | ✓ | no probada | — |
| Cetro del Coro `w_choir_scepter` | jugable | `heal` compartido con Luz sanadora, Mano firme, Plegaria reparadora, Cetro de Raíz | impacto 0.55 | holy | magic | ✓ | no probada | — |

## Orsen (`orsen`)

Ficha: Avric · postura `mace` · figura `characters/orsen.glb` · revisión: cuerpo propio; apto

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Mazazo `mace_blow` | jugable | `mace` compartido con Golpe sagrado, Maza de Peaje, Garrote de Feria, Mayal de Cadena, Maza del Toque de Difuntos, Rosario de Hierro | impacto 0.396; estela 0.27–0.486 | estela | sword | ✓ | no probada | — |
| Compás de marcha `marching_beat` | jugable | `toll` compartido con Cambio de cadencia, Coro del rescoldo, Campana de clemencia | impacto 0.42, 0.78, 1.13 | holy | bell | ✓ | no probada | — |
| Respuesta al motivo `motif_answer` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Cambio de cadencia `cadence_change` | jugable | `toll` compartido con Compás de marcha, Coro del rescoldo, Campana de clemencia | impacto 0.42, 0.78, 1.13 | shield | bell | ✓ | no probada | — |
| Coro del rescoldo `ember_chorus` | jugable | `toll` compartido con Compás de marcha, Cambio de cadencia, Campana de clemencia | impacto 0.42, 0.78, 1.13 | holy | bell | ✓ | no probada | — |
| Campana de clemencia `bell_of_mercy` | jugable | `toll` compartido con Compás de marcha, Cambio de cadencia, Coro del rescoldo | impacto 0.42, 0.78, 1.13 | heal | bell | ✓ | no probada | — |

## Ismere (`ismere`)

Ficha: Leoric · postura `staff` · figura `characters/ismere.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Proyectil arcano `arcane_bolt` | jugable | `bolt` compartido con Varilla de Rescoldo, Báculo de Carrizo, Pararrayos Doblado, Báculo de la Pira, Varita del Ocaso, Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Punto de anclaje `anchor_point` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | magic | magic | ✓ | no probada | — |
| Eco de posición `position_echo` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Pliegue del espacio `space_fold` | jugable | `blink` compartido con Teletransporte | impacto 0.28 | magic | magic | ✓ | no probada | — |
| Cámara imposible `impossible_chamber` | jugable | `cataclysm` compartido con Convergencia, Cataclismo arcano, Ventisca, Dragón desatado, Vorágine | impacto 1.122 | magic | magic | ✓ | no probada | — |
| La página abierta `open_page` | jugable | `read` propio | impacto 1.08 | magic | magic | ✓ | no probada | — |

## Nilo (`nilo`)

Ficha: Tumbo · postura `dagger` · figura `characters/nilo.glb` · revisión: cámara al reaparecer corregida; conserva las dos dagas al lanzar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Ráfaga de dagas `dagger_flurry` | jugable | `flurry` compartido con Garras de tinta, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Manos rápidas `quick_hands` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Trampa de paso `step_trap` | jugable | `search` propio de todas las posturas | impacto 0.5 | dust | lever | ✓ | no probada | — |
| Ángulo favorable `favorable_angle` | jugable | `show` propio de todas las posturas | impacto 0.99 | dust | step | ✓ | no probada | — |
| Botín calculado `calculated_haul` | jugable | `toss` propio de todas las posturas | impacto 0.414 | heal | loot | ✓ | no probada | — |
| Por la chimenea `vanish` | jugable | `smoke` compartido con Huella velada, Eclipse táctico de todas las posturas | impacto 0.45 | dust | step | ✓ | ✓ | — |
| Reaparecer `reappear` | jugable | `slip` compartido con Finta cenicienta, Desliz del velo, Retirada ágil de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Reaparecer `reappear` | jugable | `slip` compartido con Finta cenicienta, Desliz del velo, Retirada ágil de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Cuchillo de la Lonja `w_fishwife_knife` | jugable | `stab` compartido con Hoja envenenada, Estilete de Vidrio, Kris de Sombra | impacto 0.357; estela 0.255–0.425 | estela | cut | ✓ | no probada | — |
| Reaparecer `reappear` | jugable | `slip` compartido con Finta cenicienta, Desliz del velo, Retirada ágil de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Estilete de Vidrio `w_glass_stiletto` | jugable | `stab` compartido con Hoja envenenada, Cuchillo de la Lonja, Kris de Sombra | impacto 0.357; estela 0.255–0.425 | estela | cut | ✓ | no probada | — |
| Reaparecer `reappear` | jugable | `slip` compartido con Finta cenicienta, Desliz del velo, Retirada ágil de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Kris de Sombra `w_shadow_kris` | jugable | `stab` compartido con Hoja envenenada, Cuchillo de la Lonja, Estilete de Vidrio | impacto 0.357; estela 0.255–0.425 | estela | cut | ✓ | no probada | — |

## Vesna (`vesna`)

Ficha: Ravaella · postura `staff` · figura `characters/vesna.glb` · revisión: apto; el faldón se abre mucho en el latigazo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Latigazo de tormenta `storm_lash` | jugable | `lash` compartido con Latigazo de marea | impacto 0.46; estela 0.34–0.56 | bolt | magic | ✓ | no probada | faldón de Vesna muy abierto |
| Punto de anclaje `anchor_point` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Servidor de hollín, Velo de restos, Resaca, Agua viva | impacto 0.744 | magic | magic | ✓ | no probada | — |
| Eco de posición `position_echo` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Pliegue del espacio `space_fold` | jugable | `blink` compartido con Teletransporte | impacto 0.28 | magic | magic | ✓ | no probada | — |
| Cámara imposible `impossible_chamber` | jugable | `cataclysm` compartido con Convergencia, Cataclismo arcano, Ventisca, Dragón desatado, Vorágine | impacto 1.122 | magic | magic | ✓ | no probada | — |
| Ojo de la tormenta `eye_of_storm` | jugable | `storm_eye` compartido con Piel de tormenta | impacto 0.77 | magic | magic | ✓ | ✓ | — |

## Torvald (`torvald`)

Ficha: Grisban · postura `axe` · figura `characters/torvald.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo brutal `brutal_cleave` | jugable | `cleave` compartido con Mandoble del Campanero, Mandoble de Resaca, Hacha Quijada de Brasa | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Pulso salvaje `savage_pulse` | jugable | `taunt_axe` compartido con Desafío | impacto 0.384, 0.564 | fire | heavy | ✓ | no probada | — |
| Cuerpo curtido `hardened_hide` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Impacto de ruptura `rupture_blow` | jugable | `hew` compartido con Golpe desgarrador, Golpe demoledor | impacto 0.46; estela 0.32–0.6 | estela | heavy | ✓ | no probada | — |
| Fulgor del último aliento `last_gasp_flash` | jugable | `whirl` compartido con Hacha giratoria, Inquebrantable, Segadora de Carrizos, Guadaña de Luna Baja | impacto 0.54; estela 0.24–0.92 | fire | heavy | ✓ | no probada | — |
| Un árbol más `one_more_tree` | jugable | `execute` compartido con Golpe del verdugo | impacto 0.81; estela 0.675–0.864 | estela | heavy | ✓ | no probada | el hacha se clava en el suelo |
| Golpe del verdugo `headsman_stroke` | jugable | `execute` compartido con Un árbol más | impacto 0.81; estela 0.675–0.864 | estela | heavy | ✓ | no probada | el hacha se clava en el suelo |
| Mandoble del Campanero `w_bellfounder_greatsword` | jugable | `cleave` compartido con Tajo brutal, Mandoble de Resaca, Hacha Quijada de Brasa | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Segadora de Carrizos `w_reed_reaper` | jugable | `whirl` compartido con Hacha giratoria, Inquebrantable, Fulgor del último aliento, Guadaña de Luna Baja | impacto 0.54; estela 0.24–0.92 | estela | reap | ✓ | no probada | — |
| Mandoble de Resaca `w_undertow_greatsword` | jugable | `cleave` compartido con Tajo brutal, Mandoble del Campanero, Hacha Quijada de Brasa | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Hacha Quijada de Brasa `w_cinderjaw_axe` | jugable | `cleave` compartido con Tajo brutal, Mandoble del Campanero, Mandoble de Resaca | impacto 0.504; estela 0.336–0.588 | estela | chop | ✓ | no probada | el hacha toca el suelo |
| Guadaña de Luna Baja `w_low_moon_scythe` | jugable | `whirl` compartido con Hacha giratoria, Inquebrantable, Fulgor del último aliento, Segadora de Carrizos | impacto 0.54; estela 0.24–0.92 | estela | reap | ✓ | no probada | — |

## Runa (`runa`)

Ficha: Ashrian · postura `crook` · figura `characters/runa.glb` · revisión: corregido (sin restos de peana)

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Golpe de cayado `crook_sweep` | jugable | `crook` propio | impacto 0.45; estela 0.3–0.58 | estela | sword | ✓ | no probada | — |
| Señal del rescoldo `ember_signal` | jugable | `soothe` compartido con Círculo de memoria, Purificación, Plegaria reparadora | impacto 0.55 | holy | heal | ✓ | no probada | — |
| Memoria de los vivos `memory_of_living` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Guía del umbral `threshold_guide` | jugable | `point` compartido con Formación de guardia, Cerrar filas, Piel de escamas, Piel de tormenta, Vorágine de todas las posturas | impacto 0.42 | holy | step | ✓ | no probada | — |
| Círculo de memoria `memory_circle` | jugable | `soothe` compartido con Señal del rescoldo, Purificación, Plegaria reparadora | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Bandada `murder_of_crows` | jugable | `whistle` propio | impacto 0.812 | death | step | ✓ | no probada | — |
| Purificación `purification` | jugable | `soothe` compartido con Señal del rescoldo, Círculo de memoria, Plegaria reparadora | impacto 0.55 | holy | heal | ✓ | no probada | — |
| Plegaria reparadora `mending_prayer` | jugable | `soothe` compartido con Señal del rescoldo, Círculo de memoria, Purificación | impacto 0.55 | heal | heal | ✓ | no probada | — |

## Aldous (`aldous`)

Ficha: Rendiel · postura `hammer` · figura `characters/aldous.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Martillazo votivo `votive_smash` | jugable | `smash` compartido con Almádena de Cantera, Martillo de la Montaña Hueca, Rompesellos | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Luz de refugio `shelter_light` | jugable | `invoke` compartido con Mano firme, Santuario móvil, Luz sanadora, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | shield | shield | ✓ | no probada | — |
| Vigilia `vigil` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Mano firme `steady_hand` | jugable | `invoke` compartido con Luz de refugio, Santuario móvil, Luz sanadora, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Santuario móvil `moving_sanctuary` | jugable | `invoke` compartido con Luz de refugio, Mano firme, Luz sanadora, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | holy | heal | ✓ | no probada | — |
| La última puntada `last_stitch` | jugable | `mend` propio de todas las posturas | impacto 0.868 | heal | heal | ✓ | no probada | — |
| Almádena de Cantera `w_quarry_maul` | jugable | `smash` compartido con Martillazo votivo, Martillo de la Montaña Hueca, Rompesellos | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Martillo de la Montaña Hueca `w_hollow_mountain_hammer` | jugable | `smash` compartido con Martillazo votivo, Almádena de Cantera, Rompesellos | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Rompesellos `w_sealbreaker` | jugable | `smash` compartido con Martillazo votivo, Almádena de Cantera, Martillo de la Montaña Hueca | impacto 0.525; estela 0.357–0.588 | estela | chop | ✓ | no probada | — |

## Liss (`liss`)

Ficha: Jain · postura `bow` · figura `characters/liss.glb` · revisión: cuerpo propio; apto

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Disparo preciso `precise_shot` | jugable | `shoot` compartido con Doble disparo, Flecha encantada, Arco de Seto, Arco de Garza, Arco de Láminas, Arco Silbador, Arco de Cornamenta, Arco de la Viuda, Recurvo de Tormenta, Arco de Niebla | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Rastro leído `read_trail` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Puesto elevado `high_post` | jugable | `listen` compartido con Dominio del terreno, Detectar trampas de todas las posturas | impacto 0.65 | dust | step | ✓ | no probada | — |
| Disparo de contención `containing_shot` | jugable | `shoot_low` propio | impacto 0.744 | arrow | arrow | ✓ | no probada | — |
| Dominio del terreno `terrain_mastery` | jugable | `listen` compartido con Puesto elevado, Detectar trampas de todas las posturas | impacto 0.65 | magic | magic | ✓ | no probada | — |
| Correr con el río `river_run` | jugable | `dash` compartido con Escolta de acero, Paso de acero, Intercepción, Entre dos pasos de todas las posturas | impacto 0.32 | dust | step | ✓ | no probada | — |

## Kerra (`kerra`)

Ficha: Tinashi · postura `hatchet` · figura `characters/kerra.glb` · revisión: apto; golpe sincronizado

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de hachuela `hatchet_chop` | jugable | `chop` compartido con Hacha de Carbonera, Pico de Zapador, Gancho de Raigón, Hoz de Plañidera, Cuchilla de Invierno | impacto 0.336; estela 0.224–0.416 | estela | sword | ✓ | no probada | — |
| Huella velada `veiled_trail` | jugable | `smoke` compartido con Eclipse táctico, Por la chimenea de todas las posturas | impacto 0.45 | dust | step | ✓ | no probada | — |
| Borde umbrío `shade_edge` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Desliz del velo `veil_slip` | jugable | `slip` compartido con Finta cenicienta, Retirada ágil, Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Eclipse táctico `tactical_eclipse` | jugable | `smoke` compartido con Huella velada, Por la chimenea de todas las posturas | impacto 0.45 | dust | magic | ✓ | no probada | — |
| Entre dos pasos `between_steps` | jugable | `dash` compartido con Escolta de acero, Paso de acero, Intercepción, Correr con el río de todas las posturas | impacto 0.32 | dust | magic | ✓ | no probada | — |
| Golpe en la sombra `shadow_strike` | jugable | `hook_chop` propio | impacto 0.365; estela 0.255–0.476 | estela | sword | ✓ | no probada | — |
| Hacha de Carbonera `w_charcoal_axe` | jugable | `chop` compartido con Tajo de hachuela, Pico de Zapador, Gancho de Raigón, Hoz de Plañidera, Cuchilla de Invierno | impacto 0.336; estela 0.224–0.416 | estela | chop | ✓ | no probada | — |
| Pico de Zapador `w_sapper_pick` | jugable | `chop` compartido con Tajo de hachuela, Hacha de Carbonera, Gancho de Raigón, Hoz de Plañidera, Cuchilla de Invierno | impacto 0.336; estela 0.224–0.416 | estela | chop | ✓ | no probada | — |
| Gancho de Raigón `w_root_hook` | jugable | `chop` compartido con Tajo de hachuela, Hacha de Carbonera, Pico de Zapador, Hoz de Plañidera, Cuchilla de Invierno | impacto 0.336; estela 0.224–0.416 | estela | cut | ✓ | no probada | — |
| Hoz de Plañidera `w_mourner_sickle` | jugable | `chop` compartido con Tajo de hachuela, Hacha de Carbonera, Pico de Zapador, Gancho de Raigón, Cuchilla de Invierno | impacto 0.336; estela 0.224–0.416 | estela | cut | ✓ | no probada | — |
| Cuchilla de Invierno `w_winter_cleaver` | jugable | `chop` compartido con Tajo de hachuela, Hacha de Carbonera, Pico de Zapador, Gancho de Raigón, Hoz de Plañidera | impacto 0.336; estela 0.224–0.416 | estela | chop | ✓ | no probada | — |

## Sabeth (`sabeth`)

Ficha: Viuda Tarha · postura `staff` · figura `characters/sabeth.glb` · revisión: los dos disparos de su maleficio apuntan al frente

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Saeta de escarcha `frost_bolt` | jugable | `bolt` compartido con Proyectil arcano, Varilla de Rescoldo, Báculo de Carrizo, Pararrayos Doblado, Báculo de la Pira, Varita del Ocaso | impacto 0.47; estela 0.36–0.5 | frost | frost | ✓ | no probada | — |
| Recoger vestigios `gather_vestiges` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Servidor de hollín `soot_servant` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Velo de restos, Resaca, Agua viva | impacto 0.744 | dust | magic | ✓ | no probada | — |
| Velo de restos `veil_of_remains` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Resaca, Agua viva | impacto 0.744 | dust | magic | ✓ | no probada | — |
| Pacto del rescoldo `ember_pact` | jugable | `twin_hex` compartido con Dos nombres | impacto 0.54, 0.891; estela 0.378–0.567 | fire | fire | ✓ | no probada | — |
| Dos nombres `two_names` | jugable | `twin_hex` compartido con Pacto del rescoldo | impacto 0.54, 0.891; estela 0.378–0.567 | frost | frost | ✓ | no probada | — |

## Ingrith (`ingrith`)

Ficha: Syndrael · postura `guard` · figura `characters/ingrith.glb` · revisión: cuerpo propio; la espada roza el escudo en el tajo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` compartido con Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Formación de guardia `guard_formation` | jugable | `point` compartido con Cerrar filas, Guía del umbral, Piel de escamas, Piel de tormenta, Vorágine de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Punto firme `firm_footing` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Escolta de acero `iron_escort` | jugable | `dash` compartido con Paso de acero, Intercepción, Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | shield | shield | ✓ | no probada | — |
| Muralla itinerante `walking_wall` | jugable | `brace` compartido con Último bastión, Postura protectora | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Cerrar filas `hold_the_line` | jugable | `point` compartido con Formación de guardia, Guía del umbral, Piel de escamas, Piel de tormenta, Vorágine de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |

## Jarek (`jarek`)

Ficha: Orkell · postura `guard` · figura `characters/jarek.glb` · revisión: apto; golpe sincronizado

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Corte de sable `saber_cut` | jugable | `slash` compartido con Tajo de espada, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Estocada corta `dirk_lunge` | jugable | `backslash` propio | impacto 0.387; estela 0.27–0.504 | estela | sword | ✓ | no probada | — |
| Paso de acero `steel_step` | jugable | `dash` compartido con Escolta de acero, Intercepción, Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | dust | step | ✓ | no probada | — |
| Ritmo de hierro `iron_rhythm` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Finta cenicienta `ashen_feint` | jugable | `slip` compartido con Desliz del velo, Retirada ágil, Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Danza de la brecha `breach_dance` | jugable | `flourish` propio de todas las posturas | impacto 0.64 | dust | sword | ✓ | no probada | — |

## Dorrin (`dorrin`)

Ficha: héroe original · postura `hammer` · figura `characters/dorrin.glb` · revisión: solo vista en reposo tras montarla

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Martillazo votivo `votive_smash` | jugable | `smash` compartido con Almádena de Cantera, Martillo de la Montaña Hueca, Rompesellos | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `invoke` compartido con Luz de refugio, Mano firme, Santuario móvil, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Escudo divino `divine_shield` | jugable | `invoke` compartido con Luz de refugio, Mano firme, Santuario móvil, Luz sanadora, Fuego sagrado, Segundo amanecer | impacto 0.55 | shield | shield | ✓ | no probada | — |
| Fuego sagrado `holy_fire` | jugable | `invoke` compartido con Luz de refugio, Mano firme, Santuario móvil, Luz sanadora, Escudo divino, Segundo amanecer | impacto 0.55 | holy | fire | ✓ | no probada | — |
| Segundo amanecer `second_dawn` | jugable | `invoke` compartido con Luz de refugio, Mano firme, Santuario móvil, Luz sanadora, Escudo divino, Fuego sagrado | impacto 0.55 | holy | heal | ✓ | no probada | — |
| Juicio `judgement` | jugable | `judge` compartido con Martillo del mártir | impacto 0.52, 0.819; estela 0.39–0.858 | estela | heavy | ✓ | no probada | — |
| Temple del horno `furnace_temper` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Martillo del mártir `martyr_hammer` | jugable | `judge` compartido con Juicio | impacto 0.52, 0.819; estela 0.39–0.858 | estela | heavy | ✓ | no probada | — |

## Silvia (`silvia`)

Ficha: héroe original · postura `staff` · figura `characters/silvia.glb` · revisión: solo vista en reposo tras montarla; no lleva arma

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Latigazo de marea `tide_lash` | jugable | `lash` compartido con Latigazo de tormenta | impacto 0.46; estela 0.34–0.56 | frost | frost | ✓ | no probada | faldón de Vesna muy abierto |
| Resaca `undertow` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Velo de restos, Agua viva | impacto 0.744 | frost | frost | ✓ | no probada | — |
| Rompiente `tide_break` | jugable | `nova` compartido con Cierre del umbral | impacto 0.552 | frost | frost | ✓ | no probada | — |
| Agua viva `living_water` | jugable | `conjure` compartido con Trazar el sello, Prisión glacial, Bastón de Cascabeles, Vara de Glaciar, Punto de anclaje, Servidor de hollín, Velo de restos, Resaca | impacto 0.744 | heal | heal | ✓ | no probada | — |
| Dragón desatado `dragon_unbound` | jugable | `cataclysm` compartido con Convergencia, Cataclismo arcano, Ventisca, Cámara imposible, Vorágine | impacto 1.122 | frost | frost | ✓ | no probada | — |
| Vorágine `maelstrom` | jugable | `cataclysm` compartido con Convergencia, Cataclismo arcano, Ventisca, Cámara imposible, Dragón desatado | impacto 1.122 | frost | frost | ✓ | no probada | — |
| Piel de tormenta `storm_skin` | jugable | `storm_eye` compartido con Ojo de la tormenta | impacto 0.77 | shield | shield | ✓ | no probada | — |
| Mordisco del leviatán `leviathan_bite` | jugable | `hurl` compartido con Bola de fuego, Infierno | impacto 0.696 | frost | frost | ✓ | no probada | — |
| Piel de escamas `scale_skin` | jugable | `point` compartido con Formación de guardia, Cerrar filas, Guía del umbral, Piel de tormenta, Vorágine de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Garras de tinta `ink_claws` | jugable | `flurry` compartido con Ráfaga de dagas, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Zarpazo de sal `salt_rend` | jugable | `shadow_stab` compartido con Golpe en la sombra | impacto 0.546; estela 0.441–0.588 | estela | sword | ✓ | no probada | — |
| Piel de tormenta `storm_skin` | jugable | `point` compartido con Formación de guardia, Cerrar filas, Guía del umbral, Piel de escamas, Vorágine de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Vorágine `maelstrom` | jugable | `point` compartido con Formación de guardia, Cerrar filas, Guía del umbral, Piel de escamas, Piel de tormenta de todas las posturas | impacto 0.42 | frost | frost | ✓ | no probada | — |
| Abrazo del dragón `dragon_coil` | jugable | `flurry` compartido con Ráfaga de dagas, Garras de tinta | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | frost | heavy | ✓ | no probada | — |

## Íñigo (`inigo`)

Ficha: héroe original · postura `axe` · figura `characters/inigo.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo brutal `brutal_cleave` | jugable | `cleave` compartido con Mandoble del Campanero, Mandoble de Resaca, Hacha Quijada de Brasa | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Hacha giratoria `whirling_axe` | jugable | `whirl` compartido con Inquebrantable, Fulgor del último aliento, Segadora de Carrizos, Guadaña de Luna Baja | impacto 0.54; estela 0.24–0.92 | hit | heavy | ✓ | no probada | — |
| Golpe desgarrador `rending_blow` | jugable | `hew` compartido con Golpe demoledor, Impacto de ruptura | impacto 0.46; estela 0.32–0.6 | estela | sword | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt_axe` compartido con Pulso salvaje | impacto 0.384, 0.564 | — | shield | ✓ | ✓ | — |
| Inquebrantable `unbreakable` | jugable | `whirl` compartido con Hacha giratoria, Fulgor del último aliento, Segadora de Carrizos, Guadaña de Luna Baja | impacto 0.54; estela 0.24–0.92 | shield | heavy | ✓ | no probada | — |
| Golpe del verdugo `headsman_stroke` | jugable | `execute` compartido con Un árbol más | impacto 0.81; estela 0.675–0.864 | estela | heavy | ✓ | no probada | el hacha se clava en el suelo |
| La última gavilla `last_sheaf` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Golpe demoledor `crushing_blow` | jugable | `hew` compartido con Golpe desgarrador, Impacto de ruptura | impacto 0.46; estela 0.32–0.6 | estela | heavy | ✓ | no probada | — |

## Manveth (`manveth`)

Ficha: héroe original · postura `dagger` · figura `characters/manveth.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Ráfaga de dagas `dagger_flurry` | jugable | `flurry` compartido con Garras de tinta, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Cuchillos arrojadizos `throwing_knives` | jugable | `throw` propio | impacto 0.383 | knife | sword | ✓ | no probada | las dagas siguen en las manos |
| Hoja envenenada `venom_blade` | jugable | `stab` compartido con Cuchillo de la Lonja, Estilete de Vidrio, Kris de Sombra | impacto 0.357; estela 0.255–0.425 | poison | sword | ✓ | no probada | — |
| Retirada ágil `disengage` | jugable | `slip` compartido con Finta cenicienta, Desliz del velo, Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Última ronda `last_round` | jugable | `cheer` propio de todas las posturas | impacto 0.612 | holy | heal | ✓ | no probada | — |
| Detectar trampas `detect_trap` | jugable | `listen` compartido con Puesto elevado, Dominio del terreno de todas las posturas | impacto 0.65 | magic | magic | ✓ | no probada | — |
| Invita la casa `house_round` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Golpe en la sombra `shadow_strike` | jugable | `shadow_stab` compartido con Zarpazo de sal | impacto 0.546; estela 0.441–0.588 | estela | sword | ✓ | no probada | — |

## Martiño (`martino`)

Ficha: héroe original · postura `guard` · figura `characters/martino.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` compartido con Corte de sable, Hoja de Zaguán, Espada de la Vela Larga, Sable de Plata de Tumba, Espada del Regente Mudo, Hoja de Vísperas | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Postura protectora `protective_stance` | jugable | `brace` compartido con Muralla itinerante, Último bastión | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt` propio | impacto 0.336, 0.552 | — | shield | ✓ | ✓ | — |
| Hasta el último `to_the_last` | jugable | `sweep` propio | impacto 0.462; estela 0.315–0.651 | hit | heavy | ✓ | no probada | — |
| Intercepción `interception` | jugable | `dash` compartido con Escolta de acero, Paso de acero, Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | — | shield | ✓ | no probada | — |
| Embestida `ram` | jugable | `ram` propio | impacto 0.437 | dust | heavy | ✓ | no probada | — |
| Pasar lista `roll_call` | pasiva | sin gesto | — | marca | — | ✓ | no probada | — |
| Último bastión `last_bastion` | jugable | `brace` compartido con Muralla itinerante, Postura protectora | impacto 0.45 | shield | shield | ✓ | no probada | — |
