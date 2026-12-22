# Secuencia 5 — La cripta y sus victorias

## `crypt` — La Cripta de las Cenizas

- **1 Id.** `crypt` (escena y misión existentes; texto sin cambios).
- **2 Lugar.** Cripta bajo el camposanto. Mapa `crypt_of_ashes`.
- **3 Propósito.** Clímax. Varkhul no defiende un tesoro: defiende un puesto.
- **4 Entrada.** Tras cualquiera de las cuatro `c1_voice_*`.
- **5 Presentes.** Los cuatro héroes; Varkhul, la guardia vieja, Hernán (guardia hueco número cuarenta y tres), Anselmo (al fondo, fuera del tablero).
- **6 Entorno.** Nichos abiertos desde dentro. Antorchas que nadie enciende. Al fondo, un banco de piedra para dos con un solo hombre sentado en una punta.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Canon | | Los nichos están abiertos desde dentro. |
| 02 | narrador | — | — | Canon | | En el fondo, Varkhul vigila un fuego que ya no es suyo. Fue el mejor de los guardianes. Por eso fue el primero. |

- **9 Emociones.** Reverencia, y luego hierro.
- **10 Cámara.** Lámina de misión. Descubrimiento oculto: la mitad vacía del banco. Dentro del tablero, las voces de [barks.md](../dialogues/barks.md).

**11 Elecciones.** Ninguna aquí. Se puede volver al mapa antes de entrar, y retirarse una vez dentro con todos los que sigan en pie en la escalera **[hay]**.

- **12 Juego.** Misión `crypt`: dos sellos, reja, Varkhul; reloj de 16 rondas.
- **13 Resultados.** Completa, costosa, retirada o derrota.
- **14 Estado.** Resultado de `crypt`.
- **15 Transición.** Victoria → `crypt_won`; derrota → `crypt_lost`; retirada → `c1_retreat`.
- **16 Recursos.** Arte `crypt`. Sonido `amb-cavern`, `mus-varkhul`, voces existentes de Varkhul y guardia hueco.

## `crypt_won` — El primero de los guardianes

- **1 Id.** `crypt_won` (existente; texto sin cambios).
- **2 Lugar.** Trono Ceniciento.
- **3 Propósito.** Convertir al jefe en persona y abrir el Volumen.
- **4 Entrada.** Victoria de los héroes en `crypt`.
- **5 Presentes.** Varkhul, los cuatro héroes.
- **6 Entorno.** La ceniza cae despacio, como nieve. El banco, entero.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Canon | | Varkhul cae de rodillas, y por un momento vuelve a ser un hombre cansado que vigila un fuego. |
| 02 | narrador | — | — | Canon; la cita, sin imitar la voz | | «No he sido el único», dice. Y señala las calderas, el lago y el bosque. |

- **9 Emociones.** Triunfo que se convierte en pésame.
- **10 Cámara.** Panorama. La luz ámbar pasa del rey al hueco de su lado.

**11 Elecciones.** Ninguna.

- **12 Juego.** 25 de oro por héroe, 1 XP para todos, héroes y Hueco **[hay]**.
- **13 Resultados.** El grado y el plan reparten lo que sigue.
- **14 Estado.** Crónica: «La Cripta de las Cenizas queda en silencio. Las campanas de Brasal no han vuelto a sonar.»
- **15 Transición.** → `c1_won_full` o `c1_won_costly`, y de ahí al plan elegido.
- **16 Recursos.** Arte `won`. Sonido `mus-varkhul` (final), `sfx-ash-fall`. Voz grabada.

## `c1_won_full` — Lo que dice un rey

- **1 Id.** `c1_won_full`
- **2 Lugar.** Trono Ceniciento.
- **3 Propósito.** Premiar una victoria limpia con información, no con oro.
- **4 Entrada.** Victoria completa: nadie derribado al acabar y 13 rondas o menos **[hay]**.
- **5 Presentes.** Varkhul, los cuatro héroes.
- **6 Entorno.** Igual. Queda tiempo para que hable.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | varkhul | De rodillas, yelmo fuera · un viejo | D | Rey sin fuerza. Pausas largas |  | El primero que mandaron era un crío. Llevaba las botas de otro. Le dije que siguiera, que al fondo haría más calor. |
| 02 | maelis | Se arrodilla a su altura | I | | | ¿Cómo se llamaba? |
| 03 | varkhul | | D | Sonríe al acordarse | | Ilvar. Ha guardado lo que yo no supe. Si todavía os oye, no le habléis de mí. |
| 04 | varkhul | Mira a los cuatro | D | Extrañeza | | Cuatro. Siempre mandaban uno. |

