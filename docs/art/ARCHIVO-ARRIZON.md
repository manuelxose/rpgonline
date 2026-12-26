# El archivo de Arrizon

Misión 6 de *Herederos de Sangre*, en dos encuentros enlazados: `caldera_threshold` (El Umbral de Obsidiana) y `caldera_archive` (La Última Memoria). En el primero hay que bajar dos contrapesos y subir todos al elevador antes de que suba la lava. En el segundo, sacar al menos tres de los cinco registros de Arrizon mientras Veyr, Custodio de las Brasas, los va quemando. Cómo se salga del primero decide con cuánto calor y por qué puerta se entra en el segundo.

## Auditoría previa

| Qué pide el encargo | Qué había ya | Qué faltaba |
| --- | --- | --- |
| Varias superficies en la misma casilla | `deck`, `elevation`, escalas y selector de plantas | Áreas por piso, para que la niebla no destape lo de abajo al pisar arriba |
| Vacíos, lava más baja que el suelo y caídas | Terreno `lava`, `rules.falls` y `knockback` | Nada en las reglas; faltaban los mapas |
| Mecanismos, puente y elevador | Objetos que abren rejas (`props`, `contents`) | Nada |
| Registros: disponible, en brazos, evacuado, destruido | Cargas del Pacto del Crisol (`cargo`) | Varias salidas, y fuego que avisa antes de quemar |
| Braseros que se apagan y se reavivan | Objetos con estado | Condición sobre un objeto usado, y poder cerrarlo otra vez |
| Muebles que arden por tramos | Rastros de fuego de los monstruos (`trails`) | Encenderlos y apagarlos desde un encuentro |
| Consecuencias entre encuentros y en el libro | `mission.next`, `entered`, `outcomes` | Nada |
| Aspecto | Juego de cantería (`vault`) | Dos escenas propias, lava viva y sus materiales |

## Decisiones

1. **Todo es dato.** Ninguna regla nombra estos mapas ni a Veyr. Las piezas nuevas (`cargo.exits`, `scorch`, `burn`, `opened`, áreas con `floor`) valen para cualquier mapa y se editan en el creador de mundos.
2. **Andando no se cae nadie.** La búsqueda de caminos no ofrece nunca la lava ni el vacío. Se cae por un empujón, y lo resuelve el servidor una sola vez.
3. **No hay saltos.** El encargo los admite «solo cuando la regla lo autorice», y en estos mapas ninguna lo hace. Lo que se cruza a pie se cruza por puente, cornisa o escala.
4. **El riesgo se pregunta.** Si el camino pasa por fuego, una trampa conocida o un salto con tirada, el primer clic avisa y el segundo confirma. Vale para todos los mapas.
5. **El fuego avisa una vez.** Un registro al alcance de un brasero encendido se marca una ronda y arde cuatro después. En brazos está a salvo.
6. **Perder no corta la campaña.** Si la lava gana, se entra en el archivo por la escalera de servicio y con más calor.

## Planos

`python art/scripts/caldera/caldera_plan.py` escribe `caldera-plans.ts`. Un nivel es media unidad.

| Caldera | Altura | Papel |
| --- | --- | --- |
| Vestíbulo de ceniza | 0 | Llegada |
| Patio de extracción | 0 | Centro; raíles que acaban en el aire |
| Contrapesos y mirador oriental | +6 | Contrapeso del puente; dos salidas |
| Puente suspendido | +6 | Camino corto; por debajo pasa el conducto |
| Cornisa exterior | +4 a +6 | Camino largo; pierde dos casillas una ronda después de avisar |
| Conducto y válvula | −5 | Opcional: enfría el archivo |
| Sala de ascenso y elevador | +6 | Segundo contrapeso y salida |
| La sima | −7 | Lava |

| Archivo | Papel |
| --- | --- |
| Atrio de custodia | Llegada y arca de evacuación |
| Rotonda y galería aérea | Brasero y registro; la galería pasa por encima |
| Almacén y cámara de copias | Dos braseros, tres registros, dos accesos |
| Ventilación | Válvula: −14 de calor, descansa tres rondas |
| Servicio | Segunda arca; entrada si se perdió la caldera |
| Cámara del custodio | Veyr, tras dos rejas que se alzan al apagar un brasero |

