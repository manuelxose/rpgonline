# El cruce de Caladen · Plan (fase 0)

26-12-2026, sobre `main` en `89d02ea`. Responde a [PROMPT-MAESTRO.md](PROMPT-MAESTRO.md). `version-tablero/` es la versión anterior, de unas 150 casillas por mapa: solo se consulta para aclarar reglas.

## 1. Lo comprobado

| Afirmación del encargo | Resultado |
| --- | --- |
| `validateMapDef` devuelve `[]` en los dos | Sí |
| 769 y 674 casillas, contactos exactos, sin escalones imposibles ni casillas aisladas | Sí, con `plano.py` |
| Recorridos: agua 11, Cabaña 18, Casa 39, Campamento → rojas 25, Sendero → Salida 39, salto → Salida 14 | Sí |
| «Los recorridos se duplican» | **No todos.** Ver 2.1 |
| Nadie sale despedido del Puente | **Hoy sí sale.** Ver 2.2 |

`plano.py` repartía las áreas de otra manera en cada ejecución, porque los empates de tamaño salían en orden aleatorio. Corregido en esta rama (una línea). Casillas, alturas y suelos no cambian; el orden y el reparto de `areas`, sí.

## 2. Lo que choca

### 2.1 La Casa queda demasiado lejos para su fuego

| Recorrido | Tablero | Aquí | Veces |
| --- | ---: | ---: | ---: |
| Entrada → agua | 5 | 11 | 2,2 |
| Entrada → Cabaña | 9 | 18 | 2 |
| **Entrada → Casa** | 13 | 39 | **3** |
| **Entrada → rojas** | 9 | 28 | **3,1** |
| **Campamento → rojas** | 9 | 25 | **2,8** |
| Umbral de ruina | 4 | 7 | 1,75 |

Los 13 puntos de «agua → cualquiera de las casas» son desde la orilla más cercana a cada una. Con el cubo cogido por el camino más corto, la Cabaña está a 24 de la Entrada y la Casa a 40.

Cuenta a mano, sin combates ni refuerzos y con el Hueco volcado en la Casa (arqueros dentro desde la ronda 2 y en las rojas desde la 3): la Casa pierde un indicador en la ronda 4 y el otro en la 7. Un héroe de movimiento 4 llega con el cubo y puede apagar en la ronda 5 gastando fatiga, o en la 6 sin ella; Sylra, en la 5. En ese caso la Casa da como mucho un aldeano.

**Propuesta:** no tocar nada todavía. El umbral será un dato por edificio y lo decide la simulación. Si hace falta, primero el umbral de la Casa; después, acortar su camino en `plano.py`.

### 2.2 El pretil no para los empujones

Con `falls: true`, un empujón desde el Puente tira al vacío por el norte y por el sur: 12 o 13 niveles y de 2 a 4 de daño (`pushPreview` sobre `cruce-2.json`). Falta un dato que diga qué bordes tienen pretil. Contra él se choca, como contra un muro. También vale para el tramo roto: por ahí solo se salta.

### 2.3 La rama de Urthko

Choca con `main` en 12 archivos, entre ellos `encounter.ts`, `map.ts`, `units.ts` y `bot.ts`, y sus dos mapas rehechos esperan veredicto. De ella solo hace falta **Tyrus**, que aquí es decorado fuera de las casillas: su guion, `art/scripts/bestiary/tyrus.py`. De él sale Sir Osric (`osric.py`): misma cara, vestido de caballero. El `tyrus.glb` del carcelero se queda en la rama de Urthko.

**Propuesta:** traer solo esos archivos. Cuando Urthko se fusione, serán idénticos y no chocarán.

## 3. Reglas: qué hay y qué falta

Todo entra como dato de `EncounterDef`, `MissionDef` o `MapDef`, con validador y edición en el creador de mundos.

