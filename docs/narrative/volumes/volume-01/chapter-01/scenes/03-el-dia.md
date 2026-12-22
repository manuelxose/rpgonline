# Secuencia 3 — Un día, tres sitios

De la mañana al anochecer. Hay tiempo para dos de los tres.

## `c1_morning` — Desde dentro

- **1 Id.** `c1_morning`
- **2 Lugar.** Camposanto de Brasal.
- **3 Propósito.** Poner la amenaza a plazo y abrir los tres hilos, cada uno con una cara.
- **4 Entrada.** `c1_migas` o `c1_hounds_lost`.
- **5 Presentes.** Los cuatro héroes, Jimena, Lope, Candela, Bastián.
- **6 Entorno.** Nichos de los guardianes en la boca de la escalera, abiertos. Las losas, tiradas **hacia fuera**. Pisadas de ceniza que suben hasta el último peldaño y se dan la vuelta. La nieve, derretida en círculo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Frío | | Las losas de los nichos están en el suelo, con la cara buena hacia arriba. Quien las ha tirado estaba dentro. |
| 02 | sylra | Sigue las pisadas con el dedo, sin tocarlas | I | | | Suben. Llegan aquí. Esperan un buen rato. Y bajan. |
| 03 | kael | Mira la escalera | I | | | Han venido a ver si llegaba alguien. |
| 04 | bastian | Abrigo negro, impecable, sin dormir | D | De usted, más bajo | fuero_paid | Creí que teníamos un acuerdo. |
| 05 | bastian | Igual | D | De usted, más bajo | !fuero_paid | Ya lo han visto. Ahora les pido que no lo cuenten. |
| 06 | eldric | Palma en la piedra | D | | | Esta noche volverán a subir, y con más ganas. Lo que está caliente dilata, señor Arce. |
| 07 | jimena | Llega a zancadas · pañuelo rojo | D | Sin saludo |  | Fiel. Se ha venido abajo el Siete. El temblor de anoche lo dejó tocado y se ha caído con el turno del alba dentro. Son cuatro. Una es tu hija. |
| 08 | bastian | Se agarra a la verja | D | Sin voz | | ¿Cuántos turnos…? ¿Quién está con ella? |
| 09 | lope | Tira de la capa a Maelis | I | En secreto | | La soga de la torre se mueve. Si os lo enseño, ¿me decís vosotros por qué? |
| 09b | narrador | — | — | Sin subrayar | coffin_carried | Junto a la verja hay un ataúd que ha subido el carro del pan. Lope lee la placa. No dice nada. Bastián lo ve leerla. |
| 10 | candela | Junto a los nichos vacíos · vela apagada en la mano | D | Serena | | Hijos. Yo os puedo enseñar cómo se les habla. Pero se aprende sentada y con tiempo. |

- **9 Emociones.** Bastián se rompe un instante; hay que verlo. El resto tira de los héroes en tres direcciones.
- **10 Cámara.** Panorama. Los tres rostros entran por tres lados de la página.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** Conoce a `jimena`, `candela`.
- **15 Transición.** El mapa del pueblo se despliega sobre la lámina. → `c1_hub`
- **16 Recursos.** Arte `c1-niches`, retratos `who-jimena`, `who-candela`, `who-bastian`, `who-lope`. Sonido `amb-graveyard`, `sfx-rumble`.

## `c1_hub` — Un día

- **1 Id.** `c1_hub`
- **2 Lugar.** Brasal, sobre el mapa.
- **3 Propósito.** Hacer elegir con el tiempo, no con la moral.
- **4 Entrada.** Tras `c1_morning`.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** Plano del pueblo a tinta; tres señales encendidas: bocamina, torre, calle Cereros. En una esquina, un sol que baja.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Neutro | | Queda un día de luz. Da para dos sitios, si nadie se entretiene. |
| 02 | kael | Mira hacia la bocamina | I | | | Los vivos primero. |
| 03 | eldric | Mira hacia la torre | D | | | Los vivos estarán menos vivos mañana si esta noche no sabemos qué sube. |
| 04 | maelis | Entre los dos | I | | | Tenéis razón los dos. Es lo peor que podía pasar. |

