# Secuencia 6 — El humo (derrotas y retirada)

Perder la cripta no repite nada: abre una noche que quien gana no ve.

## `crypt_lost` — La puerta abierta

- **1 Id.** `crypt_lost` (existente; texto sin cambios).
- **2 Lugar.** Escalera del cementerio.
- **3 Propósito.** La derrota tiene lógica: un guardián no persigue.
- **4 Entrada.** Victoria del Hueco en `crypt`.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** Humo que sube los peldaños uno a uno, sin prisa, como si los contara.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Canon | | Varkhul no os persigue. No le hace falta. |
| 02 | narrador | — | — | Canon | | Cuando miráis atrás, el humo de la cripta ya llega a las primeras casas. |

- **9 Emociones.** Vergüenza, y enseguida prisa.
- **10 Cámara.** Panorama existente; el humo cruza el lomo del libro.

**11 Elecciones.** Ninguna.

- **12 Juego.** 1 XP para todos, sin oro **[hay]**.
- **13 Resultados.** El plan reparte lo que sigue.
- **14 Estado.** Crónica: «El humo de la cripta ha entrado en Brasal. Se han cerrado las tres calles más cercanas al cementerio.»
- **15 Transición.** → `c1_lost_seal`, `c1_lost_relief` o `c1_streets`
- **16 Recursos.** Arte `lost`. Sonido `sfx-smoke`, `mus-ash`. Voz grabada.

## `c1_retreat` — No se persigue a quien se va

- **1 Id.** `c1_retreat`
- **2 Lugar.** Puerta de la cripta.
- **3 Propósito.** Que retirarse a tiempo sea una decisión, no un botón de repetir.
- **4 Entrada.** Retirada por la escalera, desde dentro de `crypt`. Cuenta como victoria del Hueco.
- **5 Presentes.** Varkhul, los cuatro héroes.
- **6 Entorno.** Los guardias se detienen en el umbral, los pies justo en la línea.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Al cruzar la puerta, dejan de golpear. Uno se queda con la espada en alto, sin saber qué hacer con ella. |
| 02 | varkhul | De pie, al fondo | D | Rey; casi aprobador | | Bien. El que sabe irse, puede volver. |
| 03 | kael | Camina de espaldas, el último | I | | | Volveremos con más. |
| 04 | varkhul | Se sienta en su mitad del banco | D | | | Con más, no. Con uno que se quede. |
| 05 | narrador | — | — | | | La puerta no se cierra. El humo sale detrás de vosotros, al paso. |

- **9 Emociones.** Respeto del enemigo, que sabe a poco.
- **10 Cámara.** Plano desde fuera hacia dentro: puerta, fila, banco.

**11 Elecciones.** Ninguna.

- **12 Juego.** Sin heridas adicionales. El encuentro `c1_e4` empieza con dos guardias menos.
- **13 Resultados.** Único.
- **14 Estado.** `crypt_retreat`.
- **15 Transición.** Igual que la derrota. → `c1_lost_seal`, `c1_lost_relief` o `c1_streets`
- **16 Recursos.** Arte `c1-threshold`, retrato `who-varkhul`. Sonido `amb-cavern`, `sfx-smoke`.

## `c1_lost_relief` — La palabra dada

- **1 Id.** `c1_lost_relief`
- **2 Lugar.** Verja del camposanto.
- **3 Propósito.** Haber dicho «el relevo» y haberse ido.
- **4 Entrada.** Derrota o retirada con `plan_relief`.
- **5 Presentes.** Candela, los cuatro héroes.
- **6 Entorno.** Candela con la vela sin estrenar, ahora encendida. El humo le llega a las rodillas.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | candela | Los mira contar cabezas | D |  |  | Esta noche alguien iba a bajar a relevarlos. Me lo dijisteis. |
| 02 | maelis | Sin aire | I | | | Sí. |
| 03 | candela | | D | Sin reproche; es peor | | Y habéis subido los cuatro. |
| 04 | narrador | — | — | | | Se coloca bien el velo. Comprueba que lleva cerillas. |
| 05 | maelis | La agarra de la muñeca | I | | | Candela, no. |
| 06 | candela | Le abre los dedos uno por uno | D | Tranquila | | Hija, que alguien lo ha prometido. Y a mí me esperan. Lo tengo todo cantado. |
| 06b | candela | Ya de espaldas | D | Práctica; se le nota ahí |  | El niño está con Garrán. No le digáis que he bajado. Decidle que he ido a encenderlas. |
| 07 | narrador | — | — | Dejar el silencio | | Baja despacio, por la derecha, agarrándose a la pared como en casa. La luz tarda mucho en dejar de verse. |