- **9 Emociones.** Respeto.
- **10 Cámara.** Primer plano de un rostro que hasta ahora solo se vio con yelmo.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** `ilvar_name`.
- **15 Transición.** Según el plan. → `c1_won_relief`, `c1_won_seal`, `c1_won_truth` o `c1_won_steel`
- **16 Recursos.** Arte `won`, retrato `who-varkhul`. Sonido `amb-cavern`, `mus-vigil`.

## `c1_won_costly` — La campana

- **1 Id.** `c1_won_costly`
- **2 Lugar.** Cripta; torre.
- **3 Propósito.** Ganar tarde se paga en otra parte.
- **4 Entrada.** Victoria con algún héroe derribado o en la ronda 14 o posterior **[hay]**.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** El techo cruje. La soga, al fondo de la cripta, se tensa sola por última vez.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | !rope_cut | Al caer él, la soga da un tirón que no era para llamar a nadie. |
| 02 | narrador | — | — | | rope_cut | Al caer él, tiembla la piedra entera, y arriba la torre tiembla con ella. |
| 03 | narrador | — | — | Seco | | En la torre, la campana se raja de arriba abajo. Se oye en todo el valle, una sola vez, y suena a plato roto. |
| 04 | kael | Se apoya en el escudo | I | | | Contadme los que faltan. |
| 05 | maelis | Los mira uno a uno | D | Agotada | | No falta nadie. Todavía no me lo creo. |

- **9 Emociones.** Vivos por poco.
- **10 Cámara.** Corte de la cripta a la torre sin texto intermedio. La grieta baja por la página.

**11 Elecciones.** Ninguna.

- **12 Juego.** Herida 1 a un héroe al azar para la siguiente misión.
- **13 Resultados.** Único.
- **14 Estado.** `bell_cracked`: en el Interludio nadie podrá avisar.
- **15 Transición.** Según el plan. → `c1_won_relief`, `c1_won_seal`, `c1_won_truth` o `c1_won_steel`
- **16 Recursos.** Arte `won`, `c1-tower` (grieta). Sonido `sfx-bell-crack`.

## `c1_won_relief` — ¿Quién va?

- **1 Id.** `c1_won_relief`
- **2 Lugar.** Trono Ceniciento.
- **3 Propósito.** Cumplir el rito y dejar a los héroes en deuda sin que lo noten del todo.
- **4 Entrada.** Victoria con `plan_relief`.
- **5 Presentes.** Varkhul, guardias huecos, los cuatro héroes; Candela en la verja.
- **6 Entorno.** Los guardias que quedan forman en dos filas. Han dejado las armas en el suelo, alineadas.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | varkhul | Se pone en pie; le cuesta | D | Oficio antiguo, sin emoción | | ¿Quién va? |
| 02 | maelis | De frente | I | Le tiembla una sílaba | | El relevo. |
| 03 | varkhul | | D | | | ¿Qué traes? |
| 04 | maelis | | I | | | Mi nombre. |
| 05 | narrador | — | — | Silencio largo antes | | Ahora le toca a él. No lo dice. Trescientos once inviernos esperando decir que no, y no lo dice. |
| 06 | varkhul | La mano en el respaldo vacío | D | Muy bajo | | Pues déjalo en la puerta y pasa. |
| 07 | narrador | — | — | | | Se aparta. Detrás de él, los guardias se acuestan en sus nichos de uno en uno, y el último tira de la losa como quien se tapa. |
| 08 | sylra | Mira el banco | D | Práctica, inquieta | | Muy bonito. ¿Y ahora quién está de guardia? |
| 09 | narrador | — | — | | | Nadie contesta. El sitio del banco está tibio. |
| 10 | candela | En la verja, a la vuelta | D | Lo pregunta sin mirarlos | | ¿Dijo algo Hernán? |
| 11 | kael | | I | | | Cerró él la losa. |
| 12 | aldous | Se frota las manos limpias | I | | party:aldous | Cuarenta y tres camas. Y es la primera vez que me voy de una sala con todos dormidos. |

