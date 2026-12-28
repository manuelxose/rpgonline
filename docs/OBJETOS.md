# Objetos, mercado, cofres y reliquias

Cómo funciona la economía de equipo de ASHES y cómo se amplía. Las reglas de mesa están en [REGLAMENTO.md](REGLAMENTO.md) §10, §12 y §20; el libro de campaña, en [CAMPANA.md](CAMPANA.md).

## 1. Qué hay

| Contenido | Definiciones | Detalle |
|---|---:|---|
| Mercado | 140 | 70 por acto y 74 ejemplares en cada mazo. 16 ya existían; 124 son nuevas. |
| Solo en cofres | 16 | 14 son nuevas. |
| Bolsas de cofre | 6 | La primera tiene 13 ejemplares y 10 resultados distintos. |
| Reliquias | 34 | Dos caras cada una: 68 fichas. 12 ya existían; 18 son nuevas y 4 vienen de Rellegar, La liturgia carmesí y De entre los restos. |

Los recuentos por tipo, acto, oficio, función, coste, materia y familia están en [objetos/MATRIZ.md](objetos/MATRIZ.md), que se genera con `pnpm items matrix`. El equipo inicial de las especializaciones se conserva y no cuenta como objeto nuevo.

**Arte:** las 190 fichas tienen ilustración propia, incluidas las dos caras de las 34 reliquias. Ver §11.

## 2. Dónde vive cada cosa

| Pieza | Archivo |
|---|---|
| Datos | `packages/game-core/src/content/catalog/` — `shop-1.json`, `shop-2.json`, `loot.json`, `relics.json`, `pools.json`, `campaign.json`, `states.json` |
| Tipos y textos derivados | `content/catalog.ts`, `content/effects.ts` |
| Validador e importador | `catalog-check.ts` |
| Motor de efectos, común a los dos bandos | `gear.ts` |
| Bolsas de cofre | `loot.ts` |
| Decisiones del Hueco con sus reliquias | `arsenal.ts` |
| Mercado, premios, contabilidad y guardado | `campaign-book.ts` |
| Banco que ejercita cada efecto | `bench.ts` |
| Auditor de balance | `audit.ts` |
| Campañas simuladas | `campaign-sim.ts` |
| Fichas y pantallas | `apps/web/src/app/ui/item-card.ts`, `ui/book/spoils.ts`, `ui/editor-loot.ts`, `ui/editor-campaign.ts`, `ui/editor-armoury.ts` |

## 3. Contrato de datos

- **Definición y ejemplar van aparte.** Una carta se define una vez. Las copias son existencias (`stock`) o fichas de una bolsa (`qty`), nunca entradas repetidas.
- **Los efectos son datos.** Cada uno dice cuándo responde (`on`), qué exige (`if`), qué hace (`do`), a quién (`to`, `reach`, `radius`), qué cuesta (`cost`) y cuántas veces (`per`, `uses`). `LEGAL` en `effects.ts` es la lista cerrada de combinaciones admitidas. Una carta nunca lleva código.
- **El texto de reglas se escribe solo** a partir de los mismos datos, en español e inglés: no puede contradecir lo que hace la carta.
- **Precio, valor de hallazgo y reventa son tres cifras.** `price` es lo que cuesta; `gold`, lo que vale al salir de un cofre; la reventa es la mitad del precio, a la baja y de 25 en 25.
- **Estados:** `DRAFT` → `VALIDATED` (sin errores) → `BALANCED` (precio dentro de la banda) → `GAMEPLAY_READY` (todos sus efectos responden en el banco). El arte va aparte: `ART_PENDING` o `ART_READY`. Los escribe `pnpm items audit --write`. Nada en `DRAFT` llega al mercado, a un cofre ni a un premio, y una prueba lo vigila.

Para añadir un **efecto nuevo** hay que tocar `effects.ts` (tipo, `LEGAL` y texto) y `gear.ts` (qué hace). Para añadir un **objeto** basta con los datos.

## 4. Importar y validar

```powershell
pnpm items check
```

```powershell
pnpm items import tabla.csv shop-1
```

- Admite JSON y CSV. Sin `--write` solo enseña lo que haría.
- Cada error dice archivo, fila, identificador y campo.
- Detecta identificadores repetidos, colisiones con el resto del juego, efectos o condiciones desconocidos, cantidades imposibles, traducciones ausentes y referencias rotas.
- Una entrada que ya existe se conserva, salvo con `--overwrite`, y siempre se listan los campos que cambiarían.

