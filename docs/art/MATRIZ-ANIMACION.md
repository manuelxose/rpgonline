# Matriz de cobertura de animación

Generada con `npx tsx tools/animation-matrix.ts` a partir del registro, las reglas y lo que el laboratorio ha jugado de verdad. No se edita a mano.

- **Clip:** «propio» si solo lo usa esa carta; «compartido» si otras cartas usan el mismo gesto. Un clip compartido no cuenta como animación única.
- Las cartas de mazo, que se compran con experiencia, y las de armas encontradas se jugaron con el arma de su clase en un héroe del arquetipo; cualquiera del mismo arquetipo puede usarlas.
- **Navegador:** la carta se jugó con el motor real en `/dev/animation-lab` y se vio sonar el clip esperado.
- **Multijugador:** la carta se jugó con dos navegadores en la misma sala. Las demás usan el mismo camino de código, pero no se han probado así.
- Fuente de todos los clips: `art/scripts/hero_clips.py` → `art/blender/heroes/hero_clips.blend` → `characters/hero-clips.glb`.

## Resumen

- Cartas jugadas: **126** entre 21 héroes; con fallo: **0**.
- Clips en la biblioteca: **207**. Gestos distintos usados por estas cartas: **56**, de los que 33 son propios de una sola carta.
- Cartas con entrada en el registro que el laboratorio no ha jugado: ninguna.

## Kael (`kael`)