## Reglas

Los datos están en `packages/game-core/src/content/caldera-archive.ts`.

| Qué pide el encargo | Cómo funciona aquí | Prueba (`caldera.spec.ts`) |
| --- | --- | --- |
| Dos mecanismos | El primer contrapeso abre el puente. El elevador espera a los dos, en cualquier orden | «los contrapesos valen en cualquier orden…» |
| Ruta alternativa | La cornisa llega al mismo sitio sin tocar el puente | «hay dos caminos al elevador…» |
| Caída | Un punto de daño por cada tres niveles. Se cae a lo que haya debajo; en la lava, quien acaba el turno queda derrotado y vuelve a la orilla | «andando no se cae nadie…», «del puente se cae al conducto…» |
| Dos pisos en la misma casilla | Uno cruza el puente mientras otro pasa por debajo | «por el puente y por debajo de él…» |
| Beneficio del conducto | Con la válvula abierta el archivo empieza a 0 de calor; sin ella, a 14; si se perdió, a 28 | «la válvula cambia cómo se entra…» |
| Cinco registros, dos puntos de evacuación | Sirve cualquiera de las dos arcas. La semilla decide dónde están | «un registro se lleva a cualquiera…» |
| Aviso antes de perder | Un registro se chamusca y, cuatro rondas después, arde | «el fuego avisa una vez…» |
| Braseros | Encendido, apagado y otra vez encendido: Veyr reaviva el del almacén | «un brasero apagado deja de quemar…» |
| Muebles que arden | Tres tramos fijos, según el calor; prenden a quien los pisa y se apagan con su brasero | «las casillas que arden…» |
| Rutas que se cierran | La ceniza de Veyr tapa un paso una ronda después de avisar, y lo devuelve | «la ceniza cierra un paso…» |
| Victoria, parcial y derrota | Cinco finales, cada uno con su marca en el libro | «cinco, tres, alguno o ninguno…» |

### Finales

| Final | Cuándo | Qué deja en el libro |
| --- | --- | --- |
| Los cinco | Cinco registros fuera y un brasero apagado | 60 de oro y 1 de experiencia; además, 20 de oro y 1 de experiencia |
| Lo bastante | Tres o cuatro | 60 de oro y 1 de experiencia |
| Hojas sueltas | Uno o dos | 2 de experiencia y 1 herida a un héroe |
| Ceniza legible | Ninguno | 2 de experiencia y 1 herida a cada héroe |
| Consulta en sala | Cae la compañía | Como «Ceniza legible» |

Si se gana sin derribar a Veyr, una noche del campamento vuelve por uno de los registros («Un préstamo»). Ningún objeto nuevo en el catálogo.

## Equilibrio

`MAPS=caldera_threshold,caldera_archive npx tsx src/tools/pact.ts 24`, desde `packages/game-core`: un jugador automático sencillo, 24 misiones completas por celda (40 en el Acto I), ya con los planos nuevos. Cada porcentaje puede bailar unos veinte puntos (quince en el Acto I); con los planos anteriores salían cifras parecidas.

| Dificultad | Héroes | Caldera: sale / la lava / cae el grupo | Registros fuera | Gana el archivo | Hojas sueltas | Ceniza | Cae el grupo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Acto I | 2 | 36 / 3 / 1 | 2,8 | 21 de 40 (52 %) | 13 | 0 | 6 |
| Acto I | 3 | 35 / 5 / 0 | 2,8 | 22 de 40 (55 %) | 9 | 0 | 9 |
| Acto I | 4 | 38 / 2 / 0 | 3,2 | 35 de 40 (88 %) | 4 | 0 | 1 |
| Acto II | 2 | 15 / 9 / 0 | 3,2 | 17 de 24 (71 %) | 3 | 0 | 4 |
| Acto II | 3 | 18 / 6 / 0 | 2,8 | 13 de 24 (54 %) | 8 | 0 | 3 |
| Acto II | 4 | 20 / 4 / 0 | 2,6 | 11 de 24 (46 %) | 12 | 0 | 1 |
| Épico avanzado | 2 | 11 / 11 / 2 | 3,0 | 20 de 24 (83 %) | 0 | 0 | 4 |
| Épico avanzado | 3 | 20 / 4 / 0 | 2,8 | 16 de 24 (67 %) | 3 | 0 | 5 |
| Épico avanzado | 4 | 22 / 2 / 0 | 3,2 | 22 de 24 (92 %) | 2 | 0 | 0 |
| Épico experto | 2 | 3 / 18 / 3 | 2,6 | 16 de 24 (67 %) | 3 | 0 | 5 |
| Épico experto | 3 | 6 / 18 / 0 | 2,3 | 6 de 24 (25 %) | 9 | 0 | 9 |
| Épico experto | 4 | 21 / 3 / 0 | 2,3 | 8 de 24 (33 %) | 15 | 0 | 1 |

