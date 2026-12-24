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

`EnvironmentDef.look: 'vault'` es el de los archivos y el de cualquier mazmorra nueva: kit de cantería, pavimentos con relieve y luz de antorchas con sombra. Está descrito en [ARQUITECTURA.md](ARQUITECTURA.md).

## Los archivos: planta y reglas

La biblioteca está arriba, la sala de los copistas en medio, la armería sobre el estanque y el muelle abajo. Hay un pilar por zona. Se entra por el pie de la escalera o por la toma de agua.

- **Pilares.** El techo cede solo: un punto a un pilar al azar cada 5 turnos del Hueco desde la ronda 5, y cada 3 con el Registro fuera de su sitio (tres o cuatro héroes). Merick, malherido, los golpea. Un héroe puede apuntalarlos. Sin pilares, se pierde.
- Cada pilar que cae cierra un paso y abre otro. Siempre queda una salida (`encounter.spec.ts` prueba las 15 combinaciones).
- **Pruebas.** En el estanque hay cuatro bultos. Uno es el farol de los monjes; los otros piden una prueba de atributo y, si se falla, el agua arrastra al héroe o vuelve a esconderlo todo (`test`, `sweep`, `shuffle`). Los dados de la prueba ruedan en la mesa y el resultado queda en una tarjeta.
- **Refuerzos.** Desde la ronda 4 baja por la escalera un arquero trasgo: en cada turno del Hueco con cuatro héroes, cada 2 con tres y cada 3 con dos. Nunca pasan del tope de su grupo.
- **Merick vuelve siempre**, de una llama junto al pilar más débil y con el 30 % de su vida. Con cuatro héroes tarda 5 rondas y va a por los pilares; con dos o tres tarda 6 y va a por los héroes.
- **Salida.** Basta con que salga quien lleva el Registro, por la escalera o por la toma.

### Ganar y perder

| Final | Cuándo | Escena | Páginas del libro |
| --- | --- | --- | --- |
| El archivo, en pie | Sale el Registro con 3 o 4 pilares | El portador lo alza a la luz | `rellegar_whole` |
| Lo que cabía en los brazos | Sale con 1 o 2 | El techo cae detrás del grupo | `rellegar_ruined` |
| Bajo la piedra | No queda ningún pilar | Cae la sala y se apagan las luces | `rellegar_buried` |
| Cuatro líneas nuevas | Cae todo el grupo | Se apagan las luces sobre los caídos | `rellegar_written` |

Las recompensas solo se cobran al jugar el capítulo desde el libro, y el panel final las enseña solo entonces:

- 1 PE para cada héroe y para el Hueco, gane quien gane.
- Si ganan los héroes, 25 de oro por héroe. Si gana el Hueco, 1 PE más para él.
- El Farol de Rellegar es de los héroes si alguno lo lleva encima al terminar; si no, del Hueco. El Sello de los Farrow es siempre del Hueco.

Todo es dato y se edita en el creador: `outcomes` (título, texto y escena de cada final) y `prizes` (reliquias).

### Lo que se mueve

- Pilares y escombros caen piedra a piedra (`render/art/rubble.ts` separa la malla en sus sillares); las arcas abren la tapa y los bultos flotan y se hunden. Lo decide `KitSpec.motion` en `kit-props.ts`, así que sirve para cualquier mazmorra.
- Los que llegan lo hacen según `enter`: `grave` (se levantan del suelo), `flame` (salen de una llama) o `road` (bajan andando).
- Merick golpea el pilar antes de que se agriete, cambia de actitud a la vista y arde al caer. El Registro y el farol se alzan ante la cámara al cogerlos. Nada de esto está escrito para este mapa: sale de sus datos (ver ARQUITECTURA.md §4). La corriente hunde al héroe y lo escupe en la otra orilla.
- Con movimiento reducido no hay caídas ni planos: solo el estado final.

Partida automática, 40 semillas, victorias en los archivos sueltos con 2/3/4 héroes: 33/48/50 %. El vado no ha cambiado (25/15/50 % con 20 semillas). Son robots, no personas: sirven para comparar versiones, no para saber lo difícil que es. Un arquero por turno desde la ronda 3 y Merick de vuelta en 3 rondas, como en el juego de mesa, dejaba las victorias entre 0 y 3 de cada 10.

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
