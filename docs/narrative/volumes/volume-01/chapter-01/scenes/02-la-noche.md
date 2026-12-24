# Secuencia 2 — La noche del toque

De la puerta de Brasal al amanecer siguiente.

## `c1_gate` — La pregunta

- **1 Id.** `c1_gate`
- **2 Lugar.** Plaza del Fuero, Brasal. Anochecer o noche.
- **3 Propósito.** Enseñar el silencio de Brasal. Nadie amenaza: dejan de hacer ruido.
- **4 Entrada.** Desde `c1_oda`, `c1_ridge_still`, `c1_ridge_won` o `c1_ridge_lost`.
- **5 Presentes.** Los cuatro héroes, el portero, vecinos, Lope, Bastián.
- **6 Entorno.** Soportales con luz. La fuente humea y tiene tallado el sol de ocho rayos. Niños descalzos en pleno invierno. Al fondo, tras una verja baja, el camposanto y el hueco negro de una escalera. La torre, sin luz.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | portero | Sorbe · señala el libro de entradas | D | | !late_arrival | Nombre, oficio y a qué vienen. Que yo lo escribo y luego no lo lee nadie, pero hay que escribirlo. |
| 02 | portero | Farol en alto, en zapatillas | D | De mal humor | late_arrival | A estas horas no se entra. Ya que habéis entrado, limpiaos los pies. |
| 03 | narrador | — | — | Amable | | Brasal huele a pan caro y a piedra caliente. La gente os saluda. Un hombre os cede el paso con una carretilla. |
| 04 | kael | De pie en mitad de la plaza | I | Sin mala intención | !party:nilo | La escalera del cementerio. ¿Por dónde se va? |
| 05 | sylra | Mira al que ha preguntado, luego a la verja | I | Lo dice alto para que lo oigan | party:nilo | Buscamos la escalera del cementerio. |
| 06 | narrador | — | — | Detiene el ritmo | | La carretilla se para. Se para también el martillo del herrero, y una mujer que cantaba en una ventana. |
| 07 | narrador | — | — | Casi divertido | | La escalera se ve desde donde estáis. Nadie la señala. |
| 08 | nilo | Capucha calada | I | Entre dientes | party:nilo+party:sylra | Yo no he preguntado nada. Apuntadlo donde queráis, pero yo no he preguntado nada. |
| 08b | manveth | Pasa las llaves con el pulgar | I | Deja de sonreír a media frase | party:manveth | He cerrado todas las tabernas de este pueblo. A esas horas la gente cuenta hasta lo que no ha hecho. De esa escalera, ni palabra. |
| 09 | lope | Se cuelga de la fuente · gorra enorme | D | Con toda naturalidad | | ¿La de los que bajan? |
| 10 | bastian | Le quita la gorra y se la vuelve a poner, con cariño | D | Tranquilo, cortés | | Lope, a casa. Candela te estará buscando. |
| 11 | bastian | Se inclina apenas · mano abierta hacia los soportales | D | Encantador | | Bastián Arce, Fiel del Fuero, que es una manera antigua de decir que guardo las llaves. Vienen helados. ¿Han cenado? |

- **9 Emociones.** El grupo pasa de la bienvenida a sentirse observado. Bastián está aterrado y no se le nota.
- **10 Cámara.** Panorama de la plaza. En la 06 el sonido ambiente se corta en tres golpes. Descubrimiento oculto: tocar la fuente revela que el centro del sol está gastado por dedos.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Conoce a `bastian`, `lope`.
- **15 Transición.** Los sonidos vuelven cuando los forasteros dejan la plaza. → `c1_supper`
- **16 Recursos.** Arte `c1-square`, retratos `who-bastian`, `who-lope`. Sonido `amb-square` (con corte), `sfx-fountain`.

## `c1_supper` — Siéntense