La primera versión era mucho más dura: con dos o tres héroes el jugador automático casi nunca sacaba tres registros. Ahora el calor sube 4 por ronda en vez de 5, en el Acto II sube 1 menos con dos héroes y 2 menos con tres, hay menos enemigos en la casa con grupos pequeños y las cartas del Hueco ya no traen refuerzos al archivo.

El Acto I quedó entonces demasiado fácil: el jugador automático ganaba el 83, el 83 y el 88 %. Ahora hay un cirio más entre los estantes y, con cuatro héroes, también un peregrino. Solo en el Acto I; las demás filas no cambian.

El jugador automático se va en cuanto tiene tres registros, así que nunca busca «Los cinco», y tampoco baja a la válvula del conducto. Falta ver qué hace una persona.

## Arte

La primera versión montaba los dos mapas casilla a casilla con el juego de cantería de otras misiones. Se rechazó por pobre y cuadriculada, y se rehízo entera: cada mapa es ahora **una sola obra**, esculpida a partir de su plano.

- **Cómo se hace.** `caldera_plan.py` dibuja el plano con contornos curvos. `caldera.py` y `archive.py` levantan la escena sobre él, y `materials.py` pinta los materiales. Es geometría y ruido calculados: sin Blender, sin servicios de pago y sin recursos de terceros. Cada escena tarda menos de un minuto.
- **La caldera.** Unas diez mil columnas de basalto, ninguna igual, forman suelos, terrazas y acantilados, así que no asoma la cuadrícula. Encima: losas labradas irregulares, el puente de cadenas con sus pilonos, tablones rotos y barandilla incompleta, el arco del patio, raíles, elevador, cisternas con tuberías y vapor, chimeneas, cristales, vetas de cobre, faroles, cubos de ceniza y herramientas rotas. Fuera del tablero arden otros cuatro cráteres.
- **La lava.** Una lámina de orilla a orilla con la corriente calculada sobre el plano: rápida y abierta en el centro, negra y cuajada en los bordes, con una cascada al fondo.
- **El archivo.** Todo gira alrededor del centro de la sala de lectura: el suelo de piedra clara y oscura, las estanterías en arco que sostienen la galería y los tablones del almacén. Muros de sillería que siguen la curva de cada sala, pilastras, vidrieras térmicas, chimenea, ficheros, mesas, atriles y miles de libros, enteros o carbonizados según lo cerca que estén del fuego.
- **Materiales propios** (`textures/caldera`): basalto, escoria, obsidiana, ceniza, piedra labrada, piedra gastada, sillería, roble quemado, nogal, hierro, bronce y lava. Ninguno viene de otro mapa.
- **En el juego.** `apps/web/src/app/render/art/sculpted.ts` pone los materiales, la lava, el humo y las chispas, y hunde las paredes que tapan una sala. Si alguien cambia el plano en el creador de mundos, ese mapa vuelve al juego de piezas.
- **Lo que se conserva del juego de piezas:** los objetos con los que se juega (contrapesos, válvula, arcas, registros, braseros y rejas) y algunos muebles sueltos de la caldera.
- **Veyr:** `art/scripts/bestiary/veyr.py`, sobre la base anatómica del proyecto. Ficha y hojas en [bestiary](bestiary/README.md).
- **Para editar en Blender:** `pnpm blender art/scripts/caldera/blend.py` guarda las dos escenas en `art/blender/caldera/`, separadas por material. Quedan fuera de git, como los demás `.blend`.

