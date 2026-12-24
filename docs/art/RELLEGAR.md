# El reposo de Rellegar: dos encuentros enlazados

- **El vado de las ruinas** (`rellegar_ford`, nivel 0) y **Los archivos bajo las ruinas** (`rellegar_archives`, nivel −1). Cada uno es un tablero propio. Se baja por la escalera hundida del pórtico o por la toma de agua del canal, y el modo de entrar decide el comienzo de los archivos.
- Todo lo que ocurre es dato: `packages/game-core/src/content/rellegar-ruins.ts`, con el esquema de `encounter.ts` (objetos, contenidos sorteados, soportes, refuerzos, desencadenantes y textos ES/EN). El servidor lo resuelve y no revela qué guarda cada fardo.
- En el capítulo del libro (`blood-books.ts`), cada desenlace lleva a sus propias páginas y deja huella en el mundo. Perder no corta la campaña.

## Estilo «valle encantado»

`EnvironmentDef.look: 'twilight'` activa el aspecto de la referencia: crepúsculo azul verdoso fuera, luz cálida y agua turquesa dentro. Sin ese campo, un mapa se dibuja como siempre. En el creador de mundos está en Ambiente → Estilo, y el preajuste «Valle encantado, crepúsculo» trae además la luz.

| Qué cambia | Dónde |
| --- | --- |
| Seis suelos con color, relieve y brillo propios (prado, sendero, barro, sotobosque, lecho y pedregal), que se mezclan por altura, y acantilados con musgo | `art/scripts/valley_ground.py`; `terrain.ts`, `valleyGround`, `twilightWall` |
| La abadía en ruinas usa la cantería de los archivos al aire libre: pavimento con relieve, muros rotos, arco de entrada y braseros que alumbran la piedra | `vault.ts`, `buildVault(map, shape, true)`; `board.ts`, `ruins` |
| Las casillas de tierra (`d`) se unen por sus centros, también en diagonal: una fila de una casilla es un sendero que serpentea | `terrain.ts`, `trailField` |
| Bosque de frondosas, sotobosque que no estorba a las figuras, lianas y rocas en los cortes del terreno | `terrain.ts`, `vegetation`; `art/scripts/twilight_forest.py` |
| Agua que oscurece según el fondo que tiene debajo, con orilla irregular y espuma; dentro ilumina la sala | `terrain.ts`, `twilightWater`; `water-dressing.ts`, `riverTint`; `cave.ts` |
| Al mirar un nivel inferior, la superficie se hunde en niebla azulada. Nunca hay vacío negro alrededor de una sala | `height-fog.ts` |

Las pinturas se generan con `art/rellegar/prompts.json`:

```powershell
$env:ART_SET = 'rellegar'; node art/scripts/campaign-art.mjs
python art/scripts/twilight_textures.py          # acantilado, sillar y losa
python art/scripts/valley_ground.py              # los seis suelos del valle
pnpm blender art/scripts/twilight_forest.py
pnpm blender art/scripts/rellegar_kit.py
```

Los originales de `art/rellegar/source/` no están en git. Las texturas web y los GLB, sí.

## Estilo «bóveda abierta»

`EnvironmentDef.look: 'vault'` es el de los archivos y el de cualquier mazmorra nueva: kit de cantería, pavimentos con relieve y luz de antorchas con sombra. Está descrito en [ARQUITECTURA.md](ARQUITECTURA.md).

## El vado: reglas

Sigue la página del primer encuentro del juego de mesa, con textos propios. **Lo que importa es la llave: cinco fardos en el río, uno la lleva y la corriente se los lleva de uno en uno.**

| En la página | En el juego |
| --- | --- |
| Cinco fichas boca abajo en el agua, una es la llave | Cinco fardos; el servidor no dice qué guarda cada uno |
| En cada turno del Señor Supremo los héroes eligen una ficha y acaba en el Estanque, boca arriba | Panel **La corriente**: el grupo marca un fardo (orden `mark`) y en el turno del Hueco el río lo lleva al estanque y se ve qué era. Si no marcan ninguno, lo elige el agua (`drift`) |
| Una acción al lado descubre la ficha; quien ve la llave la lleva | Igual. El héroe la alza ante la cámara |
| Un arquero trasgo por turno en la Entrada | Igual, por el camino del sur y sin pasar del tope de su grupo |
| Gana quien entra en la Salida con la llave | Igual: basta con el portador. La puerta se abre al llegar él, no antes |
| El Señor Supremo gana con 6 de fatiga | Igual: el reloj del Hueco llega a 6 y vuelan la puerta. Avisa dos turnos antes |
| Splig, vencido, empuja a un trasgo y huye | Igual (`flees`). Además suelta el pasador de la puerta |

Dos salidas más, que piden **bajar todos juntos**: vencer a Splig o levantar la reja de la toma de agua con el torno. La batidora, las cuentas del campamento y las huellas descartan fardos.

| Final | Cuándo | Escena |
| --- | --- | --- |
| La llave del abad | El portador llega a la escalera | Alza la llave, la puerta se abre y el grupo baja a oscuras |
| El peaje de Splig | Splig ha huido y bajan todos | La puerta cae y el grupo baja |
| Por debajo del agua | El torno ha subido la reja y bajan todos | El grupo se mete en el canal |
| La puerta volada | Se llena el reloj | Barriles, mecha y explosión en el pórtico |
| El vado se cierra | Cae todo el grupo | Se apagan las luces |

Entre los dos encuentros sale un cartel con el resultado y los objetivos secundarios, y se sigue al aceptarlo.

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

Partida automática, 40 semillas, victorias en los archivos sueltos con 2/3/4 héroes: 33/48/50 %. El vado, con las reglas nuevas y 20 semillas: 45/40/35 % (antes 25/15/50 %). Son robots, no personas: sirven para comparar versiones, no para saber lo difícil que es. Un arquero por turno desde la ronda 3 y Merick de vuelta en 3 rondas, como en el juego de mesa, dejaba las victorias entre 0 y 3 de cada 10.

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