- **9 Emociones.** La escena más hermosa del capítulo y la más peligrosa.
- **10 Cámara.** Simetría absoluta. En la 07 las luces de los nichos se apagan de dos en dos. En la 09, plano fijo del banco: tres segundos.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** La guardia vieja descansa. La puerta tiene relevo sobre el papel.
- **14 Estado.** `watch_owed`: la palabra está dada. El Hueco la tiene.
- **15 Transición.** → `c1_anselmo`, `c1_noa_lamp` o `c1_dawn`
- **16 Recursos.** Arte `c1-relief`, retratos `who-varkhul`, `who-candela`. Sonido `mus-vigil` (completa), `sfx-slab-close`.

## `c1_won_seal` — Cuarenta pasos de mecha

- **1 Id.** `c1_won_seal`
- **2 Lugar.** Camposanto. Antes del alba.
- **3 Propósito.** Que la solución práctica tenga cara.
- **4 Entrada.** Victoria con `plan_seal`.
- **5 Presentes.** Jimena, Lope, los cuatro héroes; Bastián si Noa falta.
- **6 Entorno.** Tres barriles en la escalera. Nieve limpia alrededor, por primera vez.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | jimena | Mecha en la mano | D | | | ¿Queda alguien? |
| 02 | kael | Tarda demasiado | I | | | Nadie que pueda subir. |
| 03 | jimena | Lo mira. Enciende | D | | | No te he preguntado eso. |
| 04 | narrador | — | — | Sin música | | La escalera se cierra como una boca. Después no hay eco. |
| 05 | lope | Llega de la plaza cuando ya se ha posado el polvo, las botas sin atar | I |  | went_tower | ¿Y mi abuelo? |
| 06 | jimena | Se quita el pañuelo; no lo mira | D | | went_tower | Chico. Tu abuelo no… |
| 07 | lope |  | I | Que conste | went_tower+!rope_cut | Estaba tirando. Hace un rato estaba tirando. |
| 07b | lope |  | I | Que conste | went_tower+rope_cut | Tenía la soga. Se la tirasteis vosotros. Todavía la tenía. |
| 08 | bastian | De pie ante el derrumbe; le han devuelto el abrigo | D | Correcto, vacío | noa_missing | Lo entiendo. Era lo sensato. |
| 09 | narrador | — | — | | | A media mañana, en la plaza, la nieve ha empezado a cuajar. |

- **9 Emociones.** Alivio que se agria en tres frases.
- **10 Cámara.** Panorama horizontal; la explosión no se ve, se ve la nieve caer de los árboles. Última imagen: copos que no se derriten.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Brasal está a salvo y se enfría.
- **14 Estado.** `crypt_sealed`: el calor buscará otra salida en las Forjas.
- **15 Transición.** → `c1_dawn`
- **16 Recursos.** Arte `c1-sealed`, retratos `who-jimena`, `who-lope`, `who-bastian`. Sonido `sfx-fuse`, `sfx-collapse`, `amb-snow`.

## `c1_won_truth` — Los que estaban arriba

- **1 Id.** `c1_won_truth`
- **2 Lugar.** Verja del camposanto. Alba.
- **3 Propósito.** Subir y encontrar a alguien esperando. Es la primera vez en trescientos años.
- **4 Entrada.** Victoria con `plan_truth`.
- **5 Presentes.** Vecinos, Candela, Bastián, Garrán, los cuatro héroes; Noa si está a salvo.
- **6 Entorno.** Los faroles, casi consumidos. La gente, sentada en las sillas que trajo, dándole la mano a quien le ha tocado al lado.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | No se ha ido nadie. |
| 02 | garran | Con una manta de más | D |  |  | Salen los mismos que bajaron. Lo llevaba apuntado. |
| 03 | candela | Afónica | D | | | Los hemos dicho todos. Cuarenta y tres. Al doce no lo conocía nadie, así que lo hemos dicho dos veces. |
| 04 | noa | Sentada en el último escalón, dándole la espalda a su padre | I | | noa_safe | Me ha pedido perdón. Le he dicho que haga cola. |
| 05 | bastian | De pie, sin sitio donde sentarse | D |  | !noa_missing | He dejado la cadena encima de la mesa. No la ha cogido nadie. |
| 05b | bastian | Mira la escalera, no a ellos | D | Muy bajo | noa_missing | Son cuatro. Los he contado tres veces, por si me equivocaba. |
| 06 | narrador | — | — | Dos segundos de humor seco |  | Antes de que acabe de salir el sol hay ya tres concejos distintos y una pelea. Brasal lleva ochenta años de retraso en discutir. |