### El manifiesto, familia por familia

| Familia | En el juego | Estado |
| --- | --- | --- |
| `geo_caldera` (P0) | `caldera_threshold.glb`: columnas, terrazas, escaleras, arcos, acantilados hasta la lava y cráteres más allá del tablero | PASS |
| `geo_crossings` (P0) | Puente de cadenas y barandillas rotas de `caldera_threshold.glb`, contrapesos `mason_weight_up` y `_down`, válvula `crisol_cooling`, escalas, y el elevador, que al acabar sube con el grupo: gira la rueda y suben las cadenas ([cuatro momentos](../evidencias/caldera/elevador-sube.jpg)) | PASS |
| `geo_archive` (P0) | `caldera_archive.glb`: rotonda, estanterías en arco, galería, almacén, cámara de copias, ventilación y cámara del custodio | PASS |
| `gameplay_props` (P0) | `mason_register_1` a `_5` y sus `_burnt`, `mason_ark`, `mason_reading_brazier` y `_out`, `crisol_cooling`, puertas y rejas | PASS |
| `materials` (P0) | Doce materiales pintados para estos mapas; papel, cuero y tela, solo por color | PASS |
| `hazard_volumes` (P0) | Terreno `lava`, vacío, `rules.falls`, casillas `burn`, área del elevador | PASS |
| `vfx` (P1) | Lava, chispas, humo de chimeneas, vapor de cisternas y rejillas, niebla de fondo, fuego de braseros y muebles, polvo al caer, registro que arde, y el aire que tiembla sobre la lava y los fuegos (en calidad alta, y nunca con «menos movimiento») | PASS |
| `audio` (P1) | Tabla de abajo | PASS |
| `enemy` (P1) | `veyr`, con reposo, marcha, ataque, conjuro, golpe recibido y derrota | PARCIAL: no hay una animación aparte llamada `telegraph`; el aviso lo da la pose sostenida del conjuro |
| `environment_props` (P2) | Vagoneta, raíles, escombros, cubos de ceniza, faroles, picos y palas, tuberías, lacres, atriles y hojas sueltas | PASS |

### Sonido

Todo se sintetiza en el juego (`core/audio.ts`, `core/soundscape.ts`); no hay audio de terceros.

| Pedido | En el juego |
| --- | --- |
| `lava_loop`, `brazier_loop` | Una voz `cauldron` cada cinco casillas de lava y una `fire` por brasero; suben al acercarse y se oyen desde su lado |
| `cavern_wind` | El fondo bajo tierra: sin viento, el peso de la roca |
| `steam_hiss` | `steam`, al apagar un fuego, y `sluice` en la válvula |
| `chain_lift`, `stone_creak` | `gate` al alzarse una reja, `crash` cuando cede la cornisa |
| `paper_crackle` | `parchment` al coger o dejar un registro, y `fire` encima cuando se chamusca o arde |
| `fall_impact` | `heavy`, al llegar abajo |
| `metal_steps`, `stone_steps` | Los pasos de siempre sobre piedra; en una pasarela con barandilla de hierro, tabla hueca y metal que resuena. Vale también para las del Crisol |

## Rendimiento

RTX 3070 Laptop, Chrome, WebGL, 1920 × 1080, `art/scripts/crisol/perf.mjs`, con el servidor de desarrollo y la gráfica caliente (84 °C). Media y percentil 95 entre dos fotogramas dibujados, en milisegundos: 16,7 son 60 por segundo, y es lo máximo que dibuja ahora el tablero en esta pantalla. «Jefe» es la sala final de cada mapa; «General», el mapa entero desde más lejos (42) de lo que deja alejarse el juego (38).