| Regla | Ya existe | Falta |
| --- | --- | --- |
| Edificios que arden | `gauges` (sube, avisa, umbral), `burn`, `trails` | Áreas, indicadores avivados o sofocados, umbral por edificio, quién atiza y desde dónde |
| Cubos | `Unit.carries` y `cargo` | Coger sin gastar acción al pisar un terreno; prueba al sufrir daño. Hoy coger una carga cuesta una acción |
| Apagar y pedir ayuda | Acciones de objeto (`props`) | Las dos acciones; la ayuda, una vez por partida |
| Emboscada al entrar | `enters` + `spawn` | Que las figuras hagan una acción al aparecer (`runEnemyTurn` ya admite una sola) |
| Aldeanos → guardias | `mission.next`, `outcomes`; `Unit.march`, con la que un héroe ya mueve a otra figura | Pasar una **cantidad**; aliados que mueven **y atacan** a las órdenes de un jugador |
| Barbacana | `gate`; `support` (vida) y el papel `wrecker`, que ya la busca | Defensa fija de 3 ▲ y paso, visión y conteo para un solo bando |
| Salto | `links` de clase `jump`, con una prueba | Dos pruebas, daño por cada fallo, caer «junto a» |
| Tiro desde la laja | — | Origen de tiro prestado |
| Reloj | `clock` + `survive` | Nada |
| Refuerzos y lugarteniente | `spawners.atClock`, `leaders` | Que el Hueco elija grupo, punto y lugarteniente, una sola vez |
| Dos salidas | `siege.breach` | Un efecto por salida: victoria o 3 ♥ a la puerta |
| Pretil | — | Ver 2.2 |
| `vano` | — | Campo de dibujo; el motor lo ignora |

Lo más caro son los guardias: tocan reglas, permisos del servidor, interfaz, bot y reconexión.

## 4. Arte

- **Base:** exterior con bosque (`render/art/woodland`), `forest/`, `caravan/camp_kit`, `siege_kit` y las figuras `goblin_archer`, `splig`, `belthir` e `ilvar`.
- **D-12, propuesta:** Cabaña, Casa, peña, puente, barbacana y barranco se modelan enteros a partir del plano, como el castillo (D-11) y como Arrizon (`sculpted.ts`). Si alguien cambia el plano en el creador, ese mapa vuelve al kit.
- **Lo que las imágenes aún tienen de maqueta y no se copia:** dovelas sueltas y escalonadas en el arco, torreones como cajas, paja en tablones, copas de árbol facetadas y barro en damero junto a la puerta.
- **Figura nueva:** el guardia, humano realista, por las puertas de la skill de personajes. Sin servicios de pago.

## 5. Decisiones por defecto

| Duda | Valor |
| --- | --- |
| El cubo se gasta al apagar | Sí, vuelve al río |
| Segundo atributo de la prueba del cubo | Voluntad |
| Defensa del guardia | *Acero* |
| Sitio en la campaña | *Herederos de Sangre*, tras la Liturgia y **antes** de Urthko: aquí el caballero está libre y allí, preso. Desde el 28-12-2026 aquí se llama Sir Osric; la rama de Urthko aún lo llama Tyrus |
| «El lugarteniente no vuelve» | Se guarda como marca del libro. En este libro hoy no cambia nada: Splig sale antes y Belthir, en otro libro |

## 6. Riesgos

1. **Que el plano no guste cuando ya esté hecho.** Pasó en Arrizon y en Urthko. Por eso se enseña al acabar la fase 1, con luz básica y antes de programar las reglas, además de en la puerta de la fase 3.
2. **Ritmo del encuentro 1** (2.1). Se mide con el bot en la fase 2, sin esperar a la 6.
3. **Rendimiento.** Urthko mide de 3,8 a 4,9 M de triángulos con mapas de este tamaño y aquí el techo es 4,5 M, con bosque alrededor. Se mide desde el bloque gris.
4. **Fuego y humo.** Son dos edificios ardiendo a la vez. Deben usar la reserva fija de luces: añadir luces recompila los materiales.
5. **Choques con otras ramas** en `encounter.ts` y `map.ts`. Las piezas nuevas van en archivos propios.