## 5. Mercado

- Es una fase del libro: se abre después de cada misión. Garrán muestra una carta por héroe y una más.
- El reparto sale de la semilla de la campaña. Recargar la página no lo cambia.
- Primero sale algo útil para cada héroe. Si la bolsa no alcanza para nada de lo expuesto y el mazo tiene algo asequible, lo cambia por eso.
- A la vista hay como mucho 1 carta rara en el Acto I y 2 en el Acto II.
- Se venden **unidades**: dos copias son dos ventas, y la última es de quien la pide primero. El paso que llega tarde se rechaza por `rev` y no cobra.
- Vender siempre pierde dinero: no hay bucle de oro. El equipo de clase se vende por 25 y no vuelve; sin él, el héroe conserva su ataque básico.
- Al empezar el Acto II hay una última visita con lo que queda del Acto I (3 cartas por héroe). Después solo se vende el Acto II.

## 6. Cofres y bolsas

El mapa nombra la bolsa (`pool:chest_act1`) y el motor sortea al abrir, con los dados de la partida.

- **Bolsa** (`bag`): sale sin reposición. Lo que queda se guarda con la partida y, si la bolsa es del acto, pasa a la misión siguiente. Solo se rellena al agotarse o al cambiar de acto.
- **Pesos** (`weights`): cada apertura es independiente.
- Nunca se mezclan los dos en la misma bolsa; el validador lo rechaza.
- **Resultados posibles:** objeto, oro, objeto y oro, varias unidades, una carta del mercado del acto (nunca rara), suceso y nada.
- La carta de mercado que da un cofre **es del grupo**; no se convierte en oro al terminar.
- Un cofre abierto no se vuelve a abrir. Exige la misma cercanía y acción que ya pedía.

Las 23 referencias están en 12 archivos de mapa. Las misiones del Interludio usan la bolsa del Acto I a propósito: el mercado del Acto II aún no ha abierto.

## 7. Reliquias y el Hueco

**Un dueño.** Cada misión dice qué da a quien la gane. Si esa reliquia ya tiene dueño, entrega la que guardaba para el otro bando. Nunca hay dos copias. No se compran ni se venden.

**Recuperarlas.** En las misiones marcadas (`recover`), si cae quien llevaba una reliquia, el grupo la recupera.

**Tres ámbitos en el lado del Hueco:** un heraldo, un grupo de monstruos o el encuentro entero. La del encuentro solo funciona mientras quede en pie un capitán o un heraldo. Cuando cae su portador, o el último del grupo, la reliquia calla el resto de la misión.

**Preparación** (`planArsenal`). El Hueco puntúa cada reliquia con cada portador posible según lo que hay a la vista: tamaño del grupo, armas empuñadas, cofres, reloj y número de monstruos. No mira las mochilas. Lleva como mucho 2 en el Acto I y 3 en el Acto II.

**Contrapeso.** Tras dos derrotas seguidas del grupo lleva una menos.

**En combate** (`considerRelic`). Antes de actuar, cada portador lista sus usos legales y los puntúa. Usa la reliquia si la utilidad llega al mínimo: 2,4 en la primera ronda, 0,2 menos en cada una y nunca bajo 1,2. A media vida o menos es 1,2 desde el principio. Si no llega, la guarda. Las decisiones quedan escritas en `aiTrace` con su cifra:

```text
Cadena de Presa → Seradyn · utilidad 7.2.
Seradyn guarda Cadena de Presa: sin nadie al alcance.
Seradyn usa Cadena de Presa sobre Maelis · utilidad 2.0 (mínimo 1.6, quedan 1).
```

Usa las mismas funciones que los héroes: mismo alcance, misma línea de visión, mismos límites y ninguna tirada futura.

## 8. Editor de mundos

- **Bolsas:** en cada cofre del mapa se elige la bolsa, se ven los porcentajes y se abre en seco con una semilla.
- **Campaña:** reglas del mercado, existencias, comerciantes y premio de cada misión según el resultado. Simula una campaña entera en memoria, exporta `campaign.json` y puede abrir un libro de prueba aparte. No toca ninguna partida.
- **Armería:** todas las cartas y las dos caras de cada reliquia, con buscador y estado del arte.

Los ajustes se validan contra el catálogo y las misiones reales antes de guardarse.

## 9. Premios, contabilidad y partidas guardadas

