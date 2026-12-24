# Secuencia 4 — La víspera

Del anochecer a la puerta de la cripta. Mercado, fuego, conversaciones pendientes y un plan.

## `c1_market` — Garrán abre tarde

- **1 Id.** `c1_market`
- **2 Lugar.** Soportales del mercado de Brasal.
- **3 Propósito.** Preparar la bajada. Que el género dependa de lo hecho la noche anterior.
- **4 Entrada.** Tras `c1_dusk` o `c1_dusk_mine`.
- **5 Presentes.** Garrán, los cuatro héroes.
- **6 Entorno.** Un solo puesto encendido o tres, según se defendiera el mercado. Hierro colgado, sebo, una balanza. Garrán no levanta la vista del libro de cuentas.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | garran | Monóculo puesto · sin mirar | D |  | market_saved | He abierto. Tres puestos. Hoy no se regatea, hoy se compra. |
| 02 | garran | Entre tablas quemadas | D | Seca | !market_saved | Queda este puesto. Lo que veis es lo que hay. No me digáis lo siento, que no lo vendo. |
| 03 | garran | Alza la vista por fin | D | | | Si bajáis, atad lo que brille. Y contad los escalones. Mi madre decía que a la vuelta hay uno más. |
| 04 | garran | Mira a Nilo un rato largo | D | | party:nilo | Tú. Me debes once manzanas y un disgusto. Las manzanas te las perdono. |
| 05 | maelis | | I | | | ¿Tú qué harías? |
| 06 | garran | Cierra el libro | D | La única vez que duda | | Yo vendo cuerda, hija. No digo a la gente dónde atarla. |

- **9 Emociones.** Confianza a la manera de Garrán: precio fijo.
- **10 Cámara.** Panorama existente del mercado, encuadre nocturno; el número de puestos con luz cambia con el estado.

**11 Elecciones.** Ninguna de historia; compra y venta.

- **12 Juego.** Tienda de Garrán antes de la primera misión **[hay]**. Existencias y precios en [mercaderes](../merchants/merchants-and-camps.md).
- **13 Resultados.** Según bolsa.
- **14 Estado.** Conoce a `garran`.
- **15 Transición.** Garrán apaga los puestos uno a uno. → `c1_eve`
- **16 Recursos.** Arte `market`, retrato `who-garran`. Sonido `amb-market-night`, `sfx-scale`.

## `c1_eve` — Una olla

- **1 Id.** `c1_eve`
- **2 Lugar.** Establo de la Casa del Fuero, puertas abiertas a la nieve.
- **3 Propósito.** El campamento del capítulo. Personas antes que héroes.
- **4 Entrada.** Tras `c1_market`.
- **5 Presentes.** Los cuatro héroes; si siguen, Tiso y Migas.
- **6 Entorno.** Fuego en una pila de abrevar. Una olla prestada. El suelo tibio hace inútil la mitad de las mantas. Desde aquí se ve la verja del camposanto.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Íntimo | | Hay una olla, cuatro cucharas y nada que hacer hasta que sea de noche del todo. |
| 02 | tiso | Remueve la olla · Migas a los pies | D | | migas_alive | No le deis de comer. No come. Pero le gusta que se lo ofrezcan. |
| 03 | sylra | A Kael, sin rodeos | I | Pinchando con motivo | lead_hidden | Dijiste lo que era el plomo. No dijiste para qué puerta. Y te lo has callado dos días. |
| 04 | kael | Mirada al fuego | D | | lead_hidden | Pensé que, si no lo decía, sería solo un plomo. |
| 05 | eldric | Las manos alrededor de una taza | I | Quitándole hierro | went_vigil | He estado haciendo números. Si uno baja cada siete inviernos y se tarda un día en olvidarlo, este pueblo ha tenido dos mil quinientos días de descanso por cada mal día. Es un precio magnífico. Por eso da asco. |
| 05b | eldric | Las manos alrededor de una taza | I | Quitándole hierro | !went_vigil | He estado haciendo números. Un pueblo en la nieve, sin un tejado blanco y sin una factura de leña. Alguien está pagando eso. Me gustaría saber si se lo han preguntado. |
| 06 | jarek | Imita a Bastián · retira una silla invisible | D | Muy exagerado | party:jarek+party:vesna | «Siéntense, por favor.» Ese hombre me ofrece una silla más y me caso con él. |
| 07 | vesna | Se ríe; salta una chispa y apaga la vela | I | | party:jarek+party:vesna | ¡No me hagas reír bajo techo! |
| 08 | ingrith | Reparte guardias con ramitas | D | | party:ingrith+party:kael | ¿Mandas tú o mando yo? |
| 09 | kael | | I | Alivio | party:ingrith+party:kael | Esperaba que lo quisieras tú. |
| 09b | sabeth | Le da su cuchara | D | De casa | party:torvald+party:sabeth | Los muertos no cobran intereses, grandullón. Te lo digo yo, que tengo tres. |
| 09c | torvald | El hacha al lado, no encima | I |  | party:torvald+party:sabeth | El mío no los pide. Los calculo yo. |
| 09d | ingrith | Señala las placas con la barbilla | D | | party:ingrith+party:martino | ¿Cuántos llevas en esa cadena? |
| 09e | martino | No necesita mirarlas | I | | party:ingrith+party:martino | Diez. ¿Y los tuyos? |
| 09f | ingrith | Tarda en decirlo | D | Casi pidiendo perdón | party:ingrith+party:martino | Once. Volvieron los once. |
| 09g | martino | | I | No es un reproche | party:ingrith+party:martino | Pues escríbeles, sargento. Tú que puedes. |