## 7. Orden

1. **Mapas:** registro, textos en los dos idiomas, nota en `REGLAMENTO.md` §0. Recorrido completo y **capturas del juego para el autor**.
2. **Reglas**, sobre volúmenes grises: encuentro 1 y después encuentro 2.
3. **Bloque gris con luz**, con los encuadres de las imágenes. Espera el visto bueno.
4. Piezas, 5. vida, 6. equilibrio y 7. cierre, como en el encargo.

## 8. Fase 1, hecha (26-12-2026)

Los mapas son `cruce_1` y `cruce_2`, en `packages/game-core/src/content/caladen.ts`. `plano.py` escribe también el trazado que lee el juego (`content/caladen-1.json` y `caladen-2.json`).

| Puerta | Resultado |
| --- | --- |
| Validador limpio | PASS |
| Recorrido completo: 769 y 674 casillas, con las distancias del encargo medidas por el motor | PASS (`caladen.spec.ts`) |
| Textos en español e inglés; excepción de nombres en `REGLAMENTO.md` §0 | PASS |
| El bot juega una partida entera por los dos mapas, con 2 y con 4 héroes | PASS |
| Capturas junto a su imagen | [Encuentro 1](capturas/fase-1-cruce-1.jpg) · [Encuentro 2](capturas/fase-1-cruce-2.jpg) |

**Provisional hasta la fase 2:** el encuentro 1 se gana matando a los arqueros o se cierra a las 16 rondas, y la puerta de la barbacana está abierta para poder andar todo el mapa. **Hasta las fases 3 y 4:** terreno, casas, puente, agua y luz son piezas genéricas; el lago enseña una costura en el borde y el suelo sale escalonado. Falta también su sitio en la campaña: por ahora los mapas salen sueltos en el menú.

## 9. Aspecto de la aldea (28-12-2026)

El autor rechazó las capturas de la fase 1: «el mapa no tiene el nivel gráfico ni cerca de lo esperado». Desde entonces el orden es **primero el aspecto real de cada mapa dentro del juego, después las reglas**. El 28-12-2026 rechazó también la segunda versión: «La aldea es pobre, tiene que ser más aldea». Eran dos casas sueltas y tres chozas en un claro de bosque. **La tercera, esta, la dio por buena el 28-12-2026.**

El trazado, las alturas y las casillas no han cambiado: lo nuevo está en los huecos que no se pisan y en los márgenes, que ahora son aldea y no bosque. [Plano rotulado](capturas/1-plano.jpg).

- **22 edificios donde había 5:** la Casa y la Cabaña de siempre, iglesia con la torre ardiendo y su camposanto, posada de dos plantas, herrería, dos graneros, siete casas, tres casitas, tres casas en llamas y dos ruinas.
- **Una calle y una plaza:** la calle entra por el suroeste, pasa junto a la posada y sube hasta la Cabaña. La plaza, enlosada, va del pozo a la cruz y tiene dos puestos de mercado.
- **Vida:** huertos de coles y puerros, cercas de mimbre y de piedra, colmenas, gallineros, almiares, ropa tendida, bancos, y un embarcadero con tres barcas.
- **Contraste:** unas casas arden y otras siguen enteras, con luz en las ventanas.
- Tierra parda en lugar de rojiza, y llamas de tamaños distintos.

| Qué | Dónde |
| --- | --- |
| Edificios y enseres que se repiten, con su sitio y su giro | `art/scripts/cruce/hamlet.py` (`MOULDS`, `SET`, `LOTS`) → un `.glb` por pieza |
| Casa, Cabaña, escalones, peña, campamento y puertas | `art/scripts/cruce/homes.py` |
| Levantar cada pieza y hornear la luz, igual para los dos mapas | `art/scripts/cruce/forge.py` y `bake.py` → `woodland/caladen-1.json`, `village-light.webp` |
| Repetir y girar las piezas, fuego, humo, chispas y materiales | `woodland/works.ts` |
| Terreno continuo, solares allanados, lago y orilla | `woodland/land.ts`, `ground.ts`, `living.ts` |
| Caminos, árboles, tiendas y objetos sueltos | `woodland/dress.ts` (`cruce_1`) |

