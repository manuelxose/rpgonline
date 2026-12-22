# El reposo de Rellegar: dos encuentros enlazados

- **El vado de las ruinas** (`rellegar_ford`, nivel 0) y **Los archivos bajo las ruinas** (`rellegar_archives`, nivel −1). Cada uno es un tablero propio. Se baja por la escalera hundida del pórtico o por la toma de agua del canal, y el modo de entrar decide el comienzo de los archivos.
- Todo lo que ocurre es dato: `packages/game-core/src/content/rellegar-ruins.ts`, con el esquema de `encounter.ts` (objetos, contenidos sorteados, soportes, refuerzos, desencadenantes y textos ES/EN). El servidor lo resuelve y no revela qué guarda cada fardo.
- En el capítulo del libro (`blood-books.ts`), cada desenlace lleva a sus propias páginas y deja huella en el mundo. Perder no corta la campaña.

## Estilo «valle encantado»

`EnvironmentDef.look: 'twilight'` activa el aspecto de la referencia: crepúsculo azul verdoso fuera, luz cálida y agua turquesa dentro. Sin ese campo, un mapa se dibuja como siempre. En el creador de mundos está en Ambiente → Estilo, y el preajuste «Valle encantado, crepúsculo» trae además la luz.

| Qué cambia | Dónde |
| --- | --- |
| Suelo pintado propio (hierba, sendero, losas irregulares) y acantilados con musgo | `terrain.ts`, `TWILIGHT_FILES`, `twilightWall` |
| Las casillas de tierra (`d`) se unen por sus centros, también en diagonal: una fila de una casilla es un sendero que serpentea | `terrain.ts`, `trailField` |
| Bosque de frondosas, sotobosque que no estorba a las figuras, lianas y rocas en los cortes del terreno | `terrain.ts`, `vegetation`; `art/scripts/twilight_forest.py` |
| Agua con luz propia y espuma en la orilla; dentro ilumina la sala | `terrain.ts`, `twilightWater`; `cave.ts` |
| Al mirar un nivel inferior, la superficie se hunde en niebla azulada. Nunca hay vacío negro alrededor de una sala | `height-fog.ts` |

Las pinturas se generan con `art/rellegar/prompts.json`:

```powershell
$env:ART_SET = 'rellegar'; node art/scripts/campaign-art.mjs
python art/scripts/twilight_textures.py
pnpm blender art/scripts/twilight_forest.py
pnpm blender art/scripts/rellegar_kit.py
```

Los originales de `art/rellegar/source/` no están en git. Las texturas web y los GLB, sí.

## Estilo «bóveda abierta»

`EnvironmentDef.look: 'vault'` es el de los archivos: salas a cinco alturas, sin techo, rodeadas de niebla turquesa. En el creador está en Ambiente → Estilo. Todo sale de la planta y las cotas del mapa; no hay geometría puesta a mano.

| Qué hace | Dónde |
| --- | --- |
| Muros gruesos con sillares en relieve que se pliegan cuando taparían una sala a la cámara | `vault.ts`, `hidesRoom` |
| Balaustrada en cada borde de terraza que no se puede bajar; peldaños, pretiles, velas y aguja en las escaleras; bordillo en el agua | `vault.ts`, `vaultPlaces` |
| Luz dorada sobre la rosa de los vientos (`rosette`), reflejo del agua y velas | `vault.ts`, `lamp` |
| Losas rectangulares, muro y coronación de sillares | `terrain.ts`, `VAULT_FILES`; pinturas `vault_*` |
| Niebla alrededor y por debajo de las salas, nunca vacío | `vault.ts`, `vaultMist`; `height-fog.ts` |

Las 22 piezas salen de `pnpm blender art/scripts/vault_kit.py`. `vault_window` y `vault_niche` sustituyen el muro que tienen detrás. `water_lantern` y `water_plinth` van sobre agua honda (`w`).

## Los archivos: planta y reglas

La biblioteca está arriba, la sala de los copistas en medio, la armería sobre el estanque y el muelle abajo. Hay un pilar por zona. Se entra por el pie de la escalera o por la toma de agua.

- El techo cede solo cada pocos turnos del Hueco, y más deprisa cuando alguien coge el Registro. Merick, malherido, golpea los pilares. Un héroe puede apuntalarlos. Sin pilares, se pierde.
- Cada pilar que cae cierra un paso y abre otro. Siempre queda una salida (`encounter.spec.ts` prueba las 15 combinaciones).
- En el estanque hay cuatro bultos. Uno es el farol de los monjes; los otros piden una prueba y, si se falla, el agua arrastra al héroe o vuelve a esconderlo todo (`test`, `sweep`, `shuffle`).
- Merick vuelve una vez de una llama, cinco rondas después de caer.
- Partida automática, 20 semillas, victorias con 2/3/4 héroes: archivos sueltos 40/40/75 %; los dos encuentros seguidos 15/25/65 %.

## Piezas del kit

`art/scripts/rellegar_kit.py` construye la sillería de las salas techadas (`roofKit: 'masonry'`), sus pilares en tres estados y el mobiliario. Para añadir una pieza de decorado al juego y a la paleta del creador basta una línea en `DECOR` (`kit-props.ts`) y su nombre en `DECOR_LABEL` (`editor.ts`).

- `rune_circle` ocupa 3 × 3 casillas y es plano: se puede pisar.
- `standing_stone` y `lamp` necesitan una casilla que bloquee: letra `b` con el decorado encima.
- `rib_arch` se coloca en la casilla de su pie izquierdo; el otro pie cae tres casillas a la derecha.
- `hearth` y `window` se apoyan en la pared que tienen detrás. La chimenea bloquea; la ventana, no.

## Personajes

Splig es el que ya existía. Lord Merick Farrow (`merick`) es nuevo: `art/scripts/merick.py` lo construye desde `art/blender/merick/views.png` sobre el esqueleto de Eldric. Se retira al caer; no muere, porque el resto del acto lo necesita.

## Capturas

```powershell
$env:ASHES_PORT = 4300; $env:LEVEL_NO_OVERLAY = 1; node art/scripts/level-capture.mjs rellegar_archives sala "14,12,32,0,1.0"
```