Ficha: héroe original · postura `guard` · figura `characters/kael.glb` · revisión: con reservas: la espada roza el escudo en el tajo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` propio | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Postura protectora `protective_stance` | jugable | `brace` compartido con Último bastión | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Intercepción `interception` | jugable | `dash` compartido con Entre dos pasos, Correr con el río de todas las posturas | impacto 0.32 | — | shield | ✓ | no probada | — |
| Inquebrantable `unbreakable` | jugable | `last_stand` propio | impacto 0.98; estela 0.84–1.008 | shield | heavy | ✓ | no probada | — |
| Último bastión `last_bastion` | jugable | `brace` compartido con Postura protectora | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Hoja de retorno `returning_blade` | jugable | `throw_sword` propio | impacto 0.383 | blade | sword | ✓ | no probada | — |

## Sylra (`sylra`)

Ficha: héroe original · postura `bow` · figura `characters/sylra.glb` · revisión: con reservas: algo de capa abierta al disparar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Disparo preciso `precise_shot` | jugable | `shoot` compartido con Doble disparo, Flecha encantada | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Doble disparo `double_shot` | jugable | `shoot` compartido con Disparo preciso, Flecha encantada | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Retirada ágil `disengage` | jugable | `slip` compartido con Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Detectar trampas `detect_trap` | jugable | `listen` propio de todas las posturas | impacto 0.65 | magic | magic | ✓ | no probada | — |
| Lluvia de flechas `rain_of_arrows` | jugable | `shoot_sky` propio | impacto 0.93 | arrow | arrow | ✓ | no probada | — |
| Disparo perforante `piercing_shot` | jugable | `shoot_far` propio | impacto 0.952 | arrow | arrow | ✓ | no probada | — |
| Andanada `volley` | jugable | `shoot_twice` propio | impacto 0.63, 1.11 | arrow | arrow | ✓ | no probada | — |
| Flecha encantada `enchanted_shot` | jugable | `shoot` compartido con Disparo preciso, Doble disparo | impacto 0.69 | arrow | arrow | ✓ | no probada | — |

## Eldric (`eldric`)

Ficha: héroe original · postura `staff` · figura `characters/eldric.glb` · revisión: túnica cerrada al correr y manos limpias con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Proyectil arcano `arcane_bolt` | jugable | `bolt` compartido con Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Bola de fuego `fireball` | jugable | `hurl` compartido con Infierno, Mordisco del leviatán | impacto 0.696 | fire + fire | fire | ✓ | no probada | — |
| Nova de escarcha `frost_nova` | jugable | `nova` compartido con Rompiente | impacto 0.552 | frost | frost | ✓ | no probada | — |
| Teletransporte `teleport` | jugable | `blink` propio | impacto 0.28 | — | magic | ✓ | no probada | — |
| Cataclismo arcano `arcane_cataclysm` | jugable | `cataclysm` compartido con Ventisca, Dragón desatado, Vorágine | impacto 1.122 | magic | magic | ✓ | no probada | — |
| Infierno `inferno` | jugable | `hurl` compartido con Bola de fuego, Mordisco del leviatán | impacto 0.696 | fire + fire | fire | ✓ | no probada | — |
| Pira `pyre` | jugable | `conjure` compartido con Prisión glacial, Resaca, Agua viva | impacto 0.744 | fire | fire | ✓ | no probada | — |
| Ventisca `blizzard` | jugable | `cataclysm` compartido con Cataclismo arcano, Dragón desatado, Vorágine | impacto 1.122 | frost | frost | ✓ | no probada | — |

## Maelis (`maelis`)

Ficha: héroe original · postura `mace` · figura `characters/maelis.glb` · revisión: costados cerrados y sin restos de dedos

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Golpe sagrado `sacred_strike` | jugable | `mace` compartido con Mazazo | impacto 0.396; estela 0.27–0.486 | estela | sword | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `heal` propio | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Escudo divino `divine_shield` | jugable | `ward` compartido con Égida radiante | impacto 0.529 | shield | shield | ✓ | no probada | — |
| Purificación `purification` | jugable | `cleanse` propio | impacto 0.675 | holy | heal | ✓ | no probada | — |
| Segundo amanecer `second_dawn` | jugable | `dawn` propio | impacto 0.9 | holy | heal | ✓ | no probada | — |
| Égida radiante `radiant_ward` | jugable | `ward` compartido con Escudo divino | impacto 0.529 | shield | shield | ✓ | no probada | — |

## Orsen (`orsen`)

Ficha: Avric · postura `mace` · figura `characters/orsen.glb` · revisión: cuerpo propio; apto

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Mazazo `mace_blow` | jugable | `mace` compartido con Golpe sagrado | impacto 0.396; estela 0.27–0.486 | estela | sword | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `heal` propio | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Escudo divino `divine_shield` | jugable | `ward` compartido con Égida radiante | impacto 0.529 | shield | shield | ✓ | no probada | — |
| Bendición `blessing` | jugable | `bless` propio | impacto 0.52 | holy | heal | ✓ | ✓ | — |
| Campana de clemencia `bell_of_mercy` | jugable | `toll` propio | impacto 0.42, 0.78, 1.13 | heal | bell | ✓ | no probada | — |

## Ismere (`ismere`)

Ficha: Leoric · postura `staff` · figura `characters/ismere.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Proyectil arcano `arcane_bolt` | jugable | `bolt` compartido con Saeta de escarcha | impacto 0.47; estela 0.36–0.5 | bolt | magic | ✓ | no probada | — |
| Bola de fuego `fireball` | jugable | `hurl` compartido con Infierno, Mordisco del leviatán | impacto 0.696 | fire + fire | fire | ✓ | no probada | — |
| Esquirla de hielo `ice_shard` | jugable | `bolt_sweep` compartido con Prender | impacto 0.48; estela 0.34–0.56 | frost | frost | ✓ | no probada | — |
| Teletransporte `teleport` | jugable | `blink` propio | impacto 0.28 | — | magic | ✓ | no probada | — |
| La página abierta `open_page` | jugable | `read` propio | impacto 1.08 | magic | magic | ✓ | no probada | — |

## Nilo (`nilo`)