- **9 Emociones.** Desacuerdo entre gente razonable.
- **10 Cámara.** Mapa desplegado; al enfocar un sitio, la voz del que lo pide se oye de lejos.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| mine | La galería del Siete: sacar a los que siguen dentro | | grupo | Encuentro `c1_e3` |
| tower | La torre: averiguar quién tira de la soga | | grupo | Investigación |
| vigil | La cerería de Candela: aprender a hablarles | | grupo | Conversación y lista |

- **12 Juego.** Plano del pueblo con tres señales, y los mismos tres botones **[hay]**.
- **13 Resultados.** Tres.
- **14 Estado.** Sin cambios.
- **15 Transición.** La señal elegida arde y las otras bajan. → `c1_mine`, `c1_tower` o `c1_vigil`
- **16 Recursos.** Arte `c1-town-map`. Sonido `amb-square`, `sfx-ink`.

## `c1_mine` — Una escalera que baja

- **1 Id.** `c1_mine`
- **2 Lugar.** Bocamina y galería del Siete.
- **3 Propósito.** Poner nombre a los que están dentro antes de medir si se llega.
- **4 Entrada.** `c1_hub` o `c1_hub_late › mine`.
- **5 Presentes.** Jimena, los cuatro héroes; dentro, Noa, Rufo, la Chata y Elías.
- **6 Entorno.** Vigas partidas, polvo. Un tablero con chapas numeradas: cuatro vueltas del revés. Se oyen golpes: tres, pausa, tres. Sube agua tibia.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | jimena | Pasa la mano por las chapas | D | Al grano | | Noa. Rufo, que tiene una pierna debajo de una viga. La Chata. Y Elías, que se jubilaba en marzo. |
| 02 | jimena | Señala el agua | D | | | Eso que sube no es solo agua. Hace años se nos ahogó una veta con gente dentro. Siguen queriendo sacar a alguien. A quien sea. |
| 03 | noa | — (voz tras el derrumbe) | C | Lejos, entera | | ¡Jimena! ¡Cuatro! ¡Estamos los cuatro! ¡Y deja de dar golpes, que me cae tierra en la lámpara! |
| 04 | jimena | Cierra los ojos un segundo | D | | | Esa es. |
| 05 | kael | Se quita la capa | I | | | ¿Cuánto? |
| 06 | jimena | Le da un pico | D | | | El agua sube a golpes. Diez más, y no hay galería. Si queréis pensároslo, pensáoslo andando. |
| 07 | liss | Mete la mano en el agua | I | Calma | party:liss | Tira hacia dentro. No la miréis mucho rato. |
| 08 | silvia | La tinta de los brazos se mueve | I | Extraño afecto | party:silvia | No es mar. Pero ha oído hablar de él. |

- **9 Emociones.** Prisa sin gritos. Jimena no pide por favor porque no se le ocurre.
- **10 Cámara.** Lámina de entrada a mazmorra. Las cuatro chapas en primer plano; se enderezan una a una si se rescata a su dueño.

**11 Elecciones.** Ninguna.

- **12 Juego.** Lanza `c1_e3` (rescate).
- **13 Resultados.** Los del encuentro.
- **14 Estado.** `went_mine`.
- **15 Transición.** Descenso al tablero. → `c1_e3`
- **16 Recursos.** Arte `c1-mine`, retratos `who-jimena`, `who-noa`. Sonido `amb-mine`, `sfx-knock-three`, `mus-count`.

## `c1_mine_full` — Cuadra

- **1 Id.** `c1_mine_full`
- **2 Lugar.** Bocamina. Tarde.
- **3 Propósito.** La única alegría entera del capítulo.
- **4 Entrada.** `c1_e3` ganado (tres fuera; la cuarta sale detrás).
- **5 Presentes.** Noa, Jimena, los cuatro héroes, Rufo; Elías, salvo en la costosa.
- **6 Entorno.** Gente sentada en el barro, riéndose sin motivo. Noa cuenta con el dedo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | noa | Empapada · señala uno por uno | I | Jadeo, triunfo | !grade:costly | Rufo. Chata. Elías. Y yo la última. Cuadra. |
| 01b | noa | Empapada · el dedo se le queda en el aire | I | Se atasca al contar | grade:costly | Rufo. Chata. Yo. Falta Elías. No cuadra. Dejadme contar otra vez. |
| 02b | jimena | Tiende la mano hacia el tablero | D | Seca; no la mira | grade:costly | Se jubilaba en marzo. Dame su chapa. No, dámela a mí. |
| 02 | elias | Sentado en un cubo, sin botas | D | | !grade:costly | Con lo bien que me venía a mí morirme en martes. |
| 03 | jimena | Le da a Noa un golpe en la nuca, y no aparta la mano | D | | | La próxima vez sales cuando yo lo diga. |
| 04 | noa | Se le va la risa | I | Baja | | Jimena. Al fondo hay un tabique nuestro. De hace un año. Se oye rezar detrás. |
| 05 | jimena | Mira a los héroes | D | Le cuesta | | Lo mandé cegar yo. Da a la cripta. Tengo pólvora para cegarla mejor. Cuando queráis hablarlo, sé dónde vivo. |
| 06 | torvald | Mira el hacha, mira a Jimena | I | Cauto | party:torvald | Tormo. ¿Tu padre era leñador, por casualidad? No, nada. Luego. Luego lo hablamos. |