- **9 Emociones.** Primer calor verdadero entre ellos. El humor es de víspera: un poco alto.
- **10 Cámara.** Lámina `camp`, plano fijo. Los retratos aparecen junto al fuego, no a los lados.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| stories | Que cada uno cuente qué puesto dejó vacío para venir | | grupo | Escena personal de cada héroe (`hv_eve`). Se conocen mejor que lo que hay abajo |
| rest | Comer y dormir hasta la hora | | grupo | Salen enteros |
| scout | Que alguien se acerque a la escalera a mirar | | grupo | Saben cuántos esperan. Alguien vuelve con una quemadura |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| stories.1 | narrador | — | — | Baja a confidencia | | Empieza el que menos se esperaba. Los demás dejan de comer. |
| stories.2 | narrador | — | — | Tras las escenas personales | | Cuando termina el último, nadie dice nada inteligente. Alguien sirve otra ronda de sopa, y basta. |
| rest.1 | maelis | Recoge los cuencos | I | | | Dormid. Yo despierto al que ronque. |
| rest.2 | narrador | — | — | | | Al levantaros, junto a la olla hay un frasco que antes no estaba. Huele a sebo, como todo lo del mercado. |
| scout.1 | sylra | Vuelve con la manga chamuscada | D | Parte | | Nueve de pie en la primera sala, en fila. No vigilan la escalera. La miran. |
| scout.2 | sylra | Se mira el brazo | D | | | Uno ha dado un paso. Yo he dado más. |

- **12 Juego.** `stories`: 1 escena por héroe, sin premio. `rest`: poción curativa. `scout`: antídoto (de la botica de Candela, si no se la rechazó; de Garrán, si no) y herida 1.
- **13 Resultados.** Tres ritmos. `stories` parece no servir para nada.
- **14 Estado.** `bond_told`, `stair_scouted` o ninguna.
- **15 Transición.** Si Noa está a salvo y se conoce la ficha, aparece en la puerta. → `c1_noa` o `c1_plan`
- **16 Recursos.** Arte `camp`. Sonido `amb-hearth`, `sfx-pot`, `mus-watch` (cálida).

## `c1_noa` — ¿Por qué me miran así?