- **1 Id.** `c1_supper`
- **2 Lugar.** Comedor de la Casa del Fuero.
- **3 Propósito.** Conocer al mejor mentiroso del valle. Plantar la frase que el Hueco repetirá.
- **4 Entrada.** Tras `c1_gate`.
- **5 Presentes.** Bastián, Noa (llega tarde), los cuatro héroes.
- **6 Entorno.** Mesa larga con seis platos; un séptimo, vuelto del revés. Retratos de Fieles anteriores. El suelo tibia las suelas. Las sillas son buenas y hay más de las necesarias.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | bastian | Retira una silla con las dos manos | D | **Frase clave.** Cálida, sin ironía; grabar también susurrada y sin aire | | Siéntense, por favor. Han venido de muy lejos. |
| 02 | narrador | — | — | | | La sopa es buena. La pregunta se queda en la mesa, entre el pan y la sal, y nadie la toca. |
| 03 | bastian | Sirve él mismo | D | | | Aquí tenemos una mina que cansa, un mercado caro y una nieve que no cuaja. De visitas, poca costumbre. |
| 04 | noa | Entra con el candil encendido · tiznada | I | A la carrera | | Veintiséis abajo, veintiséis arriba. Cuadra. ¿Quiénes son estos? |
| 05 | bastian | Se le ilumina la cara, y la apaga | D | | | Mi hija, Noa. Lleva las lámparas en la galería del Siete. Noa, tenemos invitados. |
| 06 | noa | Se sienta en el brazo de una silla | I | Curiosa | | Los que han preguntado por la escalera. Lo sabe ya hasta el burro del molino. ¿A qué venís? |
| 07 | ismere | Quieta, la cabeza ladeada | I | Para sí | party:ismere | Yo he oído antes la voz de ese hombre. |

- **9 Emociones.** Hospitalidad sincera y miedo sincero en la misma persona. Noa trae aire.
- **10 Cámara.** Diálogo a dos retratos: Bastián siempre a la derecha, junto a la silla vacía. Descubrimiento oculto: el plato vuelto; al tocarlo, el narrador no dice nada, solo se gira.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| truth | Poner un plomo junto al salero | lead_shown | grupo | Bastián sabe qué son. Se delata y se prepara |
| coffin | «Hemos encontrado a Anselmo Cañas en la cuneta.» | coffin_opened | grupo | Lo acorrala delante de su hija |
| work | «Buscamos trabajo. Nos dijeron que aquí hay algo que limpiar.» | | grupo | Bastián se relaja |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| truth.1 | narrador | — | — | Lento | | Bastián mira el plomo como se mira a alguien que ha engordado mucho. |
| truth.2 | bastian | Se seca unas manos secas | D | Una nota más amable de lo normal | | Qué curioso. Un juguete antiguo. Los niños los hacían con lo que sobraba en la fundición. |
| truth.3 | noa | Lo coge y cuenta con la uña | I | | | ¿Cuarenta y cuatro? ¿Y quién le hace cuarenta y cuatro muescas a un juguete? |
| coffin.1 | narrador | — | — | | | La cuchara de Noa se queda a medio camino. |
| coffin.2 | noa | Vuelta hacia su padre | I | Despacio | | A Anselmo lo enterramos. Yo llevé un cirio. |
| coffin.3 | bastian | Deja la servilleta, doblada | D | Cortés, helado | | Un traslado, hija. Se hunde esa parte del camposanto. Debí decírtelo. |
| work.1 | bastian | Sonríe con toda la cara | D | Alivio disfrazado | | Trabajo. Naturalmente. Ratas, sobre todo. Ratas grandes. |
| work.2 | noa | Alza una ceja | I | | | Ratas. |

- **12 Juego.** Ninguno.
- **13 Resultados.** Tres maneras de empezar con él. Con `work` ofrece menos resistencia; con las otras dos, más verdad.
- **14 Estado.** `bastian_warned`, `bastian_cornered` o ninguna.
- **15 Transición.** Noa sube a dormir. Quedan los platos. → `c1_offer`
- **16 Recursos.** Arte `c1-supper`, retratos `who-bastian`, `who-noa`. Sonido `amb-hearth`, `sfx-cutlery`, `mus-courtesy`.

## `c1_offer` — Cien monedas