- **9 Emociones.** Euforia; al final, la siguiente puerta.
- **10 Cámara.** Panorama luminoso, el más claro del capítulo. Las cuatro chapas, del derecho.

**11 Elecciones.** Ninguna.

- **12 Juego.** Oro: 25 por rescatado **[hay]** en misión; en el libro, 75.
- **13 Resultados.** Completa o costosa (muere Elías).
- **14 Estado.** `noa_safe`, `siete_ally`.
- **15 Transición.** Según quede luz. → `c1_hub_late` o `c1_dusk`
- **16 Recursos.** Arte `c1-mine-out`. Sonido `amb-dawn`, `sfx-tag-turn`, `mus-count` (resuelto).

## `c1_mine_partial` — La última

- **1 Id.** `c1_mine_partial`
- **2 Lugar.** Galería, al otro lado del último derrumbe.
- **3 Propósito.** Que una frase de consuelo tenga dueño.
- **4 Entrada.** `c1_e3` perdido, pero con dos mineros fuera **[falta]** (grado parcial; sin él, se usa `c1_mine_lost`).
- **5 Presentes.** Jimena, los cuatro héroes; tras la roca, Noa y Elías.
- **6 Entorno.** Un hueco del tamaño de una mano. Por él se ve la luz de un candil, no a quien lo lleva.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | noa | — (tras la roca) | C | Serena, demasiado | | Rufo y la Chata, ¿están? Bien. Dos y dos. |
| 02 | jimena | Los dedos metidos en el hueco | D | | | ¡No te muevas de ahí! |
| 03 | noa | — (tras la roca) | C | | | Si me quedo, me mojo. Aquí detrás hay un paso. Está seco y hace calor. Elías dice que huele a iglesia. |
| 04 | noa | — (tras la roca) | C | **Frase clave.** Se ríe un poco | | Yo salgo la última. Es la norma. |
| 05 | narrador | — | — | | | La luz del candil se aparta del hueco. |
| 06 | martino | Una mano en la roca | I | Cuando ella ya no puede oírlo | party:martino | Yo salí el último. No se lo recomiendo a nadie. |

- **9 Emociones.** Impotencia. Ella está más tranquila que ellos.
- **10 Cámara.** Negro con un punto de luz. El texto ocupa la página de la izquierda; a la derecha solo está el hueco.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| promise | «Volvemos a por vosotros.» | | grupo | Una promesa dicha hacia abajo |
| silent | No prometer nada; dejar una cuerda atada | | grupo | Ningún consuelo. Ninguna deuda |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| promise.1 | kael | Boca pegada a la roca | I | **Frase clave.** Firme; grabar también susurrada y sin aire | | Volvemos a por vosotros. |
| promise.2 | narrador | — | — | | | Al otro lado, alguien repite la frase en voz baja. No parece Noa. |
| silent.1 | sylra | Ata la cuerda, tira dos veces | I | | | Si quiere subir, tendrá por dónde. |
| silent.2 | jimena | No los mira | D | | | Podíais haberle dicho algo. |

- **12 Juego.** Oro 50.
- **13 Resultados.** Parcial. Noa y Elías siguen vivos y bajan.
- **14 Estado.** `noa_missing`, `siete_ally`; con `promise`, `said_return`.
- **15 Transición.** El punto de luz desaparece. → `c1_hub_late` o `c1_dusk`
- **16 Recursos.** Arte `c1-mine-gap`. Sonido `amb-mine`, `sfx-rock-settle`, eco de `c1_mine_partial.promise.1`.