Ficha: Tumbo · postura `dagger` · figura `characters/nilo.glb` · revisión: cámara al reaparecer corregida; conserva las dos dagas al lanzar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Ráfaga de dagas `dagger_flurry` | jugable | `flurry` compartido con Garras de tinta, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Cuchillos arrojadizos `throwing_knives` | jugable | `throw` propio | impacto 0.383 | knife | sword | ✓ | no probada | las dagas siguen en las manos |
| Retirada ágil `disengage` | jugable | `slip` compartido con Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Detectar trampas `detect_trap` | jugable | `listen` propio de todas las posturas | impacto 0.65 | magic | magic | ✓ | no probada | — |
| Por la chimenea `vanish` | jugable | `smoke` propio de todas las posturas | impacto 0.45 | dust | step | ✓ | ✓ | — |
| Reaparecer `reappear` | jugable | `slip` compartido con Retirada ágil de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Golpe en la sombra `shadow_strike` | jugable | `shadow_stab` compartido con Zarpazo de sal | impacto 0.546; estela 0.441–0.588 | estela | sword | ✓ | no probada | — |

## Vesna (`vesna`)

Ficha: Ravaella · postura `staff` · figura `characters/vesna.glb` · revisión: apto; el faldón se abre mucho en el latigazo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Latigazo de tormenta `storm_lash` | jugable | `lash` compartido con Latigazo de marea | impacto 0.46; estela 0.34–0.56 | bolt | magic | ✓ | no probada | faldón de Vesna muy abierto |
| Prender `kindle` | jugable | `bolt_sweep` compartido con Esquirla de hielo | impacto 0.48; estela 0.34–0.56 | fire | fire | ✓ | no probada | — |
| Nova de escarcha `frost_nova` | jugable | `nova` compartido con Rompiente | impacto 0.552 | frost | frost | ✓ | no probada | — |
| Teletransporte `teleport` | jugable | `blink` propio | impacto 0.28 | — | magic | ✓ | no probada | — |
| Ojo de la tormenta `eye_of_storm` | jugable | `storm_eye` propio | impacto 0.77 | magic | magic | ✓ | ✓ | — |

## Torvald (`torvald`)

Ficha: Grisban · postura `axe` · figura `characters/torvald.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo brutal `brutal_cleave` | jugable | `cleave` propio | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Hacha giratoria `whirling_axe` | jugable | `whirl` compartido con Inquebrantable | impacto 0.54; estela 0.24–0.92 | hit | heavy | ✓ | no probada | — |
| Golpe desgarrador `rending_blow` | jugable | `hew` compartido con Golpe demoledor | impacto 0.46; estela 0.32–0.6 | estela | sword | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt_axe` propio | impacto 0.384, 0.564 | — | shield | ✓ | ✓ | — |
| Un árbol más `one_more_tree` | jugable | `execute` compartido con Golpe del verdugo | impacto 0.81; estela 0.675–0.864 | estela | heavy | ✓ | no probada | el hacha se clava en el suelo |
| Golpe del verdugo `headsman_stroke` | jugable | `execute` compartido con Un árbol más | impacto 0.81; estela 0.675–0.864 | estela | heavy | ✓ | no probada | el hacha se clava en el suelo |
| Golpe demoledor `crushing_blow` | jugable | `hew` compartido con Golpe desgarrador | impacto 0.46; estela 0.32–0.6 | estela | heavy | ✓ | no probada | — |

## Runa (`runa`)

Ficha: Ashrian · postura `crook` · figura `characters/runa.glb` · revisión: corregido (sin restos de peana)

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Golpe de cayado `crook_sweep` | jugable | `crook` propio | impacto 0.45; estela 0.3–0.58 | estela | sword | ✓ | no probada | — |
| Plegaria reparadora `mending_prayer` | jugable | `soothe` compartido con Purificación | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Purificación `purification` | jugable | `soothe` compartido con Plegaria reparadora | impacto 0.55 | holy | heal | ✓ | no probada | — |
| Bendición `blessing` | jugable | `whistle` compartido con Bandada | impacto 0.812 | holy | heal | ✓ | ✓ | — |
| Bandada `murder_of_crows` | jugable | `whistle` compartido con Bendición | impacto 0.812 | death | step | ✓ | no probada | — |