- **1 Id.** `c1_offer`
- **2 Lugar.** Comedor de la Casa del Fuero, los platos vacíos.
- **3 Propósito.** Una promesa fácil de hacer y fácil de romper.
- **4 Entrada.** Tras `c1_supper`.
- **5 Presentes.** Bastián, los cuatro héroes.
- **6 Entorno.** Una bolsa sobre el mantel. Ventana que da al camposanto, con el postigo echado.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | bastian | De pie, dos dedos en la bolsa | D | Cansado por primera vez | | Cien. Es lo que gana una familia del Siete en un invierno. Se van al alba y me dan su palabra de no volver a preguntar. |
| 02 | eldric | Interesado de más | I | | | ¿Y si la pregunta fuera barata? |
| 03 | bastian | Lo mira de frente | D | Sincero | | Aquí nadie pasa frío, señor. ¿Sabe usted lo raro que es eso? Hay cosas que funcionan mientras nadie las mira. |
| 04 | kerra | Los pies en la mesa | I | Burlona, atenta | party:kerra | He robado a recaudadores que pagaban peor. ¿Qué hay en esa escalera, jefe? |
| 05 | torvald | Aparta las manos de la bolsa | I | | party:torvald | Eso son cien, y nosotros no hemos hecho nada. Mala cuenta. |

- **9 Emociones.** La oferta es generosa y da pena.
- **10 Cámara.** Retratos quietos. La bolsa, en primer término y enfocada.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| take | Aceptar el oro y dar la palabra | | grupo | Cien monedas y una promesa que va a romperse |
| refuse | Devolverle la bolsa | | grupo | Bastián entiende que se quedan |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| take.1 | bastian | Le tiembla el alivio | D | | | Gracias. De verdad. Que descansen. |
| take.2 | narrador | — | — | Dejar un segundo | | Le habéis dado vuestra palabra. Dura unas dos horas. |
| refuse.1 | bastian | Recoge la bolsa sin prisa | D | | | Lo entiendo. Yo también fui terco. Hay camas arriba. No abran el postigo. |

- **12 Juego.** `take` suma 100 de oro **[hay]**.
- **13 Resultados.** Dinero con deuda, o nada.
- **14 Estado.** `fuero_paid` (promesa rota en cuanto se bajan a la plaza).
- **15 Transición.** Se apaga la última vela de la casa. Silencio de tres segundos. → `prologue_bells`
- **16 Recursos.** Arte `c1-supper`. Sonido `sfx-coin-bag`, `sfx-candle-out`.

## `prologue_bells` — Las campanas

- **1 Id.** `prologue_bells` (escena existente; texto sin cambios).
- **2 Lugar.** Brasal desde arriba. Medianoche.
- **3 Propósito.** Incidente inicial. Lo que hasta hoy era la apertura llega ahora con el jugador dentro del pueblo.
- **4 Entrada.** Tras `c1_offer`.
- **5 Presentes.** El pueblo entero, a oscuras.
- **6 Entorno.** Ventanas que se apagan en vez de encenderse. La torre oscila. Nadie en la calle.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Nueve toques antes de hablar; canon | | Esta noche las campanas de Brasal han sonado solas. |
| 02 | narrador | — | — | Canon | | El campanero lleva tres inviernos muerto. Nadie en la plaza ha querido mirar hacia la torre. |
| 03 | narrador | — | — | Canon | | Cuatro forasteros han preguntado por la escalera del cementerio. Sois vosotros. |

- **9 Emociones.** El pueblo no se sorprende. Eso es lo que asusta.
- **10 Cámara.** Panorama. Nueve golpes de luz ámbar, uno por toque. En la 03 la cámara ha encontrado la ventana de los héroes.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios.
- **15 Transición.** El noveno toque se convierte en un aullido. → `c1_square`
- **16 Recursos.** Arte `prologue-bells`. Sonido `sfx-bell-nine`, `amb-wind`. Voz: narrador (grabada).

## `c1_square` — Los perros de Tiso