## `c1_mine_lost` — Cuatro chapas

- **1 Id.** `c1_mine_lost`
- **2 Lugar.** Bocamina, bajo la lluvia.
- **3 Propósito.** Derrota que cierra una puerta y deja otra abierta sin decirlo.
- **4 Entrada.** `c1_e3` perdido.
- **5 Presentes.** Jimena, los cuatro héroes.
- **6 Entorno.** La galería escupe agua. Tablero de chapas. Bastián no está: nadie ha ido a decírselo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | Sin adorno | | El agua os saca a vosotros. Un rato después escupe a Rufo y a la Chata, azules y vivos. Y a nadie más. |
| 02 | jimena | Ante el tablero, no toca las chapas | D | Hueca | | Se han metido hacia dentro. Los he oído. Hacia dentro, Dios bendito, donde el tabique. |
| 03 | maelis | De rodillas en el barro | I | | | Entonces siguen vivos. |
| 04 | jimena | Se vuelve | D | Fría | | Eso es lo que me preocupa. |
| 05 | narrador | — | — |  |  | Por la rendija todavía llega una voz, pequeña y muy clara: «Yo salgo la última. Es la norma». |

- **9 Emociones.** Rabia contenida; Jimena necesita a alguien a quien culpar y los tiene delante.
- **10 Cámara.** Plano corto de cuatro chapas del revés; dos se enderezan, dos no. Gotas.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| promise | Gritar por la rendija: «Volvemos a por vosotros.» | | grupo | Una promesa dicha hacia abajo |
| silent | Quedarse con Jimena hasta que ella hable | | grupo | Ninguna deuda; la rabia baja un grado |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| promise.1 | kael | Ronco | I | **Frase clave** | | Volvemos a por vosotros. |
| promise.2 | jimena | | D | | | Eso le dije yo a mis hermanos. |
| silent.1 | narrador | — | — | | | Pasa un cuarto de hora. |
| silent.2 | jimena | Se guarda las chapas en el bolsillo | D | | | Idos. Mañana os odiaré con más orden. |

- **12 Juego.** Herida 1 a todos.
- **13 Resultados.** Derrota. Rufo y la Chata, fuera. Noa y Elías bajan hacia la cripta.
- **14 Estado.** `noa_missing`, `siete_grudge`; con `promise`, `said_return`.
- **15 Transición.** Lluvia. → `c1_hub_late` o `c1_dusk`
- **16 Recursos.** Arte `c1-mine`. Sonido `amb-rain`, `sfx-tag-turn` (seco).

## `c1_tower` — Dos tirones

- **1 Id.** `c1_tower`
- **2 Lugar.** Torre de la guardia.
- **3 Propósito.** Descubrir quién toca, con el cuerpo antes que con las palabras.
- **4 Entrada.** `c1_hub` o `c1_hub_late › tower`.
- **5 Presentes.** Lope, los cuatro héroes; al otro extremo, Anselmo.
- **6 Entorno.** Escalera de caracol. La torre está hueca hasta mucho más abajo del suelo. La soga cruza un agujero redondo en las losas y sigue. Sube aire caliente. En la pared, a lápiz, una partida de tres en raya sin acabar.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | lope | Sube delante, de dos en dos | I | Guía profesional | | Cuidado con el once, que está suelto. Mi abuelo decía que era para los ladrones. |
| 02 | narrador | — | — | Asombro | | La campana está arriba. La soga, en lugar de acabar en el suelo, lo atraviesa. |
| 03 | eldric | Asomado al agujero | D | | | Treinta brazas. Quizá más. Esto no es una torre, es un pozo con sombrero. |
| 04 | narrador | — | — | Muy quieto | | La soga se tensa. Dos tirones. Se afloja. |
| 05 | lope | Se cruza de brazos, desafiante | I | Que no se note |  | Eso lo hace a las horas en punto. Yo le contesto. Dos también. Nunca se lo he dicho a nadie porque luego te miran raro. |
| 06 | maelis | A su altura | D | | | ¿Quién crees que es, Lope? |
| 07 | lope | Se ajusta la gorra | I |  |  | Mi abuelo daba las horas. A las siete, que era cuando cenaba, tira más flojo. No sé. Vosotros sois los mayores. |
| 08 | orsen | La mano en el bronce, sin tocarla fuerte | D | Oficio | party:orsen | Anoche no fue a muerto. Nueve, pausa. Eso es a relevo. Este hombre lleva tres años pidiendo que lo sustituyan. |
| 08b | liss | Mira el agujero | D | Pausada | party:orsen+party:liss | Yo también guardaba sola. Uno solo no es una guardia. Es un castigo. |
| 08c | orsen | Se rasca la oreja mala | I | Se le ocurre mientras lo dice | party:orsen+party:liss | En Halden éramos seis para la misma cuerda. Y dormíamos. |
| 09 | sabeth | Al agujero | D | De vecina | party:sabeth | Buenas tardes, Anselmo. Que dice el niño que comas. |