`python art/scripts/cruce/homes.py [pieza …]` lo rehace todo en minuto y medio. Para mover o añadir una casa basta con cambiar `SET`. Si alguien cambia el plano, las casas dejan de coincidir y el mapa vuelve solo al kit; una prueba avisa.

| Comprobación | Resultado |
| --- | --- |
| Junto a su imagen | [General](capturas/1-general-comparada.jpg) · [Cabaña](capturas/1-cabana-comparada.jpg) · [Casa](capturas/1-casa-comparada.jpg) · [Peña](capturas/1-pena-comparada.jpg) · [Campamento](capturas/1-campamento-comparada.jpg) |
| Antes y ahora | [General](capturas/1-general-antes-ahora.jpg) |
| La aldea de cerca | [Calle](capturas/1-calle.jpg) · [Plaza](capturas/1-plaza.jpg) · [Iglesia](capturas/1-iglesia.jpg) |
| Llamadas y triángulos en Alta, techo 400 y 4,5 M | PASS: 126 y 1,83 M; cuando se redibujan las sombras, 232 y 4,07 M |
| Tiempos en Alta (techo 16 ms) y Baja (techo 8 ms) | PASS: 12,4 y 5,1 ms, con el fuego por edificio (p95 en Alta 17,2, las imágenes en que se redibujan las sombras). Eran 15,2 en Alta: las hojas calculaban las 13 luces en cada punto de cada capa y ahora lo hacen por esquina (`living.ts`, −1,6 ms alternando los dos sombreadores en la misma página). `saradyn_escort`, de referencia, 15,9 y 6,3 |
| Nada de pie en una casilla que se pisa | PARTIAL: `woodland.spec.ts` pasa con los objetos sueltos y con el sitio de las piezas nuevas. Vigas caídas y jambas ocupan parte de casillas que se pisan junto al muro roto de cada casa, las mismas que en la versión anterior; la repisa de la chimenea asoma sobre (36,8) y (37,8), y el pozo roza (18,21) |

Los estados de cada casa llegaron con las reglas (§11), y los aldeanos que salen, con las del puente (§12).

## 10. Aspecto del puente (28-12-2026)

Dos versiones rechazadas: la primera por simple y la segunda porque «el nivel de texturas y mapa sigue siendo básico y muy simple». La tercera cambia los materiales, el relieve y la luz, sin tocar casillas ni alturas. El dueño aprobó ese nivel en el tramo del puente con la puerta el 28-12-2026 y pidió extenderlo al resto del mapa y a la aldea. **El resto está hecho y pendiente de su visto bueno.**

**Madera o piedra.** Decisión del dueño: arcos, pilas y barbacana de piedra; suelo de tablones y barandilla de madera.

**Causa del rechazo.** Texturas generadas por código sobre bloques iguales y lisos, y fuegos que no daban sombra. Ahora:

- Piedra, madera, tejas, losas, tierra y roca escaneadas (Poly Haven, CC0, D-13), con el relieve tallado también en la malla.
- Luz de hogueras y antorchas horneada con sombras, en la obra y en el suelo, y sombra de contacto en rincones y pies de muro.
- Resto del mapa: sierra de roca que cierra el este más allá del tablero, peñasco de la empalizada asentado en la ladera, tienda del jefe de cuero con textura, y rodadas y charcos sin reflejo azul.
- Musgo y líquenes según la orientación, piedras caídas, estandartes rotos, restos del combate y hierba modelada brizna a brizna.