- **1 Id.** `c1_square`
- **2 Lugar.** Plaza del Fuero. Madrugada.
- **3 Propósito.** Elegir qué se protege cuando no se llega a todo.
- **4 Entrada.** Tras `prologue_bells`.
- **5 Presentes.** Los cuatro héroes, Tiso, Garrán, Bastián en un balcón.
- **6 Entorno.** La puerta del pueblo está abierta: el portero la abrió con la primera campanada, porque lo manda un reglamento más viejo que él. Los sabuesos entran de uno en uno y van cada cual a una casa.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Tenso | | Los perros no aúllan en la plaza. Se reparten. Cada uno se planta delante de una puerta y empieza a rascar. |
| 01b | narrador | — | — | Seco |  | Entraron por la puerta. Si toca la campana, se abre: lo dice el reglamento del portero, y nadie se había acordado de tacharlo. |
| 02 | tiso | En camisa · silbato en la mano, cojea | D | Ronco | | Esa es Trueno. Esa, la de los Vela, es Loba. Y esa de la cinta… Esa es mía. |
| 03 | narrador | — | — | | | Donde rascan, la madera se prende. |
| 04 | sylra | Flecha puesta, sin tensar | I | | | Abuelo. ¿Muerden? |
| 05 | tiso | No aparta la vista de la cinta | D | | | Si no se les abre, sí. ¿Tú no morderías? |
| 05b | manveth | Mira una puerta, no a los perros | I | Se le ha ido la risa | party:manveth | Así llamaron una vez a una puerta mía. Me reí. |
| 06 | garran | Hierro en mano | I | Práctica | | Si arde el mercado, no hay pan mañana. Si arden las tres calles, no hay quien se lo coma. Y sois cuatro. |
| 07 | bastian | Balcón, en bata, entero | D | Alza la voz sin gritar | | ¡Los de la calle Mayor, adentro y agua en las jambas! ¡Por favor! |
| 08 | dorrin | Mira la puerta que arde | I | Gruñe | party:dorrin | Roble de tres dedos. Aguanta un cuarto de hora. Si es bueno. |

- **9 Emociones.** Urgencia y lástima. Tiso está viendo volver a sus muertos.
- **10 Cámara.** Encuentro con plano cenital de la plaza; las tres zonas (mercado, tres calles, puerta de Tiso) se encienden al enfocar cada botón.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| market | Proteger los soportales del mercado | | grupo | Encuentro `c1_e2`. El mercado sigue en pie |
| streets | Proteger las tres calles del cementerio | | grupo | Encuentro `c1_e2`. Las calles lo recordarán |
| open | «Abridles.» Que cada casa deje entrar a su perro | hound_truth | grupo | Se evita la pelea. Hay que convencer a un pueblo asustado |

- **12 Juego.** `market` y `streets` lanzan `c1_e2` con distinta zona de quemado.
- **13 Resultados.** Dos defensas y una rendición razonable.
- **14 Estado.** `market_saved` o `streets_saved`; con `open`, ninguna.
- **15 Transición.** Un perro mira a cámara. → `c1_e2` o `c1_hounds_open`
- **16 Recursos.** Arte `c1-hounds`, retrato `who-tiso`. Sonido `amb-fire-doors`, `sfx-scratch`, `mus-hunt`.

## `c1_hounds_open` — Abridles

- **1 Id.** `c1_hounds_open`
- **2 Lugar.** Plaza y casas de Brasal.
- **3 Propósito.** La solución sin sangre. Cuesta madera, confianza y sueño.
- **4 Entrada.** `c1_square › open`.
- **5 Presentes.** Los cuatro héroes, Tiso, vecinos.
- **6 Entorno.** Puertas entornadas, cubos, manos que tiemblan en los pestillos.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | maelis | En mitad de la plaza, sin escudo | I | Alta y clara | | ¡No vienen a comeros! ¡Vienen a casa! ¡Abrid! |
| 02 | narrador | — | — | | | Nadie abre. Luego, en la calle Cereros, se oye un pestillo. |
| 03 | narrador | — | — | Contenido | | La perra que llaman Loba entra, da tres vueltas sobre una estera y se tumba. La estera se quema. Loba también, despacio, y ya no está. |
| 04 | tiso | Descubierto | D | | | Eso hacía de cachorra. Las tres vueltas. |
| 04b | narrador | — | — |  |  | Los soportales no tienen dueño que abra. Arden solos hasta el alba. |
| 05 | narrador | — | — |  |  | Siete puertas después ha clareado. Hay siete manchas de ceniza en siete suelos. Las escobas se quedan donde están. |

