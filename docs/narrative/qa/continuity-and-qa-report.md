# Informe de continuidad y calidad

Fecha: 22 de diciembre de 2026. Alcance: Capítulo I y lo que el Volumen I necesita de él.

## Qué se ha comprobado

| Comprobación | Cómo | Resultado |
|---|---|---|
| Los nodos citados existen | `check-narrative.mjs` | Sí: 68 nodos, 64 escenas, 665 líneas (12 son de las entradas a los encuentros) |
| Toda rama sigue o termina | Exploración de todos los estados | 36 955 estados; todos llegan a `act1` |
| También con lo que el motor hace hoy | La misma | Los mismos estados: el motor ya juega todos los desenlaces |
| Nadie habla ni se exige después de irse | La misma | Sin casos |
| Cada línea, elección y transición se usa alguna vez | La misma | Sin líneas mudas |
| Cada bandera se escribe y se lee donde dice | Script | 63 banderas. Para capítulos posteriores solo se comprueba que el destino existe |
| Mercaderes y premios del Acto I | Script, contra `items.ts` | Sin objetos del Acto II |
| Guion y grafo dicen lo mismo | Script: condiciones, estado, transiciones, recursos | Sí |
| El validador detecta fallos | Seis errores introducidos a propósito | Los seis |
| Mapas | `validateMapDef`, sobre `skirmishes.ts` | 4 de 4 |
| El texto existente no cambia | Comparación con `ashes-book.ts` | Las 8 escenas, idénticas |
| Esquema del grafo | Validador de JSON Schema externo | Sin errores |
| Nombres de terceros en texto nuevo | Búsqueda | Solo en la auditoría, que los señala |

## Revisión independiente

La hizo un agente que no escribió el material ni recibió conclusiones previas. Leyó entero el capítulo y lo contrastó con el código. Encontró 30 puntos; **se aceptaron los 30**.

| Nº | Hallazgo | Arreglo |
|---|---|---|
| 1 | `castBook` reescribiría las condiciones `party:` | Requisito y prueba en la hoja de ruta |
| 2 | Sylra reprochaba a Kael callar lo que había dicho | `c1_eve.03` |
| 3 | Noa dormía en casa y amanecía enterrada; el recuento daba cinco | `c1_morning.07` |
| 4 | Lope, cerca de dos explosiones y olvidado en la evacuación | Nuevas `c1_lost_relief.06b`, `c1_streets.06b`; dos poses |
| 5 | La soga «tiraba» después de cortarla | Condiciones y dos variantes |
| 6 | Sellar con Noa dentro, sin que nadie lo dijera | `c1_plan.05b` |
| 7 | El ataúd cargado desaparecía | Se deja en el cruce y lo sube un carro: `c1_coffin.carry.2`, `c1_morning.09b`. Motivo de Bastián en su ficha |
| 8 | Candela moría por unas palabras que quizá nadie dijo | `c1_lost_relief.01` |
| 9 | Bastián no preguntaba por su hija | `c1_won_truth.05b` |
| 10 | Candela prometida en la verja y ausente | `c1_gate_father.06b`, `c1_gate_formal.06b` |
| 11 | Hora de la soga | `c1_tower.05`, `.07` |
| 12 | En la derrota se citaba un gesto que no ocurrió | `c1_smoke.06` |
| 13 | Eldric sabía la regla de los siete inviernos sin oírla | Condición y variante |
| 14 | Ilvar, «el último» | `c1_won_full.01` |
| 15 | Encargo de audio con la frase equivocada | Manifiesto |
| 16 | La mañana de la victoria iba hacia atrás | Tres líneas y una variante |
| 17 | Puerta abierta a medianoche | `c1_square.01b`: lo manda el reglamento |
| 18 | El mercado ardía fuera de plano | `c1_hounds_open.04b`, `c1_market.01` |
| 19 | «Abridles» ganaba a defender las calles; rechazar a Candela no daba nada | `open` ya no da reputación; `refuse` da un antídoto |
| 20 | Tras sellar en derrota, epílogo de otra noche | Condición y variante |
| 21 | La muerte de Elías no pesaba y el tablero podía contradecirla | `c1_mine_full.02b`; el nombre se asigna al salir |
| 22 | La mina se cobraría dos veces | `skirmish` anula el pago del motor |
| 23 | Líneas que solo valen para un héroe | Cinco cambios, y tomas por suplente en la hoja de grabación |
| 24 | Parecido con obras conocidas | Anotado en la auditoría; decisión del proyecto |
| 25 | Voces grabadas que contradicen a los cultistas | Lista de las que se callan |
| 26–30 | Citas, sumas, consecuencias que faltaban y muletillas | Corregidas |

Los puntos 7 y 17 llevan un arreglo distinto del propuesto, porque el propuesto creaba otro problema: no se cruza una persecución con un ataúd al hombro, y un rastrillo que falla se cierra, no se abre.