## Aldous (`aldous`)

Ficha: Rendiel · postura `hammer` · figura `characters/aldous.glb` · revisión: apto con la malla nueva

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Martillazo votivo `votive_smash` | jugable | `smash` propio | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `invoke` compartido con Purificación, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Purificación `purification` | jugable | `invoke` compartido con Luz sanadora, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | holy | heal | ✓ | no probada | — |
| Escudo divino `divine_shield` | jugable | `invoke` compartido con Luz sanadora, Purificación, Fuego sagrado, Segundo amanecer | impacto 0.55 | shield | shield | ✓ | no probada | — |
| La última puntada `last_stitch` | jugable | `mend` propio de todas las posturas | impacto 0.868 | heal | heal | ✓ | no probada | — |
| Juicio `judgement` | jugable | `judge` compartido con Martillo del mártir | impacto 0.52, 0.819; estela 0.39–0.858 | estela | heavy | ✓ | no probada | — |
| Martillo del mártir `martyr_hammer` | jugable | `judge` compartido con Juicio | impacto 0.52, 0.819; estela 0.39–0.858 | estela | heavy | ✓ | no probada | — |

## Liss (`liss`)

Ficha: Jain · postura `bow` · figura `characters/liss.glb` · revisión: cuerpo propio; apto

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Disparo preciso `precise_shot` | jugable | `shoot` compartido con Doble disparo, Flecha encantada | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Doble disparo `double_shot` | jugable | `shoot` compartido con Disparo preciso, Flecha encantada | impacto 0.69 | arrow | arrow | ✓ | no probada | — |
| Flecha clavadora `pinning_arrow` | jugable | `shoot_low` propio | impacto 0.744 | arrow | arrow | ✓ | no probada | — |
| Retirada ágil `disengage` | jugable | `slip` compartido con Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Correr con el río `river_run` | jugable | `dash` compartido con Intercepción, Entre dos pasos de todas las posturas | impacto 0.32 | dust | step | ✓ | no probada | — |

## Kerra (`kerra`)

Ficha: Tinashi · postura `hatchet` · figura `characters/kerra.glb` · revisión: apto; golpe sincronizado

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de hachuela `hatchet_chop` | jugable | `chop` propio | impacto 0.336; estela 0.224–0.416 | estela | sword | ✓ | no probada | — |
| Cuchillos arrojadizos `throwing_knives` | jugable | `throw_hatchet` propio | impacto 0.383 | knife | sword | ✓ | no probada | las dagas siguen en las manos |
| Hoja envenenada `venom_blade` | jugable | `hook_chop` propio | impacto 0.365; estela 0.255–0.476 | poison | sword | ✓ | no probada | — |
| Retirada ágil `disengage` | jugable | `slip` compartido con Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Entre dos pasos `between_steps` | jugable | `dash` compartido con Intercepción, Correr con el río de todas las posturas | impacto 0.32 | dust | magic | ✓ | no probada | — |

## Sabeth (`sabeth`)

Ficha: Viuda Tarha · postura `staff` · figura `characters/sabeth.glb` · revisión: los dos disparos de su maleficio apuntan al frente

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Saeta de escarcha `frost_bolt` | jugable | `bolt` compartido con Proyectil arcano | impacto 0.47; estela 0.36–0.5 | frost | frost | ✓ | no probada | — |
| Esquirla de hielo `ice_shard` | jugable | `bolt_sweep` compartido con Prender | impacto 0.48; estela 0.34–0.56 | frost | frost | ✓ | no probada | — |
| Nova de escarcha `frost_nova` | jugable | `nova` compartido con Rompiente | impacto 0.552 | frost | frost | ✓ | no probada | — |
| Prisión glacial `glacial_prison` | jugable | `conjure` compartido con Pira, Resaca, Agua viva | impacto 0.744 | frost | frost | ✓ | no probada | — |
| Dos nombres `two_names` | jugable | `twin_hex` propio | impacto 0.54, 0.891; estela 0.378–0.567 | frost | frost | ✓ | no probada | — |