- **9 Emociones.** Lope sabe la verdad y necesita que otro la diga.
- **10 Cámara.** Página vertical: la soga ata las dos escenas, la torre arriba y negro abajo. La soga se mueve cada pocos segundos.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| answer | Contestar: dos tirones, y luego uno más | | grupo | Abajo sabrán que alguien viene |
| cut | Cortar la soga | | grupo | No habrá más toques esta noche. Lope no lo perdona |
| leave | No tocarla | | grupo | Nada cambia |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| answer.1 | narrador | — | — | | | Tres. Pasa un momento largo. Después la soga empieza a temblar, y no para. |
| answer.2 | lope | Le brillan los ojos | I | | | Eso no lo había hecho nunca. |
| cut.1 | narrador | — | — | Seco | | La soga cae. Tarda tanto en llegar abajo que a Lope le da tiempo a daros la espalda. |
| cut.2 | lope | De espaldas | I | Pequeño | | Era la única cosa que contestaba. |
| leave.1 | sylra | Se aparta | D | | | No se tira de lo que no se ve. |

- **12 Juego.** Investigación en el libro **[hay]**. Descubrimiento oculto: el tres en raya; si se toca, aparece una equis nueva en el siguiente paso por la torre.
- **13 Resultados.** Tres.
- **14 Estado.** `went_tower`; `rope_answered` o `rope_cut`.
- **15 Transición.** Lope levanta una tabla del rellano. → `c1_lot`
- **16 Recursos.** Arte `c1-tower`, retrato `who-lope`. Sonido `amb-tower`, `sfx-rope-two`, `sfx-rope-fall`.

## `c1_lot` — La ficha

- **1 Id.** `c1_lot`
- **2 Lugar.** Rellano de la campana.
- **3 Propósito.** Convertir un misterio en un problema: ahora se sabe algo de alguien que no lo sabe.
- **4 Entrada.** Tras `c1_tower`.
- **5 Presentes.** Lope, los cuatro héroes.
- **6 Entorno.** Un hueco bajo la tabla: caja de lata, cuaderno, una ficha de plomo como la de los héroes con una marca de cera roja y, rayado con un clavo, un candil.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | lope | Saca la caja como quien enseña un nido | I | | | Era de él. No sé leer su letra. Bueno, sí. Pero no la entiendo. |
| 02 | eldric | Lee a la luz del ventanuco | D | Lee sin interpretar | | «Noche nueve. No baja nadie. Bastián dice que la bolsa salió vacía y yo le vi la mano.» |
| 03 | eldric | Pasa hoja | D | Más despacio | | «Es la chica. La he visto cruzar la plaza cantando con el candil. Diecinueve tiene.» |
| 04 | eldric | Última hoja | D | Se le quiebra el tono docto | | «Yo tengo sesenta y ocho y las manos hechas. Mañana ato la soga y bajo a decirles que esperen. A Lope que no le digan que me he ido sin avisar que le estoy avisando.» |
| 05 | lope | No llora | I | | | ¿Cuándo pensaba avisarme? |
| 06 | narrador | — | — | | | La ficha tiene cuarenta y cuatro muescas. Sobre el plomo alguien ha rayado un candil pequeño, como el que llevan las lampareras del Siete. |
| 07 | nilo | Sentado en el suelo, blanco | D | Sin adornos, por una vez | party:nilo | Yo estaba en ese tejado. Vi cómo se la guardaba. Creí que era la mía, y me fui de Brasal esa misma noche. No dije nada a nadie. |
| 08 | kael | Mira a Nilo, no lo acusa | I | | party:nilo+party:kael | Lo dices ahora. |