- El resultado de una misión solo se cobra una vez. Lleva un identificador (misión y semilla) y el libro rechaza el que ya está en `ledger`.
- Cada movimiento guarda el oro antes y después, los objetos y las reliquias que cambian de mano. Se lee en la crónica.
- **Libros anteriores:** se abren con todo lo que tenían. Las cartas nuevas entran en el mazo del acto en curso. Un libro que nombra algo inexistente no se abre a medias: se aparta una copia, como antes.
- **En línea:** las salas juegan mazmorras sueltas con el servidor como autoridad, y ahí los cofres, los usos y las reliquias ya son suyos. El libro de campaña sigue siendo local, como antes de este hito, así que la compra simultánea está probada en las reglas y no entre navegadores.

## 10. Balance: lo que se ha medido

Todo sale de semillas fijas y se puede repetir. Son partidas de los bots contra el Hueco, no de personas: sirven para comparar entre sí, no como probabilidad de ganar en la mesa.

### Precio y poder

`pnpm items audit` calcula lo que aporta cada carta (daño medio con sus dados, defensa, curación, control y frecuencia de cada efecto) y lo compara con su precio.

- Banda admitida: ±30 % del precio justo. Fuera de ella: **0 de 136** cartas medidas. Las otras 4 son las pociones y antídotos que ya existían: conservan su precio y no se miden.
- Las armas se pesan contra la armadura de los monstruos que algún mapa coloca. Ampliar el bestiario del editor no mueve los precios.
- Ninguna carta repite lo que hace otra; una prueba lo vigila.

### Oro por cofre

Probabilidad exacta de cada bolsa, comprobada con sorteos en `gear.spec.ts`.

| Bolsa | Modo | Resultados | Oro medio | Vacío |
|---|---|---:|---:|---:|
| `chest_act1` | bolsa de 13, del acto | 10 | 19,2 | 7,7 % |
| `chest_act2` | bolsa de 13, del acto | 12 | 38,5 | 7,7 % |
| `chest_wilds` | bolsa de 10 | 8 | 18,5 | 0 % |
| `chest_forge` | pesos | 7 | 23,6 | 0 % |
| `chest_crypt` | pesos | 7 | 24,2 | 7,7 % |
| `chest_hollow` | pesos | 7 | 46,2 | 7,7 % |

### Con y sin comprar

`pnpm items:sim 40`: las 18 especializaciones, con las mismas 40 semillas y la misma XP, sin gastar y tras gastar el oro del acto en todo el grupo. Son **2.880 partidas**; ninguna se quedó sin terminar.

| | Acto I sin comprar | Acto I, 300 de oro | Acto II sin comprar | Acto II, 650 de oro |
|---|---:|---:|---:|---:|
| Victorias | 94,2 % | 96,4 % | 58,1 % | 73,8 % |
| Rondas | 12,2 | 11,9 | 15,5 | 14,0 |
| Caídas del grupo | 5,1 | 4,2 | 14,1 | 9,4 |
| Mejor turno (♥) | 32 | 34 | 38 | 44 |

Con 40 partidas por casilla, una diferencia de menos de unos 20 puntos en una sola especialización no dice nada.

| Victorias (%) | Acto I sin / con | Acto II sin / con |
|---|---:|---:|
| Segador de la Guardia | 100 / 95 | 65 / 75 |
| Jornalero de la Siega | 93 / 98 | 40 / 45 |
| Bastión del Hierro | 95 / 98 | 78 / 85 |
| Caballero Gris | 85 / 98 | 35 / 60 |
| Quebrantador | 95 / 93 | 70 / 73 |
| Herrero del Alba | 100 / 100 | 68 / 75 |
| Artífice de Sellos | 98 / 100 | 73 / 88 |
| Mareante | 78 / 90 | 25 / 68 |
| Custodio de las Cenizas | 95 / 98 | 70 / 80 |
| Pielmarcada | 85 / 90 | 28 / 57 |
| Geómetra del Velo | 100 / 100 | 73 / 95 |
| Último Parroquiano | 83 / 85 | 25 / 28 |
| Vigía del Umbral | 93 / 98 | 70 / 90 |
| Mediador del Rescoldo | 100 / 100 | 63 / 85 |
| Tejedor de Penumbras | 100 / 100 | 60 / 73 |
| Guardaluz | 100 / 98 | 70 / 90 |
| Buscavetas | 100 / 98 | 57 / 78 |
| Cronista del Eco | 98 / 100 | 78 / 85 |

Qué dice:

- **Comprar ayuda sin resolver la partida.** En el Acto II mejoran las 18.
- **No hay control permanente:** el capitán empieza sin poder actuar o moverse, como mucho, el 2 % de las rondas.
- **No hay bucle de daño:** los mejores turnos salen de cartas heroicas de clase, no de encadenar objetos.
- **La distancia entre especializaciones no la ponen los objetos.** Las cinco más flojas en el Acto II ya lo eran sin comprar nada. Ajustarlas corresponde al hito de especializaciones.

### Reliquias y ventaja acumulada

`pnpm items:sim 40 relics`: el mismo grupo con cada vez más reliquias de un lado, 40 partidas por caso.

| | Acto I: victorias | Caídas | Acto II: victorias | Caídas |
|---|---:|---:|---:|---:|
| Nadie tiene | 98 % | 2,5 | 85 % | 5,2 |
| El Hueco tiene 1 | 95 % | 3,5 | 75 % | 5,6 |
| El Hueco tiene 5 | 98 % | 3,7 | 63 % | 8,9 |
| El Hueco tiene 5, tras dos derrotas | 95 % | 3,7 | 70 % | 8,4 |
| El grupo tiene 2 | 98 % | 2,2 | 93 % | 4,8 |
| El grupo tiene 4 | 98 % | 2,4 | 88 % | 4,7 |

- Las reliquias pesan en el Acto II y apenas en el I.
- El límite por misión frena al Hueco: tener 5 no es llevar 5.
- El contrapeso tras dos derrotas apunta en la dirección buscada (de 63 a 70 %), pero con 40 partidas esa diferencia no es concluyente.

### Campañas enteras

`pnpm items:campaign 1 16 --trace`: 16 campañas de principio a fin, 144 misiones. La salida completa está en [objetos/campanas-simuladas.txt](objetos/campanas-simuladas.txt).

- **120 de 144** misiones ganadas y **15 de 16** finales.
- Tras una victoria se gana el 81 % de las siguientes (85 de 105); tras una derrota, 21 de 23. Perder no arrastra al grupo.
- El grupo obtuvo 91 reliquias y el Hueco 21. De esas, 5 se recuperaron.
- El Hueco llevó alguna a 46 misiones y las usó 23 veces a voluntad; el resto actúa sin decidirlo.
- 141 compras de 43 cartas distintas. El oro final va de 0 a 60: el mercado absorbe lo que se gana.

### Lo que salió mal y se corrigió

| Fallo | Dónde se vio | Arreglo |
|---|---|---|
| El Plano de vetas y otras tres fichas de misión se quedaban en la mochila. En la siguiente, pisar una salida cerraba la misión o tumbaba la partida. Ya pasaba antes de este hito. | 2 de las 8 primeras campañas | Las fichas de misión no salen de su tablero, y los libros guardados se limpian al abrirse |
| El Hueco guardaba para siempre las reliquias de un solo blanco: su utilidad (2,0) nunca llegaba al mínimo (2,4) | Trazas: 6 usos y 33 negativas | El mínimo baja con las rondas: 11 usos y 25 negativas |
| El comprador simulado cambiaba el arma de clase por otra peor | Comparación con y sin oro | Solo compra lo que mejora o llena un hueco |

Una revisión independiente del código encontró diez fallos más. Están corregidos, y los que afectan a reglas tienen su prueba:

| Fallo | Arreglo |
|---|---|
| Quitarse y ponerse un objeto de vida máxima curaba sin coste. Ya pasaba antes. | Ganar vida máxima ya no da vida actual |
| El equipo de clase vendido volvía en la misión siguiente: 25 de oro por pieza, cada vez. Ya pasaba antes. | Lo vendido no vuelve |
| Una orden manipulada podía romper una sala en línea (`unequip` con un espacio inventado) o dejar a un héroe en una casilla ocupada. La primera ya existía. | El motor comprueba espacio y casilla |
| Una reliquia del Hueco podía devolver al tablero el objetivo que se acababa de destruir | Los objetivos no vuelven |
| Una bolsa asignada en el editor a un sarcófago o a restos hundidos daba un objeto roto | Todos sacan de la bolsa como un cofre |
| La copia que daba un cofre seguía a la venta si ya estaba expuesta o era del otro acto | Se descuenta en los dos casos |
| Un objeto de escudo se gastaba sin efecto en postura de furia | Se rechaza antes de gastarlo |
| Una reacción rebajaba una lentitud más fuerte | Queda la mayor |
| Lo comprado a un mercader salía como vendido en el siguiente, y las reliquias de sucesos no tenían su icono | Corregido |