| Qué | Dónde |
| --- | --- |
| Descarga y retoque de los escaneos | `art/scripts/cruce/scans.py` → `textures/caladen/` |
| Muros, piedras y tablas con el relieve del escaneo | `art/scripts/cruce/mason.py` |
| Puente, portazgo, barbacana, ciudad, asedio y barranco | `art/scripts/cruce/bridge.py` y `gorge.py` → `caladen/*.glb`, `woodland/caladen-2.json` |
| Luz y sombra horneadas | `art/scripts/cruce/bake.py` → color y `_GLOW` por vértice, `bridge-light.webp` |
| Aligerado de las mallas | `art/scripts/cruce/slim.mjs` |
| Rocas, troncos, barriles y hierba | `art/scripts/cruce/pieces.mjs` → `caladen/pieces.glb` |
| Terreno, charcos, cascada y restos | `woodland/ground.ts`, `living.ts`, `dress.ts` |

`python art/scripts/cruce/bridge.py` lo rehace todo en unos 25 s, luz incluida.

**Cómo se dibuja.** Una primera pasada marca qué queda delante (`veil` en `works.ts`) y el detalle se pinta solo ahí.

| Comprobación | Resultado |
| --- | --- |
| Junto a su imagen | [General](capturas/2-general-comparada.jpg) · [Puente](capturas/2-puente-comparada.jpg) · [Puerta](capturas/2-puerta-comparada.jpg) · [Asedio](capturas/2-asedio-comparada.jpg) |
| Antes y ahora | [Puente](capturas/2-puente-antes-ahora.jpg) · [Puerta](capturas/2-puerta-antes-ahora.jpg) |
| Llamadas y triángulos en Alta, techo 400 y 4,5 M | PASS: 166 y 2,06 M; cuando se redibujan las sombras, 244 y 3,96 M |
| Peso de los modelos propios de los dos mapas, techo 20 MB | PASS, justo: 19,99 MB. Las texturas suman aparte 9,3 MB |
| Alta, techo 16 ms | PASS: 10,4 ms (12,2 en una de cada veinte), antes de aligerar los modelos |
| Baja, techo 8 ms | PASS: 5,9 ms (7,2 en una de cada veinte), antes de aligerar los modelos |
| Nada de pie en una casilla que se pisa | PARTIAL: `woodland.spec.ts` pasa con los objetos sueltos; la obra roza (30,8) y (14,11) |
| Pruebas | 287 de dibujo y 971 de reglas; compila. E2E sin ejecutar |

**Cómo se miden los tiempos.** RTX 3070 a 1710 MHz y 87 °C, 1280 × 720, 9 s por mapa, sin nada más usando la gráfica en Alta. Se suma el trabajo del juego y lo que tarda la tarjeta en acabar la imagen. No vale el tiempo entre imágenes: el juego descansa a propósito para no pasar de 60 por segundo (`render/pace.ts`). En la misma tanda, la caravana de Saradyn dio 15,9 ms en Alta y 7,0 en Baja.

Los estados de la puerta llegaron con las reglas (§12). **Falta en el puente:** un estado roto del pretil.

## 11. Reglas de la aldea (28-12-2026)

Encuentro 1 completo y jugable. Todo es dato (`EncounterDef.blaze`, `packages/game-core/src/blaze.ts`); el motor no nombra el mapa.

| Regla | Cómo ha quedado |
| --- | --- |
| Fuego | Cada casa empieza con dos fichas avivadas. En el turno del Hueco suma 1 de ruina si está avivada, 1 si hay un arquero dentro y 1 más si hay alguno en las casillas rojas (a la casa más cerca de su límite). Al llegar al límite se pierde una ficha |
| Cubos | Cuatro. Entrar en el río llena uno sin gastar acción. Al recibir daño, prueba de Fuerza o Voluntad, la mejor; quien cae lo tira |
| Apagar | 1 PA y el cubo. El primero sofoca; el segundo apaga y saca con vida a uno por ficha |
| Ayuda | Una vez, −3 de ruina a la casa que se elija. Acude Sir Osric |
| Emboscada | Al primer héroe que entra en una de las casas le sale un sabueso (dos con 3 héroes, tres con 4), que ataca en el acto |
| Refuerzos | Arqueros por el camino en cada turno del Hueco, hasta el límite del grupo |
| Final | Sin fuego en ninguna casa. No se pierde: si cae todo el grupo se pasa al puente con los que se hayan salvado |