- **1 Id.** `c1_noa`
- **2 Lugar.** Puerta del establo.
- **3 Propósito.** Decidir por alguien o con alguien.
- **4 Entrada.** `noa_safe` y `lot_known`.
- **5 Presentes.** Noa, los cuatro héroes.
- **6 Entorno.** Nieve que se funde al tocar el suelo. Ella trae el candil encendido y un hatillo con aceite para los de abajo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | noa | Apoyada en la jamba | D | Medio en broma | | Os traigo aceite. Y una pregunta. Llevo todo el día sacada de un agujero y la gente me da el pésame. |
| 02 | noa | Deja la broma | D | | | Candela me ha tocado la cara. Mi padre me ha abrazado en mitad de la calle, que él en la calle no abraza. ¿Qué pasa conmigo? |
| 03 | narrador | — | — | Quieto | | El plomo pesa lo que pesa una moneda grande. | 
| 04 | noa | Los mira de uno en uno | D | Baja | | Y hace tres inviernos que sueño con una silla. A ver quién me explica eso. |

- **9 Emociones.** Noa ya lo sospecha; pide que alguien la trate como a una persona adulta.
- **10 Cámara.** Diálogo; su candil es la única luz y se acerca al jugador.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| tell | Contárselo todo | | grupo | Noa decide por sí misma desde ahora |
| lie | «No vas a tener que bajar.» | | grupo | La tranquiliza. La frase queda dicha |
| wait | «Pregúntaselo a tu padre.» | | grupo | Se va enfadada, y con razón |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| tell.1 | noa | Cuenta las muescas con la uña | D | Sin aire | | Cuarenta y cuatro. Y Anselmo… Anselmo me daba castañas. |
| tell.2 | noa | Alza la cara, furiosa y entera | D | | | ¿Y a mí cuándo pensabais preguntarme? No vosotros. Todos. |
| tell.3 | noa | Deja el aceite | D | | | Voy a hacer dos cosas. Una es gritarle a mi padre. La otra no la sé todavía. |
| lie.1 | maelis | Le cierra el cuello de la chaqueta | I | **Frase clave.** Grabar también susurrada y sin aire | | No vas a tener que bajar. |
| lie.2 | noa | Asiente demasiadas veces | D | | | Vale. Vale. No había preguntado eso, pero vale. |
| wait.1 | noa | Aprieta el asa del candil | D | | | Ya. Otro que sabe quién es mi padre. |
| wait.2 | narrador | — | — | | | Deja el aceite en el suelo. No era para vosotros; era para los de abajo. |

- **12 Juego.** Ninguno.
- **13 Resultados.** Tres.
- **14 Estado.** `noa_knows`, `said_never` o `noa_wonders`.
- **15 Transición.** La luz del candil se aleja. → `c1_plan`
- **16 Recursos.** Arte `camp` (hacia la puerta), retrato `who-noa`. Sonido `amb-snow`, `sfx-lamp`.

## `c1_plan` — Cómo se baja

- **1 Id.** `c1_plan`
- **2 Lugar.** Establo. Noche cerrada.
- **3 Propósito.** La decisión mayor del capítulo. Cada salida es de alguien, y cada una tiene a quién hacer daño.
- **4 Entrada.** Tras `c1_eve` o `c1_noa`.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** Fuego en brasas. En el suelo, sobre la ceniza, un plano dibujado con el dedo. Alrededor, lo que se haya conseguido: un papel, un barril pequeño, una ficha.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Se ha acabado la sopa. Hay que decir cómo se baja. |
| 02 | maelis | El papel de Candela en la mano | I | | knows_formula | Llevan siglos esperando que alguien les diga que pueden irse. Podemos decírselo. |
| 03 | sylra | Al papel, no a ella | D | | knows_formula | Y luego, ¿quién se queda? Porque la frase no acaba en «y nos vamos a casa». |
| 04 | kael | La mano en el barril | I | | siete_ally | Bajamos. Salimos. Jimena vuela la escalera. No vuelve a subir nada. |
| 05 | eldric | Seco | D | | siete_ally | Ni nadie. |
| 05b | kael | No aparta la mano del barril | I | Necesita creérselo | siete_ally+noa_missing | Jimena dice que el paso de Noa baja lejos de la escalera. Que si no fuera así, no encendía. Se lo he hecho repetir. |
| 06 | eldric | Gira la ficha entre los dedos | D | | has_lot | O despertamos al pueblo y se lo contamos. Tengo entendido que la verdad es muy sana. Suele matar a quien la lleva. |
| 07 | maelis | | I | | has_lot | Es la vida de Noa. No es nuestra para contarla. |
| 08 | sylra | Comprueba la cuerda del arco | D | | | O bajamos y punto. Lo que se mueva, deja de moverse. |
| 09 | kael | Mira a los otros tres | I | | | Decidimos los cuatro. Y luego nadie dice «yo ya lo dije». |