- **9 Emociones.** Pena de Lope, vértigo de los demás. Nadie dice «Noa» en voz alta.
- **10 Cámara.** Primeros planos de objetos sobre madera. La letra del cuaderno es ilustración sin texto legible; lo lee la voz.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| take | Llevarse la ficha | | grupo | Es la prueba. Bastián echará en falta que nadie la tenga |
| leave | Volver a dejarla bajo la tabla | | grupo | Lo sabéis, y no podréis demostrarlo |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| take.1 | lope | Le cierra los dedos a Maelis sobre el plomo | I | Muy serio | | Os la presto. Que conste que es prestada. |
| leave.1 | maelis | Coloca la tabla | D | | | Es de tu familia. Cuando quieras contarlo, lo cuentas tú. |
| leave.2 | lope | Se sienta encima de la tabla | I | | | Tengo once años. ¿A mí quién me va a hacer caso? |

- **12 Juego.** Ninguno.
- **13 Resultados.** Prueba o discreción.
- **14 Estado.** `lot_known`; con `take`, `has_lot`.
- **15 Transición.** Según quede luz. → `c1_hub_late` o `c1_dusk`
- **16 Recursos.** Arte `c1-lot`. Sonido `sfx-plank`, `sfx-page`, `mus-watch` (solo cuerda).

## `c1_vigil` — Cuarenta y tres

- **1 Id.** `c1_vigil`
- **2 Lugar.** Cerería de Candela, calle Cereros.
- **3 Propósito.** Aprender a hablar con los muertos y decidir cuánto se les promete.
- **4 Entrada.** `c1_hub` o `c1_hub_late › vigil`.
- **5 Presentes.** Candela, los cuatro héroes.
- **6 Entorno.** Cuarenta y tres velas en una repisa, de alturas distintas, todas encendidas. Un hueco al final. Dos sillas juntas frente a la repisa; una, brillante por el uso.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | candela | Sentada en la silla gastada · palmea la otra | D | Dulce | | Las enciendo yo todas. Tardo una hora. A mi hermano lo dejo para el final, que siempre fue de levantarse tarde. |
| 02 | maelis | De pie, no se sienta | I | | | ¿Cuántos son? |
| 03 | candela | Los mira | D | Lo dice como se da la hora | | Cuarenta y tres. Uno cada siete inviernos, y ninguno ha subido. Ya está. Ya lo habéis oído. ¿A que no se ha caído el techo? |
| 04 | kael | Se le va la mano al broche | I | | | Hernán. El último se llamaba Hernán. |
| 05 | candela | Tarda en encontrar la voz | D | | | Hernán Urz. ¿Quién te ha dicho a ti ese nombre? |
| 06 | kael | Le sostiene la mirada | I | Peor que un golpe | party:kael | Le llevé el petate hasta la puerta. |
| 06b | kerra | Apoyada en la puerta | D | Sin burla | party:kael+party:kerra | ¿Pesaba? |
| 06c | kael | — | I | Tarda | party:kael+party:kerra | No. Llevaba una muda. Pensaba volver. |
| 07 | sylra | Señala la repisa | I | | !party:kael | Lo pone en la cera. Alguien lo ha escrito con la uña muchas veces. |
| 08 | candela | Enciende una vela con otra | D | Maestra | | Abajo os darán el alto. Preguntan «¿Quién va?», y se contesta «El relevo». «¿Qué traes?» «Mi nombre.» «Pues déjalo en la puerta y pasa.» |
| 09 | candela | | D | | | Eso los calma. Llevan mucho tiempo esperando oírlo. Pero no se dice de mentira, hijos. Lo de mentira también lo oyen. |
| 10 | aldous | Los brazos caídos | I | | party:aldous | Yo pregunto el nombre cuando despiertan. Aquí lo piden para que no lo hagan. |
| 10b | martino | La mano sobre las placas, para que no suenen | I | De igual a igual | party:martino | Yo paso lista cada noche. Diez. Contesto yo por todos. |
| 11 | eldric | Ha contado las velas dos veces | I | Muy bajo | party:eldric | Tuve esta lista en las manos. Hace mucho. No me aprendí ni uno. |
| 11b | ismere | Una mano en la bandolera | D | Casi sin voz | party:eldric+party:ismere | Uno de los míos repite: «Al doce no lo esperéis». ¿Qué ponía en su lista? |
| 11c | eldric | Cierra los ojos para verlo | I |  | party:eldric+party:ismere | Una mancha de agua. Creí que era un descuido. |
| 12 | silvia | Mira las dos sillas | I | | party:silvia+party:dorrin | Qué bajitas son. Yo la recordaba más alta. |