- **9 Emociones.** Duelo aplazado. La gente llora por perros lo que no puede llorar por otros.
- **10 Cámara.** Tres viñetas encadenadas: pestillo, vueltas, mancha.

**11 Elecciones.** Ninguna.

- **12 Juego.** Herida 1 a un héroe al azar: alguien tuvo que apagar una puerta con las manos.
- **13 Resultados.** Equivale a resolver `c1_e2` sin combate.
- **14 Estado.** Sin cambios: ni el mercado ni las calles quedan en deuda.
- **15 Transición.** Queda una perra sin entrar. → `c1_migas`
- **16 Recursos.** Arte `c1-hounds`. Sonido `sfx-latch`, `sfx-embers-settle`, `mus-home`.

## `c1_hounds_won` — Clarea

- **1 Id.** `c1_hounds_won`
- **2 Lugar.** Plaza del Fuero. Alba.
- **3 Propósito.** Ganar y ver qué se ha ganado.
- **4 Entrada.** `c1_e2` ganado.
- **5 Presentes.** Los cuatro héroes, Tiso, Garrán.
- **6 Entorno.** Puertas quemadas. Montones de ceniza con un collar encima de cada uno.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Bajando | | Con la primera luz, los que quedan se deshacen a media carrera. |
| 02 | tiso | De rodillas · recoge collares | D | Enumera | | Trueno. Sota. La Niña. Los voy a colgar donde estaban. |
| 03 | garran | Le tiende un cubo a Kael | I | | market_saved | Los soportales siguen ahí. Esta noche abro tarde. Para vosotros. |
| 04 | garran | Mira los puestos negros | I | Sin reproche | streets_saved | Tres puestos menos. Ahora, que en Cereros no ha faltado nadie al recuento. |
| 05 | maelis | Venda a un vecino | I | | grade:costly | Aprieta aquí. No, tú no, que estás peor que él. |

- **9 Emociones.** Cansancio limpio.
- **10 Cámara.** Panorama frío; un solo color cálido, los collares.

**11 Elecciones.** Ninguna.

- **12 Juego.** Costosa: herida 2 a un héroe al azar.
- **13 Resultados.** Completa o costosa.
- **14 Estado.** Sin cambios nuevos.
- **15 Transición.** Un rascar que no ha parado. → `c1_migas`
- **16 Recursos.** Arte `c1-hounds` (luz de alba). Sonido `amb-dawn`, `sfx-collar`.

## `c1_hounds_lost` — Se van con él

- **1 Id.** `c1_hounds_lost`
- **2 Lugar.** Puerta de Brasal. Antes del alba.
- **3 Propósito.** Perder a alguien sin verlo morir.
- **4 Entrada.** `c1_e2` perdido.
- **5 Presentes.** Los cuatro héroes, Tiso.
- **6 Entorno.** Arde la mitad de la plaza que no se defendió. Los perros se han reunido en la puerta y miran a un hombre.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Roto | | Cuando ya no podéis levantar los brazos, los perros paran. No por vosotros. |
| 02 | tiso | Zamarra puesta, silbato al cuello | D | En paz | | Ya está. Ya está, bonitos. Que ya voy. |
| 03 | sylra | Intenta incorporarse | I | | | Tiso. Ahí fuera no hay nada. |
| 04 | tiso | Se vuelve · casi sonríe | D | | | Hija, eso mismo les dije yo a ellos. |
| 05 | narrador | — | — | Dejar aire al final | | Sale sin cojear. Los perros van a su paso, y la de la cinta, la primera. |