- **9 Emociones.** Nadie tiene fuerzas para impedirlo, y lo recordarán.
- **10 Cámara.** Plano fijo de la escalera. La vela baja por la página como un punto.

**11 Elecciones.** Ninguna. (Que no la haya es el sentido de la escena.)

- **12 Juego.** Ninguno.
- **13 Resultados.** Candela baja. Reaparece en I-2, entre los penitentes, y en el Final.
- **14 Estado.** `oath_broken`, `candela_gone`.
- **15 Transición.** Gritos en la calle Cereros. → `c1_streets`
- **16 Recursos.** Arte `c1-candela-descends`, retrato `who-candela`. Sonido `sfx-match`, `mus-vigil` (rota).

## `c1_lost_seal` — La mecha corta

- **1 Id.** `c1_lost_seal`
- **2 Lugar.** Escalera del cementerio.
- **3 Propósito.** Salvar el pueblo a costa de quienes dieron los medios.
- **4 Entrada.** Derrota o retirada con `plan_seal`.
- **5 Presentes.** Jimena, los cuatro héroes; Lope si se le conoció.
- **6 Entorno.** Humo en las primeras casas. Los barriles puestos. La mecha, de cuarenta pasos, ya no sirve: hay algo en el paso veinte.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | jimena | Corta la mecha con los dientes | D | | | Fuera de aquí. |
| 02 | kael | | I | | | Eso son diez pasos. |
| 03 | jimena | | D | Casi de buen humor | | Ocho. Corro mejor de lo que parezco. |
| 04 | narrador | — | — | | | Corre bien. No tanto. |
| 05 | narrador | — | — | Sonido apagado, como con agua en los oídos | | La encontráis sentada contra una cruz, entera, sacudiendo la cabeza. Os ve mover la boca y os dice que habléis más alto. |
| 06 | jimena | Grita sin saberlo | D | Demasiado alto | | ¡¿Y EL SIETE?! |
| 07 | narrador | — | — | | | La galería se ha ido con la escalera. Nadie se lo dice. Lo lee en vuestras caras. |
| 08 | lope | En una ventana de la plaza, lejos | I |  | went_tower+!rope_cut | Ya no tira. |
| 08b | lope | En una ventana de la plaza, lejos | I |  | went_tower+rope_cut | Ahora ya no hay por dónde contestarle. |

- **9 Emociones.** Victoria amarga dentro de una derrota.
- **10 Cámara.** Tras la explosión, un segundo de página en blanco. Vuelve el dibujo sin color.

**11 Elecciones.** Ninguna.

- **12 Juego.** No hay evacuación: el humo se detiene en las tres calles.
- **13 Resultados.** Jimena, sorda. Los del Siete, sin trabajo. Brasal, a salvo por ahora.
- **14 Estado.** `crypt_sealed`, `seven_lost`.
- **15 Transición.** → `c1_smoke`
- **16 Recursos.** Arte `c1-sealed` (variante humo), retratos `who-jimena`, `who-lope`. Sonido `sfx-fuse`, `sfx-collapse`, `sfx-tinnitus`.

## `c1_streets` — Las tres calles

- **1 Id.** `c1_streets`
- **2 Lugar.** Calles Cereros, Pozo Tibio y Sin Salida.
- **3 Propósito.** Encuentro de derrota. Ya no se trata de ganar, sino de cuántos.
- **4 Entrada.** Derrota o retirada sin sellar.
- **5 Presentes.** Garrán con el carro, los cuatro héroes, vecinos.
- **6 Entorno.** Humo a la altura de la cintura. Golpes dentro de las casas. Huecos que recorren la calle llamando a las puertas con los nudillos. Un carro de mercado, dos mulas que no quieren.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | garran | Al pescante, trapo en la boca | D | Órdenes | | El carro cabe por una. Subo por aquí, recojo y salgo por la Mayor. No doy dos vueltas. |
| 02 | narrador | — | — | Extrañeza | | Los huecos no rompen puertas. Llaman. Y esperan a que les abran. |
| 03 | garran | Mira los faroles en fila | D | Alivio que disimula | town_knows | Están saliendo solos. Con las sillas a cuestas, mira tú. Solo hay que abrirles paso. |
| 04 | garran | Señala puertas que ya se abren | D | | streets_saved+!town_knows | A vosotros os abren. Se acuerdan de anoche. Aprovechadlo. |
| 05 | maelis | | I | | | ¿Quién va primero? |
| 06 | garran | | D | Dura, porque le toca | | En Cereros hay viejos. En Pozo Tibio hay críos y están los del Siete. Elige tú, que a mí luego me tienen que comprar. |
| 06b | garran | Señala la calle Mayor con la barbilla | D |  |  | El nieto de Anselmo ya está en la Mayor, contando mantas. Lo he mandado yo, que así no vuelve. |
| 07 | kerra | Se arremanga | I | | party:kerra | Id tirando. Yo vuelvo a por el que se deje las botas. |
| 08 | jarek | Ya corriendo | I | De lejos | party:jarek | ¡Aviso en Sin Salida y vuelvo! ¡Esta vez lo entrego! |
| 08b | aldous | Remangándose | I | Exacto | party:aldous+party:maelis | Primero el que no grita. |
| 08c | maelis | Ya en marcha | I |  | party:aldous+party:maelis | Primero el que está solo. |