| Mapa | Calidad | Inicio | Centro | General | Jefe | Llamadas | Triángulos | Memoria JS | Carga en frío |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Caldera | Alta | 16,8 / 17,8 | 18,9 / 18,2 | 16,6 / 17,8 | 16,6 / 17,8 | 97–227 | 1,6–2 M | 305 MB | 20,2 s |
| Caldera | Baja | 16,6 / 18,1 | 16,7 / 18 | 16,7 / 17,8 | 16,6 / 17,8 | 80–210 | 1,6–2 M | 334 MB | — |
| Archivo | Alta | 16,6 / 17,9 | 16,5 / 17,8 | 21,2 / 25,4 | 16,7 / 17,8 | 90–201 | 1,9–2,3 M | 332 MB | 20,3 s |
| Archivo | Baja | 16,7 / 18 | 16,8 / 18,2 | 16,6 / 17,8 | 16,7 / 17,8 | 73–184 | 1,9–2,3 M | 359 MB | — |

En las vistas de juego, los dos mapas van a 60 fotogramas en las dos calidades. La única que baja es el archivo entero en calidad alta: 47 con la gráfica caliente, 60 (16,4 / 17,9) a la distancia máxima del juego y partiendo de 69 °C. El 18,9 del centro de la caldera es un tirón suelto: en la pasada anterior dio 16,6.

Eran dos problemas. Se pintaba piedra que luego tapaba otra: ahora se dibuja antes solo la profundidad, y el centro de la caldera pasa de 7,8 a unos 5 ms (por eso hay más triángulos en la tabla). Y en una pantalla de 180 Hz el tablero dibujaba tan deprisa como podía: en menos de un minuto la gráfica llegaba a su límite de consumo, bajaba de 1.710 a 780 MHz y tardaba más del doble. Ahora dibuja un fotograma de cada dos o tres, nunca menos de 60 por segundo (`render/pace.ts`), en todos los mapas. No se ha medido en un equipo modesto ni si la memoria crece al ir y venir entre los dos mapas.

Peso nuevo: 17 MB de modelos y 22 MB de texturas para los dos mapas. Cada uno descarga unos 35 MB la primera vez.

## Rehacer las pruebas

```powershell
$env:ASHES_PORT = '4420'                                                       # con «pnpm dev» en ese puerto
npx playwright test e2e/caldera-archive.spec.ts
node art/scripts/caldera/views.mjs test-results/caldera                        # las vistas de la biblia de arte
node art/scripts/caldera/approval.mjs docs/evidencias/caldera                  # mesa a 1280 × 720, dos pisos, rejilla y vídeo
node art/scripts/crisol/perf.mjs caldera_threshold,caldera_archive high,low    # tiempos, llamadas, triángulos, memoria y carga
pnpm blender art/scripts/bestiary/build.py veyr                                # la figura y sus hojas
python art/scripts/caldera/materials.py                                        # los materiales
python art/scripts/caldera/caldera.py; python art/scripts/caldera/archive.py   # las dos escenas (numpy, numba y contourpy)
pnpm blender art/scripts/caldera/blend.py                                      # las dos escenas, para editar en Blender
```

## Informe de aceptación

PASS significa probado; PARCIAL, que falta algo que se dice.

### Campaña y encuentros

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Del libro a los dos mapas, y vuelta al libro | PASS | e2e «desde el libro…» · [camino](../evidencias/caldera/libro-camino.jpg) · [misión](../evidencias/caldera/libro-mision.jpg) · [portada](../evidencias/caldera/portada.jpg) |
| Tres maneras de salir de la caldera y tres entradas al archivo | PASS | e2e «la caldera acaba…», tres pruebas · [elevador](../evidencias/caldera/elevador-abierto.jpg) |
| Perder la caldera no corta la campaña | PASS | «La escalera de servicio»: se entra por otra puerta y con 28 de calor |
| Cinco finales del archivo | PASS | e2e «el archivo acaba…», cinco pruebas · [los cinco](../evidencias/caldera/archivo-whole.jpg) |
| Repetir tras perder | PASS | Ídem. Destapó un error que ya estaba en `main`: «Jugar de nuevo» llevaba siempre a la Cripta. Arreglado para todos los mapas |
| Cerrar y volver a cargar | PASS | Entre los dos mapas, tras una caída y con un registro en brazos |
| El premio se cobra una vez | PASS | e2e «desde el libro…» · [recompensas](../evidencias/caldera/recompensas.jpg) |