## Ingrith (`ingrith`)

Ficha: Syndrael · postura `guard` · figura `characters/ingrith.glb` · revisión: cuerpo propio; la espada roza el escudo en el tajo

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` propio | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Postura protectora `protective_stance` | jugable | `brace` compartido con Último bastión | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt` propio | impacto 0.336, 0.552 | — | shield | ✓ | ✓ | — |
| Cerrar filas `hold_the_line` | jugable | `point` compartido con Piel de escamas, Piel de tormenta de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |

## Jarek (`jarek`)

Ficha: Orkell · postura `axe` · figura `characters/jarek.glb` · revisión: apto; golpe sincronizado

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo brutal `brutal_cleave` | jugable | `cleave` propio | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Hacha giratoria `whirling_axe` | jugable | `whirl` compartido con Inquebrantable | impacto 0.54; estela 0.24–0.92 | hit | heavy | ✓ | no probada | — |
| Embestida `ram` | jugable | `ram_axe` propio | impacto 0.437 | dust | heavy | ✓ | no probada | — |
| Golpe desgarrador `rending_blow` | jugable | `hew` compartido con Golpe demoledor | impacto 0.46; estela 0.32–0.6 | estela | sword | ✓ | no probada | — |

## Dorrin (`dorrin`)

Ficha: héroe original · postura `hammer` · figura `characters/dorrin.glb` · revisión: solo vista en reposo tras montarla

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Martillazo votivo `votive_smash` | jugable | `smash` propio | impacto 0.525; estela 0.357–0.588 | estela | heavy | ✓ | no probada | — |
| Luz sanadora `healing_light` | jugable | `invoke` compartido con Purificación, Escudo divino, Fuego sagrado, Segundo amanecer | impacto 0.55 | heal | heal | ✓ | no probada | — |
| Escudo divino `divine_shield` | jugable | `invoke` compartido con Luz sanadora, Purificación, Fuego sagrado, Segundo amanecer | impacto 0.55 | shield | shield | ✓ | no probada | — |
| Fuego sagrado `holy_fire` | jugable | `invoke` compartido con Luz sanadora, Purificación, Escudo divino, Segundo amanecer | impacto 0.55 | holy | fire | ✓ | no probada | — |
| Segundo amanecer `second_dawn` | jugable | `invoke` compartido con Luz sanadora, Purificación, Escudo divino, Fuego sagrado | impacto 0.55 | holy | heal | ✓ | no probada | — |

## Silvia (`silvia`)

Ficha: héroe original · postura `staff` · figura `characters/silvia.glb` · revisión: solo vista en reposo tras montarla; no lleva arma

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Latigazo de marea `tide_lash` | jugable | `lash` compartido con Latigazo de tormenta | impacto 0.46; estela 0.34–0.56 | frost | frost | ✓ | no probada | faldón de Vesna muy abierto |
| Resaca `undertow` | jugable | `conjure` compartido con Pira, Prisión glacial, Agua viva | impacto 0.744 | frost | frost | ✓ | no probada | — |
| Rompiente `tide_break` | jugable | `nova` compartido con Nova de escarcha | impacto 0.552 | frost | frost | ✓ | no probada | — |
| Agua viva `living_water` | jugable | `conjure` compartido con Pira, Prisión glacial, Resaca | impacto 0.744 | heal | heal | ✓ | no probada | — |
| Dragón desatado `dragon_unbound` | jugable | `cataclysm` compartido con Cataclismo arcano, Ventisca, Vorágine | impacto 1.122 | frost | frost | ✓ | no probada | — |
| Vorágine `maelstrom` | jugable | `cataclysm` compartido con Cataclismo arcano, Ventisca, Dragón desatado | impacto 1.122 | frost | frost | ✓ | no probada | — |
| Mordisco del leviatán `leviathan_bite` | jugable | `hurl` compartido con Bola de fuego, Infierno | impacto 0.696 | frost | frost | ✓ | no probada | — |
| Piel de escamas `scale_skin` | jugable | `point` compartido con Cerrar filas, Piel de tormenta de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Garras de tinta `ink_claws` | jugable | `flurry` compartido con Ráfaga de dagas, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Zarpazo de sal `salt_rend` | jugable | `shadow_stab` compartido con Golpe en la sombra | impacto 0.546; estela 0.441–0.588 | estela | sword | ✓ | no probada | — |
| Piel de tormenta `storm_skin` | jugable | `point` compartido con Cerrar filas, Piel de escamas de todas las posturas | impacto 0.42 | shield | shield | ✓ | no probada | — |
| Abrazo del dragón `dragon_coil` | jugable | `flurry` compartido con Ráfaga de dagas, Garras de tinta | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | frost | heavy | ✓ | no probada | — |