- **9 Emociones.** Miedo hablado en voz normal. Se respetan.
- **10 Cámara.** Diálogo a cuatro: dos retratos por página. Cada opción enciende su objeto en el suelo.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| relief | Bajar a relevarlos: decir la fórmula y decirla en serio | knows_formula | mayoría cualificada | Quien la dice queda en deuda con la puerta |
| seal | Bajar, salir y que Jimena vuele la escalera | siete_ally | mayoría cualificada | Lo que quede dentro, se queda |
| truth | Contárselo al pueblo antes de bajar | has_lot | mayoría cualificada | Bastián cae. Brasal no vuelve a dormir igual |
| steel | Bajar con lo puesto y acabar con él | | mayoría cualificada | El puesto se quedará vacío |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| relief.1 | maelis | Dobla el papel | I | | | La digo yo. Que no la diga nadie por hacerme un favor. |
| relief.2 | narrador | — | — | | | Candela os espera en la verja con una vela sin estrenar. |
| seal.1 | kael | Al hombro el barril | I | | | Cuarenta pasos de mecha. Jimena dice que sobran. Jimena dice siempre que sobran. |
| truth.1 | eldric | Se pone en pie con esfuerzo | D |  | party:eldric | Voy a llamar a unas cuantas puertas. Siempre quise que me echaran de otro sitio. |
| truth.1b | eldric | Se pone en pie con esfuerzo | D |  | !party:eldric | Voy a llamar a unas cuantas puertas. Alguna se abrirá, aunque sea para cerrármela. |
| truth.2 | narrador | — | — | Creciente | | La primera puerta tarda en abrirse. La décima ya estaba abierta. |
| steel.1 | sylra | Medio sonrisa | D | | | Lo sencillo. Me gusta lo sencillo. Nunca sale bien, pero se explica rápido. |

- **12 Juego.** `seal`: poción. `truth`: dos pociones que trae la gente. `relief`: acción especial contra Varkhul **[falta]** (ver [encuentros](../encounters/encounters.md)).
- **13 Resultados.** Cuatro planes; siempre hay al menos uno.
- **14 Estado.** `plan_relief`, `plan_seal`, `plan_truth` o `plan_steel`.
- **15 Transición.** Salen a la nieve. → `c1_gate_truth`, `c1_gate_father` o `c1_gate_formal`
- **16 Recursos.** Arte `camp`. Sonido `amb-hearth` (brasas), `mus-decision`.

## `c1_gate_truth` — Con luces

- **1 Id.** `c1_gate_truth`
- **2 Lugar.** Verja del camposanto.
- **3 Propósito.** Un pueblo entero mirando por fin hacia la escalera.
- **4 Entrada.** `plan_truth`.
- **5 Presentes.** Bastián, vecinos, los cuatro héroes; Noa si está a salvo.
- **6 Entorno.** Cien faroles. Nadie lleva armas; muchos llevan sillas, porque no sabían cuánto iba a durar.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Han venido casi todos. Algunos en zapatillas. Miran la escalera de frente, y se nota que les falta práctica. |
| 02 | bastian | Sin cadena; la lleva en la mano | D | Por primera vez sin fórmulas | | Salió una ficha. La leí y me la guardé. Era la de mi hija. Lo volvería a hacer. |
| 03 | narrador | — | — | Bajo | | Nadie grita. Un hombre se quita el sombrero y no sabe qué hacer con él. |
| 04 | noa | Abre paso con el candil | I | A su padre, delante de todos | noa_safe+noa_knows | Tres inviernos, papá. Tres. Y yo preguntándote qué tal el día. |
| 05 | noa | Se detiene al oírlo | I | Se entera ahora | noa_safe+!noa_knows | ¿Cómo que la mía? |
| 06 | bastian | Tiende la cadena a los héroes | D | | noa_missing | Está abajo. Cójanlo todo, las llaves, el pueblo. Pero tráiganmela. |
| 07 | candela | Entre la gente · en voz alta | D | Tiembla al empezar | | Hernán Urz. Bajó hace diez inviernos. Era mi hermano. ¿Alguien quiere decir otro? |
| 08 | narrador | — | — | Creciendo | | Alguien quiere. Mientras bajáis, siguen diciéndolos. |