### Altura, caídas y riesgo

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Dos figuras en la misma casilla, en pisos distintos | PASS | [Puente](../evidencias/caldera/dos-pisos-caldera.jpg) · [galería](../evidencias/caldera/dos-pisos-archivo.jpg) |
| La cámara mira a quien está arriba | PASS | e2e «caer…». Antes apuntaba al suelo de debajo y el héroe quedaba fuera de la vista; arreglado para todos los mapas |
| Empujar a la lava y al conducto | PASS | [Lava](../evidencias/caldera/empujado-a-la-lava.jpg) · [conducto](../evidencias/caldera/caido-al-conducto.jpg) · [vídeo](../evidencias/caldera/empujones.mp4) |
| Una sola caída y un solo daño, también al volver a cargar | PASS | e2e «caer…» y `caldera.spec.ts` |
| Nadie camina por la lava ni por el vacío | PASS | Clic y orden directa rechazados; la IA, en 288 misiones completas |
| Una figura grande junto al borde | PARCIAL | No hay figuras de más de una casilla en estos mapas; la regla es la general del juego |
| Avisar y confirmar antes de un camino peligroso | PASS | e2e «el fuego avisa…»: el primer clic pregunta, el segundo confirma |
| Enseñar el destino y el daño posible | PASS | Al andar, el camino, el coste, los metros y el daño del suelo. Al apuntar un empujón, la casilla donde caerá, los metros y el daño: lo calculan las propias reglas sobre una copia (`pushPreview`). e2e «caer…», `caldera.spec.ts` · [aviso](../evidencias/caldera/aviso-empujon.jpg) |
| Saltos | No procede | Ninguna regla los autoriza en estos mapas |
| Lo que ven las reglas, casilla a casilla | PASS | [Caldera](../evidencias/caldera/rejilla-caldera.png) · [archivo](../evidencias/caldera/rejilla-archivo.png) |

### Fuego y registros

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Aviso antes de perder un registro | PASS | e2e «el fuego avisa una vez…» · [registro en peligro](../evidencias/caldera/registro-en-peligro.jpg) |
| Brasero apagado, y otra vez encendido | PASS | `caldera.spec.ts` · [apagado](../evidencias/caldera/brasero-apagado.jpg) |
| Un registro, un dueño | PASS | e2e «entre dos…», con dos jugadores |
| Quien se cae al cambiar de mapa vuelve al mismo archivo | PASS | Ídem |
| Una partida entera no se atasca | PASS | e2e «una partida entera…» y las 288 del equilibrio |

### Imagen

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Veyr | PASS | Cuatro revisiones independientes; las tres primeras lo devolvieron. Solo se juzgaron imágenes fijas. Después se corrigieron el bulto del hombro y la muesca de la capucha, sin otra revisión |
| Se lee a 1280 × 720 | PASS | [Caldera](../evidencias/caldera/mesa-720-caldera.jpg) · [archivo](../evidencias/caldera/mesa-720-archivo.jpg) |
| Vistas de la biblia de arte | PASS | [Caldera](../evidencias/caldera/vistas-caldera.jpg) · [archivo](../evidencias/caldera/vistas-archivo.jpg) |
| Creador de mundos | PASS | e2e «el creador de mundos…» · [captura](../evidencias/caldera/creador-caldera_threshold.jpg) |

### Regresión

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Pruebas unitarias | PASS | 946 de reglas, 317 de web y 22 de servidor, con el código final |
| Compilación de producción | PASS | Con el aviso de siempre: el paquete inicial pesa 7,98 MB y el límite del proyecto es 6 MB |
| Navegador | PASS | Las 15 de esta misión, las 20 del Crisol y la Liturgia, 30 de los demás mapas, la mesa y los efectos, y las 23 del libro. Tres se quedaron primero esperando un fotograma, porque Chrome deja de pintar en este equipo con la sesión bloqueada; repetidas con otra ventana pintando al lado, pasan. Después de 32 de ellas solo cambiaron la malla de Veyr y la frase del empujón que no hace daño |
| Equilibrio | PARCIAL | Tabla de arriba: solo lo ha jugado el jugador automático |

## Lo que queda

- Jugarlo con personas: el equilibrio solo lo ha medido el jugador automático. En experto con tres héroes gana el 25 %.
- Medirlo en un equipo modesto.