- **9 Emociones.** Derrota mansa. Peor que un grito.
- **10 Cámara.** Plano fijo desde el suelo. La puerta es un marco; dentro, espaldas.

**11 Elecciones.** Ninguna.

- **12 Juego.** Herida 1 a todos.
- **13 Resultados.** Tiso y Migas desaparecen. Reaparecen en el Acto I (bosque).
- **14 Estado.** `tiso_gone`.
- **15 Transición.** Amanece sobre la puerta abierta. → `c1_morning`
- **16 Recursos.** Arte `c1-tiso-leaves`, retrato `who-tiso`. Sonido `sfx-whistle-bone`, `amb-fire-doors`.

## `c1_migas` — La de la cinta

- **1 Id.** `c1_migas`
- **2 Lugar.** Puerta de la casa de Tiso.
- **3 Propósito.** Una decisión que parece un detalle de cierre.
- **4 Entrada.** `c1_hounds_won` o `c1_hounds_open`.
- **5 Presentes.** Tiso, Migas, los cuatro héroes.
- **6 Entorno.** Casa pequeña, correa colgada en su clavo. La perra rasca flojo. Su puerta es la única que no se ha quemado.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | tiso | Espalda contra la puerta, por fuera | D | No la mira | | Se llama Migas. De pequeña robaba las migas, solo las migas. El pan no lo tocaba. |
| 02 | narrador | — | — | | | La perra os mira a vosotros. Como si fuerais de los que deciden. |
| 03 | tiso | Se frota la cara | D | | | Yo los llamé, ¿sabéis? Desde fuera de la grieta. Y lloraban, y me fui. Decidme algo. Lo que sea. |
| 03b | inigo | Se toca la cinta del sombrero | I | Llano | party:inigo | Las cintas se ponen para saber volver. Esa ha vuelto. |
| 04 | runa | En cuclillas, a la altura de la perra | I | Dulce, seria | party:runa | Migas. ¿Tú qué querrías, si se pudiera? |
| 04b | sylra | Sin mirarla | D | Baja | party:sylra+party:runa | Es ceniza, Runa. |
| 04c | runa | Agachada, a la altura de la perra | I |  | party:sylra+party:runa | Ya. Y has bajado la voz para decirlo. |

- **9 Emociones.** Vergüenza vieja. Nadie tiene la respuesta correcta.
- **10 Cámara.** Lámina pequeña y centrada, mucho pergamino alrededor. Migas mira al lector.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| call | Que la llame por su nombre y la deje entrar | | grupo | Una perra de ceniza en Brasal. Seguirá a quien quiera |
| rest | Que duerma: quedarse con ella hasta que se apague | | grupo | Tiso descansa. Da lo que tiene |
| free | Abrirle la puerta del pueblo y dejarla ir | | grupo | Vuelve a la colina, sola |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| call.1 | tiso | La voz le sale de joven | D | | | Migas. Adentro. Adentro, sinvergüenza. |
| call.2 | narrador | — | — |  |  | Entra sin tocar el pan. La estera no se quema. Tiso no pregunta por qué. |
| rest.1 | narrador | — | — | Muy bajo | | Tarda una hora. Tiso le cuenta una cacería entera, con el final cambiado. |
| rest.2 | tiso | Desata la cinta · se la guarda | D | | | Tomad esto. Era para las mordeduras. Ya no tengo a quién. |
| free.1 | narrador | — | — | | | En la puerta se vuelve una vez. Luego echa a andar hacia la colina, por la cuneta, como la enseñaron. |
| free.2 | tiso | Mira la correa vacía | D | | | Pues ya lo has hecho mejor que yo. |

- **12 Juego.** `rest` da un antídoto **[hay]**.
- **13 Resultados.** Tres, sin daño inmediato.
- **14 Estado.** `migas_alive`, `migas_rest` o `migas_free`.
- **15 Transición.** Luz de mañana por la rendija. → `c1_morning`
- **16 Recursos.** Arte `c1-migas`, retrato `who-tiso`. Sonido `sfx-scratch` (suave), `mus-home`.