- **9 Emociones.** Ternura que da miedo. Candela no se oye a sí misma.
- **10 Cámara.** Diálogo con fondo de velas; cada línea de Candela enciende una. El hueco de la repisa no se señala.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| promise | «Alguien se quedará.» | | grupo | Candela os da la fórmula y un amuleto. La frase queda dicha |
| refuse | «No vamos a dejar a nadie ahí abajo.» | | grupo | Candela se cierra. No hay fórmula |
| read | Pedirle que lea la lista en voz alta, entera | !half_day | grupo | Se va la tarde. Quedan cuarenta y tres nombres dichos de día |

**Desenlaces.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| promise.1 | maelis | Lo dice para consolarla | I | **Frase clave.** Grabar también susurrada y sin aire | | Alguien se quedará. |
| promise.2 | candela | Le besa las manos | D | | | Dios te lo pague. No, Dios no. Te lo pagaremos nosotros. |
| promise.3 | narrador | — | — | Lento | | La llama de la vela más alta se inclina hacia vosotros. No hay corriente. |
| refuse.1 | candela | Sopla la cerilla | D | Sin enfado | | Entonces bajad con hierro, como todos los que no saben qué decir. |
| refuse.2 | candela | Deja un frasco en la silla vacía | D |  |  | Llevaos esto, para la fiebre. Eso no se lo niego a nadie. |
| refuse.3 | candela | Da la espalda | D |  |  | Cerrad al salir. Que luego se me apagan. |
| read.1 | candela | Abre un cuaderno que no necesita | D | Al principio, segura |  | Ilvar, hijo de la Tejera. Diecisiete años. Sancha Romero. Pedro el Mozo. Luis del Horno, que no sabía silbar… |
| read.2 | narrador | — | — | Elipsis |  | Al número veinte ha dejado de sonar a oración. En el veintinueve, Aldara, la que se tragó la ficha, no se ríe nadie. Al treinta tiene que parar. |
| read.3 | candela | Mira las velas como si las contase por primera vez | D | Rota | | Yo les canté. A nueve de ellos les canté yo. |
| read.4 | narrador | — | — | | | Cuando acaba es de noche. Os escribe la fórmula en un papel, sin pedir nada a cambio. |

- **12 Juego.** `promise` da un amuleto de guarda a Maelis (o suplente) y `refuse`, un antídoto **[hay]**. Tras `promise` o `read`, su cerería vende dos antídotos **[hay]**; con `refuse` cierra.
- **13 Resultados.** Fórmula con deuda, sin fórmula, o fórmula a cambio del día.
- **14 Estado.** `went_vigil`; `vela_promise` + `knows_formula`, `vela_refused`, o `names_read` + `knows_formula`.
- **15 Transición.** `read` lleva directamente a `c1_dusk`; las otras, según quede luz. → `c1_hub_late` o `c1_dusk`
- **16 Recursos.** Arte `c1-vigil`, retrato `who-candela`. Sonido `amb-candles`, `sfx-match`, `mus-vigil`.

## `c1_hub_late` — Medio día

- **1 Id.** `c1_hub_late`
- **2 Lugar.** Brasal, sobre el mapa. Primera hora de la tarde.
- **3 Propósito.** Que la segunda elección sea también una renuncia.
- **4 Entrada.** Al volver del primer sitio, salvo si se leyó la lista entera.
- **5 Presentes.** Los cuatro héroes.
- **6 Entorno.** El mismo mapa; una señal apagada y el sol a media altura.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Queda luz para un sitio más. En el otro van a esperaros en vano. |
| 02 | kael | Mira hacia la bocamina | I | Apremiante | !went_mine | En el Siete siguen dando golpes. Cada vez más separados. |
| 03 | sylra | Mira hacia la torre | D | | !went_tower | El crío está sentado en la escalera de la torre. Se ha traído merienda para cinco. |
| 04 | maelis | Mira hacia Cereros | I | | !went_vigil | La cerera ha dejado la puerta entornada. |