- **9 Emociones.** Eficiencia desesperada.
- **10 Cámara.** Encuentro; plano cenital con las tres calles y el humo avanzando. Al enfocar una opción se oyen las voces de esa calle.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| cereros | Empezar por Cereros: los viejos, la Vela | | grupo | Se salvan la cerería y sus medicinas |
| pozo | Empezar por Pozo Tibio: los niños, los del Siete | | grupo | Los mineros no lo olvidan |

- **12 Juego.** Lanza `c1_e4` (escolta del carro). Con `town_knows` o `streets_saved`, reloj +2 rondas **[falta]**.
- **13 Resultados.** Completa, parcial o derrota.
- **14 Estado.** `saved_cereros` o `saved_pozo`.
- **15 Transición.** El carro arranca. → `c1_e4`
- **16 Recursos.** Arte `c1-streets`, retrato `who-garran`. Sonido `amb-smoke-street`, `sfx-knuckles`, `mus-ash`.

## `c1_streets_won` — Pasa lista el que puede

- **1 Id.** `c1_streets_won`
- **2 Lugar.** Calle Mayor.
- **3 Propósito.** Una derrota de la que se puede estar orgulloso.
- **4 Entrada.** `c1_e4` con victoria completa. Sin grados, cualquier victoria.
- **5 Presentes.** Garrán, los cuatro héroes, vecinos.
- **6 Entorno.** Mantas, tosidos, un gallo en una jaula. Al fondo, tres calles sin luz.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | garran | Lista en mano, monóculo tiznado | D | | | Sesenta y uno. Eran sesenta y uno. No me lo creo ni yo, lo cuento otra vez. |
| 02 | narrador | — | — | | | Lo cuenta otra vez. Siguen siendo sesenta y uno. |
| 03 | sylra | Se sienta en el bordillo | I | | | Hemos perdido. |
| 04 | garran | Le echa una manta por encima, sin delicadeza | D | | | Ya. Cuando quieras te enseño lo que es perder. Come algo. |

- **9 Emociones.** Alivio de los que han perdido otra cosa.
- **10 Cámara.** Panorama de la calle Mayor, gente en primer término. Sin épica.

**11 Elecciones.** Ninguna.

- **12 Juego.** Oro 50: los vecinos hacen una colecta.
- **13 Resultados.** Completa.
- **14 Estado.** Sin cambios nuevos.
- **15 Transición.** → `c1_smoke`
- **16 Recursos.** Arte `c1-streets` (alba), retrato `who-garran`. Sonido `amb-crowd-low`, `mus-home`.

## `c1_streets_partial` — La otra calle

- **1 Id.** `c1_streets_partial`
- **2 Lugar.** Calle Mayor.
- **3 Propósito.** Que la elección de por dónde empezar tenga rostro.
- **4 Entrada.** `c1_e4` con éxito parcial **[falta]**.
- **5 Presentes.** Garrán, los cuatro héroes, vecinos.
- **6 Entorno.** Medio carro lleno. Una mujer mira hacia el humo con dos abrigos en la mano.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | garran | No mira la lista | D | | | Cuarenta y ocho. De sesenta y uno. |
| 02 | narrador | — | — | | saved_cereros | Los de Cereros están todos. En Pozo Tibio, las últimas casas no contestaron. |
| 03 | narrador | — | — | | saved_pozo | Los de Pozo Tibio están todos. En Cereros, alguien había dejado las velas encendidas para que se viera dónde ir. |
| 04 | maelis | | I | | | ¿Han salido por otro lado? |
| 05 | garran | Dobla el papel en cuatro | D | | | Han abierto. Llamaron a la puerta con educación, y abrieron. |

- **9 Emociones.** El número que falta pesa más que el que hay.
- **10 Cámara.** Los dos abrigos, en primer término y enfocados.

**11 Elecciones.** Ninguna.