**Lo que cambia respecto al encargo, con su motivo**

- **Límite de la Casa, 12 y no 7.** Está al doble de camino que la Cabaña (§2.1). Con 7, el bot salvaba a uno de cada cuatro y nunca en la Casa.
- **Un guardia y un sabueso menos** con pocos héroes, por lo mismo.
- **Las puertas de las dos casas están abiertas desde el principio:** si no, los arqueros no pueden entrar a avivar.

| Comprobación | Resultado |
| --- | --- |
| Reglas | PASS: 987 pruebas, 16 de ellas del incendio |
| Equilibrio, jugado por el bot | Salvados de media, de 4: 1,5 con 2 héroes, 1,9 con 3 y 2,4 con 4, entre 0 y 4 según la partida. De 11 a 12,5 rondas. Una caída total cada 50 partidas o menos. Falta que lo juegue una persona |
| En el navegador | `e2e/caladen.spec.ts`: cubo, sofocar, ayuda, apagar y final; creador de mundos; misión entera |
| Capturas | [Arde](../../evidencias/cruce/01-arde.jpg) · [Cubo](../../evidencias/cruce/02-cubo.jpg) · [Sofocada](../../evidencias/cruce/03-sofocada.jpg) · [Apagada](../../evidencias/cruce/04-apagada.jpg) · [La otra arde](../../evidencias/cruce/05-la-otra-arde.jpg) |

## 12. Reglas del puente y campaña (28-12-2026)

Encuentro 2 completo y jugable, y la misión entera en *Herederos de Sangre*. Todo es dato (`EncounterDef.bulwark` y `levy`, `MapDef.parapets`, `links[].fall`); el motor no nombra el mapa.

| Regla | Cómo ha quedado | Dónde |
| --- | --- | --- |
| Barbacana | 10 de vida y 3 más por héroe, 3 ▲ fijos. Los de dentro la cruzan y ven a través desde al lado; los de fuera, nada hasta que cae. No hay golpes cuerpo a cuerpo a través | `bulwark.ts` |
| Puerta | Cuatro estados según la vida: entera, astillada, colgando y caída hacia dentro | `woodland/gate.ts` |
| Guardias | Uno por aldeano salvado; dos si se empieza por el puente. Al acabar un héroe, su jugador los mueve y dispara con todos, o los deja para el siguiente. Las cifras son las del encargo | `levy.ts` |
| Puesto elevado | Desde el Puente, los disparos se miden desde la laja si así ven más o llegan antes | `aimFrom` |
| Salto | Por el tramo roto, 1 punto y dos pruebas: Fuerza e Instinto; 3 ♥ por fallo. El primer clic avisa y el segundo salta | `links`, `drop` |
| Barranco | Cada enemigo que sale por ahí le quita 3 ♥ a la puerta, sin defensa | `leaves` |
| Refuerzos | En las marcas 3, 7 y 10 de un reloj de 14 rondas. El Hueco elige grupo y reparto según convenga más la puerta o el barranco | `reserveStep` |
| Lugarteniente | Uno solo: Splig, Belthir o el Barón Zachareth. Entra cuando la puerta ya cuelga o, si aguanta, en la última marca | `reserveStep` |
| Pretil | Un empujón no tira a nadie del Puente; por el tramo roto solo se salta | `parapets` |
| Final | Ganan los héroes si se agota el reloj o cae el lugarteniente. Gana el Hueco si este sale por la ciudad, o si cae todo el grupo | `caladen.ts` |

**La aldea.** Los que se salvan salen corriendo por la puerta de su casa hacia el camino, y la cámara va a verlos.