- **9 Emociones.** Comunidad. También el principio de un lío.
- **10 Cámara.** Se sale de la escalera con la cámara a la altura del héroe: primero pies, luego sillas, luego caras.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Brasal sabe. Ya no manda nadie.
- **14 Estado.** Sin cambios: el pueblo ya lo sabe.
- **15 Transición.** → `c1_anselmo` (sin la ficha de la torre no había nada que contar)
- **16 Recursos.** Arte `c1-lanterns` (alba), retratos `who-garran`, `who-candela`, `who-noa`, `who-bastian`. Sonido `amb-crowd-low`, `mus-vigil` (clara).

## `c1_won_steel` — El puesto vacío

- **1 Id.** `c1_won_steel`
- **2 Lugar.** Trono Ceniciento.
- **3 Propósito.** Que resolverlo a golpes funcione, y deje una silla libre.
- **4 Entrada.** Victoria con `plan_steel`.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** Armaduras en el suelo, cada una con su ficha de plomo al hombro.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Donde estaba el rey hay un banco. Es demasiado ancho para una persona. |
| 02 | sylra | Limpia una flecha | I | | | Ya está. Se acabó. ¿Por qué no parece que se haya acabado? |
| 03 | eldric | Recoge una ficha del suelo, luego otra | D | | | Porque todos llevan número. Este era el diecisiete. Este, el treinta. Alguien los contaba. |
| 04 | kael | Ante una armadura más nueva que las otras | I | Plano | | Cuarenta y tres. |
| 05 | narrador | — | — |  |  | Al salir, los cuatro evitáis dar la espalda al banco. |

- **9 Emociones.** Eficacia y mal cuerpo.
- **10 Cámara.** La cámara se queda cuando los héroes se van. El banco. Un poco de ceniza se asienta en una de las dos plazas, no en la otra.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** La puerta no la guarda nadie.
- **14 Estado.** `post_empty`: el Hueco gana un sitio en el Final.
- **15 Transición.** → `c1_anselmo`, `c1_noa_lamp` o `c1_dawn`
- **16 Recursos.** Arte `c1-threshold` (interior, banco). Sonido `amb-cavern`, `sfx-lead-roll`.

## `c1_anselmo` — El que tocaba

- **1 Id.** `c1_anselmo`
- **2 Lugar.** Hueco de la torre, por abajo; después, camposanto.
- **3 Propósito.** Cerrar el primer misterio con una persona.
- **4 Entrada.** Victoria, `went_tower`, y la cripta no se ha sellado.
- **5 Presentes.** Anselmo, Lope, los cuatro héroes.
- **6 Entorno.** Un pozo redondo, alto como la torre al revés. Un hombre de ceniza de cara a la pared, con la soga atada a las muñecas. En la pared, una partida de tres en raya a lápiz, muy borrosa.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | !rope_cut | Sigue tirando. Despacio, sin fuerza. Como quien ya no espera, pero tiene costumbre. |
| 02 | narrador | — | — | | rope_cut | La soga cortada le ha caído encima. La ha recogido y la ha enrollado bien, y espera con ella en los brazos. |
| 03 | maelis | Le pone la mano en el hombro | I | | | Anselmo. Ya hemos venido. |
| 04 | narrador | — | — | Muy despacio | | Se le aflojan las manos. Se vuelve. Mira detrás de vosotros, por si venía alguien más bajito. |
| 05 | narrador | — | — | Elipsis | | Lo enterráis esa misma mañana. |
| 06 | narrador | — | — | | coffin_carried | En su ataúd. Lope había sacado ya las piedras y las había puesto en fila, por tamaños. |
| 07 | lope | Gorra en la mano | I | Entero | !rope_cut | Pesa distinto que la otra vez. Eso es que es él. |
| 08 | lope | Gorra puesta, mirando a otro lado | I | | rope_cut | No me habléis. Que conste que he venido por él. |
| 09 | narrador | — | — | Final suave |  | Esa tarde, a las siete, Lope subirá a la torre, esperará un rato y bajará. |
| 10 | orsen | El sombrero contra el pecho | D | Sin voz grande, por una vez | party:orsen | Descansa, compañero. Ya se ha oído. |