## Íñigo (`inigo`)

Ficha: héroe original · postura `axe` · figura `characters/inigo.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo brutal `brutal_cleave` | jugable | `cleave` propio | impacto 0.504; estela 0.336–0.588 | estela | heavy | ✓ | no probada | el hacha toca el suelo |
| Hacha giratoria `whirling_axe` | jugable | `whirl` compartido con Inquebrantable | impacto 0.54; estela 0.24–0.92 | hit | heavy | ✓ | no probada | — |
| Golpe desgarrador `rending_blow` | jugable | `hew` compartido con Golpe demoledor | impacto 0.46; estela 0.32–0.6 | estela | sword | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt_axe` propio | impacto 0.384, 0.564 | — | shield | ✓ | ✓ | — |
| Inquebrantable `unbreakable` | jugable | `whirl` compartido con Hacha giratoria | impacto 0.54; estela 0.24–0.92 | shield | heavy | ✓ | no probada | — |

## Manveth (`manveth`)

Ficha: héroe original · postura `dagger` · figura `characters/manveth.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Ráfaga de dagas `dagger_flurry` | jugable | `flurry` compartido con Garras de tinta, Abrazo del dragón | impacto 0.24, 0.38, 0.6; estela 0.16–0.64 | estela | sword | ✓ | no probada | — |
| Cuchillos arrojadizos `throwing_knives` | jugable | `throw` propio | impacto 0.383 | knife | sword | ✓ | no probada | las dagas siguen en las manos |
| Hoja envenenada `venom_blade` | jugable | `stab` propio | impacto 0.357; estela 0.255–0.425 | poison | sword | ✓ | no probada | — |
| Retirada ágil `disengage` | jugable | `slip` compartido con Reaparecer de todas las posturas | impacto 0.21 | dust | step | ✓ | no probada | — |
| Última ronda `last_round` | jugable | `cheer` propio de todas las posturas | impacto 0.612 | holy | heal | ✓ | no probada | — |

## Martiño (`martino`)

Ficha: héroe original · postura `guard` · figura `characters/martino.glb` · revisión: sin revisar

| Carta | Reglas | Clip | Eventos (s) | Efecto | Sonido | Navegador | Multijugador | Defectos |
|---|---|---|---|---|---|---|---|---|
| Tajo de espada `sword_strike` | jugable | `slash` propio | impacto 0.387; estela 0.252–0.504 | estela | sword | ✓ | no probada | la espada puede atravesar el escudo un instante |
| Golpe de escudo `shield_bash` | jugable | `bash` propio | impacto 0.336 | — | heavy | ✓ | no probada | — |
| Postura protectora `protective_stance` | jugable | `brace` compartido con Último bastión | impacto 0.45 | shield | shield | ✓ | no probada | — |
| Desafío `challenge` | jugable | `taunt` propio | impacto 0.336, 0.552 | — | shield | ✓ | ✓ | — |
| Hasta el último `to_the_last` | jugable | `sweep` propio | impacto 0.462; estela 0.315–0.651 | hit | heavy | ✓ | no probada | — |