- **12 Juego.** Herida 1 a un héroe al azar.
- **13 Resultados.** Parcial.
- **14 Estado.** `streets_partial`: trece vecinos bajan con los huecos; aparecen en I-2.
- **15 Transición.** → `c1_smoke`
- **16 Recursos.** Arte `c1-streets`, retrato `who-garran`. Sonido `amb-crowd-low`.

## `c1_streets_lost` — Abrieron

- **1 Id.** `c1_streets_lost`
- **2 Lugar.** Esquina de la calle Mayor.
- **3 Propósito.** El peor resultado del capítulo. Sigue habiendo un mañana.
- **4 Entrada.** `c1_e4` perdido.
- **5 Presentes.** Garrán, los cuatro héroes; una fila de vecinos.
- **6 Entorno.** El carro, volcado. Una fila ordenada de gente con ropa de dormir camina hacia el cementerio. Nadie la empuja. Se ceden el paso.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Muy sobrio | | No corren. No gritan. Una mujer vuelve a casa a cerrar con llave, y se pone otra vez en la fila. |
| 02 | kael | Intenta sujetar a un hombre, que le da las gracias y se suelta | I | | | ¡Alto! ¡Quietos! ¡Mirad dónde vais! |
| 03 | narrador | — | — | | | El hombre os sonríe. «Dicen que hay sitio», contesta. |
| 04 | garran | Bajo el carro volcado, una pierna mal | D | Sin fuerza | | Dejad de mirarlos. Cerrad la Mayor. Tablas, puertas, lo que haya. Mañana lloro. |

- **9 Emociones.** Horror doméstico.
- **10 Cámara.** Doble página, la fila de derecha a izquierda, contra el sentido de lectura.

**11 Elecciones.** Ninguna.

- **12 Juego.** Herida 1 a todos.
- **13 Resultados.** Derrota. El mercado abre al día siguiente con la mitad de los puestos.
- **14 Estado.** `streets_lost`.
- **15 Transición.** → `c1_smoke`
- **16 Recursos.** Arte `c1-queue`, retrato `who-garran`. Sonido `sfx-slippers`, `mus-ash` (sola).

## `c1_smoke` — Al otro lado de las tablas

- **1 Id.** `c1_smoke`
- **2 Lugar.** Barricada de la calle Mayor. Mañana.
- **3 Propósito.** Epílogo de derrota. Queda pueblo, queda gente y queda trabajo.
- **4 Entrada.** Cierre de cualquier derrota.
- **5 Presentes.** Bastián, los cuatro héroes; Noa si está a salvo.
- **6 Entorno.** Puertas y mesas clavadas de lado a lado. Tras ellas, humo quieto. Aquí la nieve se funde más que nunca: hace calor. Con `crypt_sealed`, al revés: humo ya frío, casas vacías y la primera nieve entera sobre las tablas.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Sobrio | | Han clavado la mesa de la Casa del Fuero en mitad de la calle. Con sus siete platos de ancho, tapa bastante. |
| 02 | bastian | En mangas de camisa, clavos en la boca | D | Por fin útil | !fuero_fallen | He abierto la Casa. Caben setenta, si nadie es exigente con las sillas. |
| 03 | bastian | En mangas de camisa, clava sin que nadie se lo mande | D | | fuero_fallen | No me han dicho que ayude. Tampoco que no. |
| 04 | noa | Reparte candiles | I |  | noa_safe+!crypt_sealed | Uno por casa. Y si llaman a la puerta con los nudillos, no se abre. Se les dice «hoy no». |
| 04b | noa | Reparte candiles | I |  | noa_safe+crypt_sealed | Uno por casa. Que hoy el suelo no va a dar luz ni calor. |
| 05 | narrador | — | — | | noa_missing | En la barricada hay un abrigo de mujer colgado de un clavo, por la parte de fuera. Por si vuelve y tiene frío. |
| 06 | eldric | Contempla el humo | D |  |  | Ese guarda la puerta. Pero una puerta no calienta a nadie. Alguien le da aire a ese fuego. Alguien le lleva la cuenta. Alguien le da de comer. |
| 07 | sylra | | I | | | Entonces se empieza por ahí. |
| 08 | narrador | — | — | Cierre | | De las calderas llega un golpe. Luego, otro. Contáis hasta siete. |

- **9 Emociones.** Dignidad cansada. El plan sale de haber perdido, no a pesar de ello.
- **10 Cámara.** Mismo encuadre que `c1_dawn`, con la barricada donde estaba el mercado.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Fin de la rama de derrota.
- **14 Estado.** Sin cambios.
- **15 Transición.** → `night_watch`
- **16 Recursos.** Arte `c1-barricade`, retratos `who-bastian`, `who-noa`. Sonido `amb-hammering`, `sfx-hammer-seven`.