Y la revisión visual del mercado dio con uno más: con cartas de texto largo, el quinto puesto se salía de la página. Ahora la ficha del puesto enseña dos líneas y el texto completo está en la carta que se abre; `e2e/book.spec.ts` lo comprueba con las cinco cartas más largas del Acto I.

## 11. Arte

- **190** cartas con ilustración propia y ninguna en `ART_PENDING`.
- Se encargaron 209 ilustraciones en 27 láminas (`art/items/prompts.json`), más 3 de repetición, con permiso del propietario, y se han integrado **191**: 131 objetos y las dos caras de las 30 reliquias. Las revisó una a una el mismo agente que preparó el encargo, sin una segunda revisión independiente.
- **17 armas, los Polvos del Velo y 4 reliquias** no están pintadas: son modelos de Blender. En las armas, porque el filtro del servicio de imágenes bloqueó tres láminas de arcos, ballestas y armas de fuego. Son más sobrias que las pintadas. Cómo se hacen: `docs/art/objetos-backlog.md` §4.
- En 3D, las 82 armas, escudos y focos del mercado tienen su propia pieza en la mano, con gesto, proyectil y sonido de su familia. Cada uso suena según su tipo, y las reliquias suenan al activarse, en manos del Heraldo y al enmudecer. Lo que queda, con prioridad: [art/objetos-backlog.md](art/objetos-backlog.md).

## 12. Pruebas

| Grupo del encargo | Dónde |
|---|---|
| 1. Datos, identificadores, textos y arte | `catalog.spec.ts`, `i18n.spec.ts` |
| 2. Mercado: oro, semilla, última unidad, existencias, cambio de acto | `economy.spec.ts`, `campaign-book.spec.ts`, `e2e/book.spec.ts` |
| 3. Cofres: probabilidades, sin reposición, relleno, una sola apertura, recarga | `gear.spec.ts`, `economy.spec.ts` |
| 4. Equipo: manos, ✦, cargas, repeticiones, alcance, visión y alturas | `gear.spec.ts`, `equipment.spec.ts`, `bench.spec.ts` |
| 5. Cada efecto: responde, calla si falta su condición, no se usa sin pagar y respeta su límite | `bench.spec.ts` |
| 6. Cada reliquia: dos caras, dueño único, recuperación, portador caído | `bench.spec.ts`, `gear.spec.ts`, `economy.spec.ts`, `campaign-book.spec.ts` |
| 7. IA: usos legales, ahorro, límite por acto, turno entero con todas en juego | `gear.spec.ts`, `bench.spec.ts` |
| 8. Guardado y libros antiguos; autoridad del servidor y reconexión | `economy.spec.ts`, `campaign-book.spec.ts`; `apps/game-server`, `e2e/multiplayer.spec.ts` |
| 9. Revisión visual | `e2e/editor.spec.ts`, `e2e/table.spec.ts`, `e2e/book.spec.ts` y revisión a mano en escritorio y móvil. Capturas: [editor](evidencias/11-editor-campana.jpg), [reliquias](evidencias/12-reliquias-dos-caras.jpg), [mercado](evidencias/13-mercado.jpg) |
| 10. Dos recorridos completos | `campaign-sim.spec.ts` y §13 |
| 11. Lo que ya había | Batería completa del repositorio |
| 12. Pieza, gesto, proyectil y sonido de cada arma | `archetypes.spec.ts`, `effects.spec.ts`; las 59 armas del mercado jugadas en `/dev/animation-lab` ([matriz](art/MATRIZ-ANIMACION.md)) y las 82 piezas miradas en la mano de Kael |

## 13. Recorridos completos

```powershell
pnpm items:campaign 1 16 --trace
```

La salida completa de las 16 campañas está en [objetos/campanas-simuladas.txt](objetos/campanas-simuladas.txt). Dos de ellas:

**Ganada — semilla 14.** 7 de 9 misiones y el final.

1. Pierde *Las Forjas Anegadas*. El Hueco se queda la Cadena de Presa.
2. En *El Santuario Hueco* la lleva Seradyn y la usa dos veces: sobre Maelis (utilidad 2,0, mínimo 1,6) y sobre Sylra (2,0, mínimo 1,4). Cae, y la reliquia calla.
3. El grupo gana ahí la Lámpara del Coro: una cara en cada bando.
4. Pierde *La Bóveda del Relicario*. El Hueco gana la Ascua Cautiva, que en las dos misiones siguientes deja fuera a la Cadena.
5. En *El Último Fuego* Ilvar la usa sobre Sylra y Eldric (utilidad 7,0). El grupo gana.