- **9 Emociones.** Cansancio. Ya se nota lo que no se va a hacer.
- **10 Cámara.** Como `c1_hub`, con luz más baja.

**11 Elecciones.**

| Elección | Botón | Si | Quién decide | Qué mueve |
|---|---|---|---|---|
| mine | La galería del Siete | !went_mine | grupo | Encuentro `c1_e3` |
| tower | La torre | !went_tower | grupo | Investigación |
| vigil | La cerería de Candela | !went_vigil | grupo | Conversación |

- **12 Juego.** Igual que `c1_hub`.
- **13 Resultados.** Dos posibles.
- **14 Estado.** `half_day`.
- **15 Transición.** Igual que `c1_hub`. → `c1_mine`, `c1_tower` o `c1_vigil`
- **16 Recursos.** Arte `c1-town-map`. Sonido `amb-square`, `sfx-ink`.

## `c1_dusk` — Lo que no se hizo

- **1 Id.** `c1_dusk`
- **2 Lugar.** Plaza del Fuero. Anochece.
- **3 Propósito.** Cobrar la renuncia sin regañar.
- **4 Entrada.** Al volver del segundo sitio, o tras leer la lista.
- **5 Presentes.** Los cuatro héroes; vecinos.
- **6 Entorno.** Persianas que bajan una hora antes que ayer. Alguien ha dejado cubos llenos en cada puerta.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | narrador | — | — | | | Brasal cierra temprano. Nadie os pregunta qué habéis averiguado. Os miran los pies, por si traéis ceniza. |
| 02 | narrador | — | — | | !went_tower | Lope ha dejado en la fuente cinco rebanadas envueltas en un pañuelo. Faltan los bordes de una. |
| 03 | narrador | — | — | | !went_vigil | En la calle Cereros la puerta entornada está cerrada. Por debajo se ve luz. |
| 04 | sylra | Olfatea el aire | D | | | Esta noche suben. Se huele. |

- **9 Emociones.** Culpa doméstica: una merienda, una puerta.
- **10 Cámara.** Panorama azul. Las luces son de otros.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único; si no se fue a la mina, sigue `c1_dusk_mine`.
- **14 Estado.** Sin cambios.
- **15 Transición.** → `c1_dusk_mine` o `c1_market`
- **16 Recursos.** Arte `c1-square` (anochecer). Sonido `amb-street-night`, `sfx-shutters`.

## `c1_dusk_mine` — Dejaron de dar golpes

- **1 Id.** `c1_dusk_mine`
- **2 Lugar.** Plaza del Fuero.
- **3 Propósito.** Decir lo que pasó en el sitio al que no se fue.
- **4 Entrada.** `c1_dusk` sin haber ido a la mina.
- **5 Presentes.** Jimena, Bastián, los cuatro héroes.
- **6 Entorno.** Jimena cruza la plaza cubierta de barro. Dos camillas detrás. Bastián espera en los escalones, con el abrigo de Noa en el brazo.

**7–8 Narración y diálogo.**

| Nº | Voz | Retrato y pose | Pos. | Dirección | Si | Texto |
|---|---|---|---|---|---|---|
| 01 | jimena | No se detiene | D | Ronca | | A las cuatro dejaron de dar golpes. Rufo y la Chata, vivos. Elías y Noa se metieron hacia dentro a buscar aire. |
| 02 | bastian | El abrigo en el brazo | D | Educado hasta el espanto | | Muchas gracias, Jimena. ¿Quiere sentarse? |
| 03 | jimena | A los héroes, sin levantar la voz | D | | | Cuatro personas más con un pico. No hacía falta más. |

- **9 Emociones.** Nadie grita. Bastián se ha quedado sin protocolo que aplicar.
- **10 Cámara.** Retratos sobre negro. El abrigo, en primer plano, sin moverse.

**11 Elecciones.** Ninguna.

- **12 Juego.** Ninguno.
- **13 Resultados.** Único.
- **14 Estado.** `noa_missing`, `siete_grudge`.
- **15 Transición.** → `c1_market`
- **16 Recursos.** Arte `c1-square` (anochecer), retratos `who-jimena`, `who-bastian`. Sonido `amb-street-night`, `mus-count` (sin resolver).