- **9 Emociones.** Vergüenza compartida que se parece al alivio.
- **10 Cámara.** Panorama: faroles a un lado, escalera negra al otro. Al bajar, los nombres se oyen cada vez más lejos.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único, con variantes.
- **14 Estado.** `town_knows`, `fuero_fallen`.
- **15 Transición.** Los nombres se funden con el eco de la escalera. → `c1_voice_*`
- **16 Recursos.** Arte `c1-lanterns`, retratos `who-bastian`, `who-noa`, `who-candela`. Sonido `amb-crowd-low`, `sfx-names-walla`, `mus-vigil`.

## `c1_gate_father` — Tráiganmela

- **1 Id.** `c1_gate_father`
- **2 Lugar.** Verja del camposanto.
- **3 Propósito.** Que el hombre que quería que no bajasen les abra la puerta.
- **4 Entrada.** `noa_missing`, sin `plan_truth`.
- **5 Presentes.** Bastián, los cuatro héroes; Candela, con `plan_relief`.
- **6 Entorno.** Verja abierta. Bastián, con el abrigo de su hija y un farol demasiado grande.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | bastian | Barba de un día | D | Ya no es amable: es sincero | | La llave de abajo. Lleva trescientos años en esta casa y no la ha usado nadie. |
| 02 | bastian | Tiende el abrigo | D | | | Tiene frío siempre. Vive en el único sitio del mundo donde no hace falta abrigo y tiene frío siempre. |
| 03 | maelis | Coge el abrigo | I | | lot_known | Sabemos lo de la ficha, Bastián. |
| 04 | bastian | Asiente, agotado | D | | lot_known | Entonces sabrá que llevo tres inviernos ganando. |
| 05 | kael | | I | | !lot_known | ¿Por qué no quería que bajáramos? |
| 06 | bastian | Mira la escalera | D | | !lot_known | Porque ahí abajo se acuerdan de todo. |
| 06b | candela | Junto a la verja, una vela sin estrenar | D | Serena | plan_relief | Esta no la enciendo hasta que subáis. O hasta que no. |

- **9 Emociones.** Un hombre que pierde lo que protegió con una mentira.
- **10 Cámara.** Diálogo; Bastián, por primera vez, a la izquierda: ha cambiado de lado.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno. (La llave es utilería: la cripta se abre con sus sellos.)
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios.
- **15 Transición.** El farol se queda arriba y se hace pequeño. → `c1_voice_*`
- **16 Recursos.** Arte `c1-niches` (noche), retrato `who-bastian`. Sonido `amb-graveyard`, `sfx-iron-gate`.

## `c1_gate_formal` — Buenas noches

- **1 Id.** `c1_gate_formal`
- **2 Lugar.** Verja del camposanto.
- **3 Propósito.** Último intento de Bastián de parar aquello con educación.
- **4 Entrada.** Noa no está desaparecida y no se ha contado nada.
- **5 Presentes.** Bastián, los cuatro héroes; Candela, con `plan_relief`.
- **6 Entorno.** Verja cerrada con una cadena nueva. Bastián, impecable, con una silla plegable y una manta: pensaba pasar aquí la noche.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | bastian | Se levanta de la silla | D | Cortés, derrotado | | No voy a impedírselo. Solo quería pedírselo una vez más, mirándoles a la cara. |
| 02 | bastian | | D | Herido | fuero_paid | Su palabra valía cien. La mía tampoco vale mucho más, si le consuela. |
| 02b | bastian | Se endereza la cadena; no hace falta | D | Agotado, casi aliviado | noa_knows | Mi hija me ha dicho esta noche todo lo que tenía que decirme. Ha tardado poco. Yo llevaba tres inviernos. |
| 03 | eldric | | I | | lot_known | ¿A quién se lo diría usted, señor Arce, si fuera la hija de otro? |
| 04 | bastian | Tarda | D | | lot_known | A nadie. Haría exactamente lo mismo que ha hecho usted. Bajar. |
| 05 | kael | Señala la silla | I | | !lot_known | ¿Pensaba quedarse aquí? |
| 06 | bastian | Mira la silla, como si no la hubiera traído él | D | | !lot_known | Todas las noches desde hace tres inviernos. Alguien tendrá que estar. |
| 06b | candela | Junto a la verja, una vela sin estrenar | D | Serena | plan_relief | Esta no la enciendo hasta que subáis. O hasta que no. |
| 07 | narrador | — | — | | | Quita la cadena. Cuando ya estáis abajo, oís que la vuelve a poner. |