**Perdida — semilla 3.** 7 de 9 misiones, y cae en *El Último Fuego*.

1. Pierde *El Bosque de Ceniza Fría*. El Hueco se queda el Brasero Volcado, que lleva un grupo entero de arqueros.
2. Lo lleva a cuatro misiones seguidas, con arqueros, carceleros y sabuesos; en todas cae el último del grupo y deja de funcionar.
3. En *El Puente de Raíces* el grupo lo recupera: vuelve a ser el Brasero de la Primera Guardia.
4. Llega al final con 10 de oro y cae.

Estos recorridos los juega el bot con las mismas reglas que el tablero. En el navegador, `e2e/book.spec.ts` juega la cripta de verdad y vuelve al libro.

## 14. Fuentes y datos sin confirmar

- **Todo el contenido es original.** De otros juegos solo se ha usado qué clase de huecos conviene cubrir: tipos, manos, funciones, curva de precios. Ningún nombre, texto, combinación de cifras ni dibujo.
- **Los índices públicos que cita el encargo no se han consultado.** Sus recuentos (139 objetos, 65 y 57 por acto, 27 pares de reliquias) vienen del propio encargo y aquí no se han comprobado. No se suman entre sí: cuentan cosas distintas.
- **Las 39 copias del vídeo** (37 nombres y 2 repetidos), sus **8 familias de botín con 13 copias** y el nombre que no se pudo leer también vienen del encargo. Sirvieron para decidir el tamaño de la primera bolsa. Las reliquias que se veían sin transcribir no se han rellenado con suposiciones.

## 15. Decisiones

| Decisión | Por qué |
|---|---|
| Un solo motor de efectos para los dos bandos | Las reliquias del Hueco no pueden hacer trampa: pasan por el mismo alcance, límites y dados. |
| El texto de reglas se genera | Una carta escrita a mano acaba diciendo otra cosa de la que hace. |
| Cartas en JSON, no en una base de datos | El juego ya lleva su contenido en el repositorio, y así se revisa como el código. |
| Bolsa guardada con la partida | Sin eso, recargar cambiaría lo que sale. |
| El Hueco elige reliquias por lo que se ve | Elegir según las mochilas sería información oculta. |
| Contrapeso solo tras dos derrotas seguidas | Una derrota suelta es parte del juego; ver §10. |
| Interludio con la bolsa del Acto I | El mercado del Acto II aún no ha abierto. |

## 16. Límites conocidos

- La armadura y la ropa no se ven sobre la figura: esperan a que estén aprobadas las figuras definitivas. Los objetos de uso tampoco se ven en la mano, y 7 cartas usan el gesto de un arma pariente.
- Ninguna persona ha dado aún por buenos los modelos, los gestos ni los sonidos.
- El libro de campaña es local: no hay mercado compartido entre navegadores.
- El contenido nuevo se ha medido con bots. Falta jugarlo con personas.
- Al recargar con varios tableros abiertos en el mismo equipo, montar el tablero 3D bloquea la página: 1,5 s con uno, 10 s con dos y 27 s con cuatro. En `main` pasa igual. Por eso, en un equipo cargado, `e2e/multiplayer.spec.ts` no llega a sus 20 s de espera y `e2e/raven-pass.spec.ts` puede pasar de sus 15 minutos: se han dado por buenas sin tocarlas, con 90 s y 40 minutos de margen.
- El 24 de diciembre de 2026, con el equipo bloqueado, cinco pruebas de navegador agotaron su espera porque la imagen dejó de avanzar hasta 90 s. Corrían dos lotes a la vez. El día 25, con un solo lote y el equipo desbloqueado, pasaron las 118 sin ninguna parada, aunque la gráfica llegó a 89 °C. Apunta a la carga o al bloqueo, pero no se ha demostrado la causa: en este equipo, un lote cada vez.
- Una partida de bots no aprovecha todas las cartas: las que piden colocarse o combinarse con otro héroe quedan por debajo de lo que daría una persona.

## 17. Veredicto

**PARTIAL.** Las reglas, el contenido, el mercado, los cofres, las reliquias, la IA, el editor y el guardado están integrados en el juego, y cada carta tiene su ilustración, su pieza en la mano y su sonido. Falta que la armadura y la ropa se vean sobre la figura, y el visto bueno de una persona al arte y al sonido.