**Los arreglos no han pasado una segunda revisión independiente**, solo las comprobaciones automáticas.

## En el libro (fases 1 a 6)

| Comprobación | Resultado |
|---|---|
| Todas las decisiones, en cualquier orden, con victoria y con derrota | Todas llegan al campamento; se cuentan todas las escenas incluidas |
| Cada escaramuza, con todos los grados que puede tener | Todas siguen; se cuentan también las escenas de derrota |
| Las cuatro escaramuzas, jugadas por bots | Se ganan y se pierden por sus propias reglas y dentro del reloj |
| Una escaramuza jugada en el navegador desde su página | Resultado y escena siguiente correctos, sin premios |
| Mercaderes: existencias según lo hecho, sin oro negativo, lo agotado no vuelve ni al recargar | Sí, por reglas y en el navegador |
| Vender el equipo de clase antes de elegirla | Daba oro de la nada; no se permite |
| Elegir clase después de comprar | Quitaba lo comprado y devolvía la poción gastada; corregido |
| Los siete finales V1–V4 y D1–D3 | Sí |
| Retirarse de la cripta, con cualquier plan | Lleva a `c1_retreat` y de ahí al campamento; jugado también en el navegador |
| La cripta sin nada hecho antes, o desde un libro anterior al capítulo | La de siempre, unidad a unidad |
| «Dejad el nombre», guardia quieto, sala conocida y campana | Cumplen su ficha por reglas; la primera, también en el navegador |
| Un libro guardado antes del capítulo | Sigue como antes |
| Un libro guardado con las escenas desdobladas de la fase 1 | Se abre, y dice lo mismo |
| Releer cualquier página de una partida entera | Dice lo que dijo la primera vez |
| Los 2 676 grupos posibles | Nadie se habla a sí mismo por ser suplente. Corregido `c1_gate.08`: Nilo negaba haber preguntado lo que acababa de preguntar |
| Un grupo sin ninguno de los cuatro héroes canónicos | Cada papel lo dice su suplente |
| Lectura en el navegador | Una página más larga que la hoja no seguía al texto; corregido |
| Otro lector avanza mientras se pasa la hoja | El libro perdía ese cambio (fallo anterior al capítulo); corregido |
| Planos, zonas, descubrimientos y efectos del storyboard | El generador comprueba que cubren todas las líneas, que la lámina es la que se enseña y que los efectos son los de la escena |
| Dos retratos, planos, zonas, plano de Brasal, «(Silencio)» y un descubrimiento, en el navegador | Sí, con ratón y con teclado; el descubrimiento no cambia la partida |
| Una frase devuelta por el Hueco | Sin nombre ni retrato, con la letra de quien la dijo, también si fue un suplente |
| Movimiento reducido | Sin empujes ni vibración |
| Los 51 efectos y los 9 temas sintetizados, medidos | Ninguno satura ni es inaudible. Falta juzgarlos de oído |
| Página larga a 1280×720 | Se lee y se decide sin desplazar nada a mano |
| Móvil apaisado (844×390 y 667×375) | El libro entero cabe; ningún botón queda fuera. Se desplaza dentro de la página lo que no cabe |
| Apertura, tinta, rasgado y página en blanco, en el navegador | Sí; con movimiento reducido, no aparecen |
| La campaña avanza mientras cae una hoja | La hoja siguiente no caía nunca y el libro quedaba atascado; corregido |
| Una lámina se repinta o se sustituye | El generador falla y dice qué escenas hay que volver a medir |

## Coherencia por preguntas

| Pregunta | Respuesta |
|---|---|
| ¿Alguna elección no cambia nada? | Dos, a propósito: `leave` en el ataúd y en la torre |
| ¿Hay una opción siempre mejor? | No se conoce ninguna tras el arreglo 19. Falta verlo con jugadores |
| ¿Alguna derrota obliga a repetir? | No |
| ¿Puede un jugador solo cerrar la campaña? | No, según las reglas. La votación aún no existe |
| ¿Se acaba el capítulo sin combatir antes de la cripta? | Sí, y también habiendo perdido todo |

## Lo que no está comprobado

- **Economía con personas.** Si 25 a 100 de oro dan para una decisión que importe, solo se sabrá jugando.
- **Equilibrio con personas.** Las escaramuzas están simuladas con bots ([medidas](../volumes/volume-01/chapter-01/encounters/encounters.md#equilibrio-medido)), no jugadas por gente.
- **Duración.** 42 minutos de voz si sonase todo; los 90 a 150 del capítulo son una estimación.
- **Lectura en voz alta** por actores, y prueba con jugadores.
- **Láminas y sonido:** encargados, no producidos.

## Pendiente de decisión

1. Nombres de terceros que siguen en el código y en `docs/guiones/`: [auditoría](../canon/canon-audit.md).
2. Renombrar o no *huecos*.
3. Presupuesto de láminas y voces.