- **9 Emociones.** Respeto entre adversarios.
- **10 Cámara.** Diálogo. La silla queda en la página tras irse Bastián.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios.
- **15 Transición.** Chasquido de cadena arriba. → `c1_voice_*`
- **16 Recursos.** Arte `c1-niches` (noche), retrato `who-bastian`. Sonido `amb-graveyard`, `sfx-chain`.

## `c1_voice_promise` — Detrás de la puerta (promesa)

- **1 Id.** `c1_voice_promise`
- **2 Lugar.** Último rellano. Puerta de la cripta.
- **3 Propósito.** Devolver al jugador su propia frase.
- **4 Entrada.** `vela_promise`.
- **5 Presentes.** Los cuatro héroes. El Hueco.
- **6 Entorno.** Puerta de hierro con un cerrojo que fue corona. A los lados, prendas dejadas: un peine, un zapato de niño, una navaja. Bajo la puerta, luz naranja.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Susurro | | Al otro lado alguien barre. Para de barrer. |
| 02 | hueco | — (sin retrato) | C | Con la voz exacta de Bastián, sin aire: `c1_supper.01` | | Siéntense, por favor. Han venido de muy lejos. |
| 03 | sylra | Arco a medio tensar | I | | | Bastián está arriba. |
| 04 | hueco | — | C | Con la voz de quien lo dijo, sin aire: `c1_vigil.promise.1` | | Alguien se quedará. |
| 05 | maelis | Se lleva la mano a la boca | I | Apenas |  | Esa es mi voz. |
| 06 | eldric | Muy despierto | D | Bajo, rápido | bond_told | No inventa nada. Fijaos: solo sabe decir lo que ya hemos dicho. No le contestéis. |
| 07 | dorrin | Los dedos en el cerrojo | D | Desconcierto profesional | party:dorrin | Este hierro fue otra cosa. Esto lo soldó alguien llorando. |

- **9 Emociones.** Violación íntima. No es un monstruo que grita: es uno mismo, amable.
- **10 Cámara.** Página negra. El texto del Hueco aparece sin retrato, con la tipografía del personaje imitado. La luz bajo la puerta es lo único que se mueve.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios. La frase queda en la lista del Hueco para el Acto I.
- **15 Transición.** La puerta se abre hacia dentro sin que nadie la toque. → `crypt`
- **16 Recursos.** Arte `c1-threshold`. Sonido `amb-cavern`, `sfx-broom`, tomas «sin aire» de las frases clave.

## `c1_voice_mine` — Detrás de la puerta (los de abajo)

- **1 Id.** `c1_voice_mine`
- **2 Lugar.** Último rellano.
- **3 Propósito.** Igual que la anterior, con la voz de quien falta.
- **4 Entrada.** `said_return`, sin `vela_promise`.
- **5 Presentes.** Los cuatro héroes. El Hueco.
- **6 Entorno.** Como `c1_voice_promise`. Entre las prendas, un guante de minero que todavía está mojado.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Susurro | | Hay un guante de minero en el escalón. Está mojado. |
| 02 | hueco | — | C | Con la voz de Noa, sin aire: `c1_mine_partial.04` | | Yo salgo la última. Es la norma. |
| 03 | kael | Un paso hacia la puerta | I | Se le escapa | | ¡Noa! |
| 04 | hueco | — | C | Con la voz de quien lo dijo, sin aire | | Volvemos a por vosotros. |
| 05 | sylra | Lo sujeta por la capa | D | | | Quieto. Ha dicho lo tuyo con tu misma voz. |
| 06 | eldric | Muy despierto | D | Bajo, rápido | bond_told | No inventa nada. Solo sabe decir lo que ya se ha dicho. No le contestéis. |
| 07 | hueco | — | C | Voz de Bastián, sin aire | | Siéntense, por favor. Han venido de muy lejos. |