- **9 Emociones.** Duelo pequeño y concreto. Aquí es donde el capítulo debe hacer llorar, si lo hace en algún sitio.
- **10 Cámara.** Página vertical, reflejo de `c1_tower` invertida. Tras la 05, corte a exterior con sol bajo.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único, con variantes.
- **14 Estado.** `anselmo_buried`.
- **15 Transición.** → `c1_noa_lamp` o `c1_dawn`
- **16 Recursos.** Arte `c1-anselmo`, `c1-burial`, retratos `who-anselmo`, `who-lope`. Sonido `sfx-rope-slack`, `amb-graveyard`, `mus-home`.

## `c1_noa_lamp` — Un candil encendido

- **1 Id.** `c1_noa_lamp`
- **2 Lugar.** Galería ciega detrás del trono.
- **3 Propósito.** Dejar una misión de rescate abierta y con esperanza.
- **4 Entrada.** Victoria, `noa_missing`, cripta sin sellar.
- **5 Presentes.** Los cuatro héroes; Bastián; Migas si vive.
- **6 Entorno.** Un tabique roto desde el lado de la mina. En el suelo, un candil de lamparera, limpio y con aceite.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | El candil está en mitad del paso, para que se vea. Sigue encendido. |
| 02 | sylra | En cuclillas | I | Lee | | Dos personas. Una arrastra los pies. La otra se para a esperarla cada poco. Van hacia abajo, no tienen prisa. Nadie las lleva. |
| 03 | narrador | — | — | | migas_alive | Migas huele el candil, os mira y echa a andar por la galería. En el borde de la luz se vuelve, por si os decidís. |
| 04 | kael | Mide el derrumbe siguiente | D | | | No se pasa. Habrá otra entrada. |
| 05 | bastian | El candil entre las manos | D | Casi alegre, y asusta | | Lo ha dejado encendido. Nunca deja uno encendido si no piensa volver. |

- **9 Emociones.** Esperanza que duele.
- **10 Cámara.** Un único punto de luz a la derecha; el resto, galería.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** `noa_trail`: la pista reaparece en el pozo de Vallegrís.
- **15 Transición.** → `c1_dawn`
- **16 Recursos.** Arte `c1-lamp`, retrato `who-bastian`. Sonido `amb-cavern`, `sfx-lamp`.

## `c1_dawn` — Hace fresco

- **1 Id.** `c1_dawn`
- **2 Lugar.** Brasal. Mañana.
- **3 Propósito.** Epílogo de victoria. El mundo sigue, un grado más frío.
- **4 Entrada.** Cierre de cualquier victoria.
- **5 Presentes.** Vecinos, los cuatro héroes.
- **6 Entorno.** Mercado montándose. La fuente humea menos. Una mujer apoya la palma en su escalón, como todos los días, y la retira.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Sereno | !town_knows | Brasal ha dormido. Es lo que se quería. |
| 01b | narrador | — | — | Sereno | town_knows | Brasal no ha dormido. Hacía mucho que no lo elegía. |
| 02 | narrador | — | — | | | Una mujer pone la mano en su escalón antes de sentarse, como todas las mañanas. «Hace fresco», dice. Se sienta igual. |
| 03 | narrador | — | — |  | bell_cracked | La campana tiene una raja que se ve desde la plaza. La gente pasa por debajo más deprisa. |
| 04 | eldric | Contempla la fuente | D | | | Un guardián en la puerta. Señaló tres sitios. Alguien daba aire a ese fuego, alguien le llevaba la cuenta y alguien le daba de comer. |
| 05 | sylra | Se ajusta la bota | I | | | ¿Y cuánto aguanta un fuego sin nadie que haga nada de eso? |
| 06 | narrador | — | — | Cierre | | De las calderas llega un golpe. Luego, otro. Contáis hasta siete. |

- **9 Emociones.** Paz breve. La cuenta de siete debe sentirse en el estómago.
- **10 Cámara.** Panorama claro. En la 06, siete vibraciones casi imperceptibles del papel.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Fin de la rama de victoria.
- **14 Estado.** Sin cambios.
- **15 Transición.** La luz baja hasta la hoguera. → `night_watch`
- **16 Recursos.** Arte `c1-square` (mañana). Sonido `amb-square`, `sfx-hammer-seven`.