**Campaña.** Capítulo *El cruce de Caladen*, tras la Liturgia y antes de la abadía, junto al Crisol, el faro y la torre. El libro cuenta cinco finales: salieron todos o no, y si se pierde, quién pasó. Se cobra lo que pide el encargo: 1 PX a todos, 25 de oro por héroe, 1 PX más para el Hueco y otro si cruzó Zachareth. El lugarteniente queda escrito como marca (`cruce_2:leader:…`); hoy ninguna otra misión lo mira.

**El guardia.** Figura propia, un panadero con capelina, delantal y ballesta: `art/scripts/bestiary/caladen_guard.py`, base MPFB, 2,4 MB aparte de los 20 del mapa. [Hoja](../bestiary/caladen_guard/turnaround.webp) · [Gestos](../bestiary/caladen_guard/clips.webp).

**Sir Osric.** Espera desde el principio tras una barricada, al pie del embarcadero: mesa volcada, rueda de carro, toneles, sacos, estacas y piedras, en la franja que nadie pisa. Al pedir ayuda, la cámara va a él; se vuelve hacia la casa, alza las manos, aguanta y cae de rodillas. Luego la cámara va a la casa y baja la ruina. Ya no se levanta en toda la partida. Dónde está y quién es son datos del mapa (`help.stands`). Figura propia, un viejo con cota y sobrevesta azul con las armas del puente: `art/scripts/bestiary/osric.py`, 2,7 MB. [Hoja](osric/turnaround.webp) · [Gestos](osric/clips.webp) · [Esperando](../../evidencias/cruce/02b-osric.jpg) · [Rendido](../../evidencias/cruce/02c-osric-rendido.jpg)

La revisión independiente la da por buena para el tablero, no para un primer plano: el pelo y la barba son mechones gruesos y el faldón cae rígido por detrás.

**Lo que cambia respecto al encargo, con su motivo**

- **Dos enemigos más con cuatro héroes.** Sin ellos, el grupo de cuatro ganaba casi siempre.
- **El Hueco no elige a qué lugarteniente trae:** sale de la semilla de la partida, para que varíe.

| Comprobación | Resultado |
| --- | --- |
| Reglas, cliente y servidor | PASS: 1060, 335 y 23 pruebas. La del servidor juega el puente en red entre dos: solo ordena a los guardias quien acaba de terminar, los dos lo ven, y quien se cae los encuentra donde estaban |
| Equilibrio, jugado por el bot | Victorias de los héroes: 71 % con 2 (29 de 41), 64 % con 3 (18 de 28) y 77 % con 4 (24 de 31). Salen todos los finales. **Falta que lo juegue una persona** |
| En el navegador | PASS, `e2e/caladen.spec.ts`: los estados de la puerta, las órdenes a los guardias, el salto, los golpes, el creador, la misión entera jugada de principio a fin (4,6 min) y el recorrido desde el libro hasta el cobro |
| Tiempos del puente en Alta y Baja | PASS: 11,1 (p95 17,7) y 5,2 ms |
| Capturas | [Entera](../../evidencias/cruce/08-puerta-entera.jpg) · [Astillada](../../evidencias/cruce/09-puerta-astillada.jpg) · [Colgando](../../evidencias/cruce/10-puerta-colgando.jpg) · [Caída](../../evidencias/cruce/11-puerta-caida.jpg) · [Guardias](../../evidencias/cruce/12-guardias.jpg) · [Golpean](../../evidencias/cruce/13-golpean.jpg) · [Salen](../../evidencias/cruce/14-salen.jpg) · [Libro](../../evidencias/cruce/18-libro-mision.jpg) · [Portada](../../evidencias/cruce/19-portada.jpg) |

**Falta:**

- El visto bueno del dueño al mapa del puente fuera del tramo aprobado, al guardia y a las dos láminas del libro, que son fotos del propio tablero.
- Una partida jugada por personas.
- El visto bueno del dueño a Sir Osric y a su barricada.