- **9 Emociones.** Esperanza usada como cebo, sin mala intención.
- **10 Cámara.** Como la anterior; el guante gotea al ritmo de la voz.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios.
- **15 Transición.** La puerta se abre hacia dentro. → `crypt`
- **16 Recursos.** Arte `c1-threshold`. Sonido `amb-cavern`, `sfx-drip`, tomas «sin aire».

## `c1_voice_noa` — Detrás de la puerta (la mentira)

- **1 Id.** `c1_voice_noa`
- **2 Lugar.** Último rellano.
- **3 Propósito.** Cobrar una frase dicha para tranquilizar.
- **4 Entrada.** `said_never`, sin `vela_promise` ni `said_return`.
- **5 Presentes.** Los cuatro héroes. El Hueco.
- **6 Entorno.** Como `c1_voice_promise`. Entre las prendas hay un sitio limpio, sin polvo, del tamaño de un candil.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Susurro | | Cada uno dejó algo en la puerta. Hay un hueco sin polvo, preparado, del tamaño de un candil. |
| 02 | hueco | — | C | Voz de Bastián, sin aire | | Siéntense, por favor. Han venido de muy lejos. |
| 03 | hueco | — | C | Voz de quien lo dijo, sin aire: `c1_noa.lie.1` | | No vas a tener que bajar. |
| 04 | maelis | Pálida | I | | | Eso se lo he dicho a ella. Hace una hora. |
| 05 | kael | Mira el hueco del suelo | D | | | Y él ya le ha guardado el sitio. |
| 06 | eldric | Muy despierto | D | Bajo, rápido | bond_told | No inventa nada. Solo sabe decir lo que ya se ha dicho. No le contestéis. |

- **9 Emociones.** Culpa.
- **10 Cámara.** Como la anterior; el sitio limpio del suelo, iluminado desde abajo.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Sin cambios.
- **15 Transición.** La puerta se abre hacia dentro. → `crypt`
- **16 Recursos.** Arte `c1-threshold`. Sonido `amb-cavern`, tomas «sin aire».

## `c1_voice_plain` — Detrás de la puerta

- **1 Id.** `c1_voice_plain`
- **2 Lugar.** Último rellano.
- **3 Propósito.** Que quien no ha prometido nada oiga la pregunta original, sin saber de quién es.
- **4 Entrada.** Ninguna de las tres frases dichas.
- **5 Presentes.** Los cuatro héroes. El Hueco.
- **6 Entorno.** Como `c1_voice_promise`.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Susurro | | Cada uno dejó algo en la puerta. Un peine. Una navaja. Un zapato que no era de adulto. |
| 02 | hueco | — | C | Voz de Bastián, sin aire | | Siéntense, por favor. Han venido de muy lejos. |
| 03 | kael | | I | Contenido | | No es él. |
| 04 | hueco | — | C | Voz joven, desconocida, de nadie del reparto. Sin aire. Solo suena en esta escena | | ¿Hay alguien? |
| 05 | narrador | — | — | | | Lo pregunta como quien lo ha preguntado muchas veces y ya no espera que sí. |
| 06 | eldric | Muy despierto | D | Bajo, rápido | bond_told | No inventa nada. Repite a alguien. ¿A quién? No le contestéis. |

- **9 Emociones.** Pena por algo que debería dar solo miedo.
- **10 Cámara.** Como la anterior. En la 04 la luz bajo la puerta se detiene.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único. Es la única vez en el capítulo en que habla el primer guardián.
- **14 Estado.** Sin cambios.
- **15 Transición.** La puerta se abre hacia dentro. → `crypt`
- **16 Recursos.** Arte `c1-threshold`. Sonido `amb-cavern`, `vo-first-watch` (voz sin acreditar).
