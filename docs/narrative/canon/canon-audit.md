# Auditoría del canon

Fuentes revisadas: `ashes-book.ts`, `ashes-narration.ts`, `units.ts`, `items.ts`, `crypt.ts`, `lines.json`, `MISIONES.md`, `REGLAMENTO.md`, `CAMPANA.md`, `HEROES.md`, `NARRACION.md`, `ART-BIBLE.md` y los retratos aprobados.

## 1. Canon que se respeta tal cual

1. Bajo **Brasal** arde el **Ascua Primera**, último rescoldo de un dios del fuego anterior a los reyes. (Es lo que *se cuenta*. La verdad está en [Verdad y cronología](../worldbuilding/truth-and-timeline.md).)
2. El **Hueco** es un hambre sin cuerpo que roe la piedra y «ha empezado a hablar con la voz de sus guardianes».
3. Una noche las campanas suenan solas; el campanero lleva tres inviernos muerto; cuatro forasteros preguntan por la escalera del cementerio.
4. Los nichos de la cripta se abren **desde dentro**. Varkhul «fue el mejor de los guardianes. Por eso fue el primero».
5. Tras la cripta se abren tres caminos (calderas, lago, bosque), gane quien gane.
6. Si la cripta se pierde, el humo entra en Brasal y se cierran las tres calles más cercanas al cementerio.
7. El pozo de Vallegrís baja al Ascua: «el bosque y la cripta son el mismo sitio visto desde dos puertas».
8. Los cuatro sueñan con una silla muy alta y alguien que les pide, con mucha educación, que se sienten.
9. En una garita del collado alguien contó días y paró en **doscientos once**.
10. En el final hay un trono vacío, y alguien acaba sentándose.
11. El sol hueco de ocho rayos es el signo de la llama perdida (`ART-BIBLE.md`).
12. Voces grabadas: el guardia hueco habla de juramento y de alivio («Relevo… por fin…»); Varkhul, como rey («¡Aún queda fuego en este rey!»).

El punto 12 es la raíz de todo lo nuevo: las voces ya decían que esos muertos **esperan un relevo**.

## 2. Incoherencias encontradas y cómo se resuelven

| # | Choque | Resolución |
|---|---|---|
| 1 | Varkhul es «el mejor de los guardianes» (libro) y «rey caído» con trono (`units.ts`, voz) | Las dos cosas. Último rey de Brasal; dejó la corona para guardar la puerta. Lo que llaman trono es el **banco de guardia**, demasiado ancho para uno. En `crypt.ts` el trono ya ocupa dos casillas. |
| 2 | Primero en caer: Varkhul (libro) o Seradyn, «la primera en escuchar al vacío» (`units.ts`) | Ella **escuchó** primero; él **cayó** primero. |
| 3 | «Siglos» de caída contra Ilvar, que cae «una noche» | Los guardianes no envejecen mientras velan. Entraron hace siglos y se han vaciado en los tres últimos inviernos. |
| 4 | El lore del trono de Brasal habla de reyes sentados sobre el Ascua; el del final es un trono nuevo | El de los reyes lo mandó quitar Varkhul. El de la plaza es lo que el Hueco levanta en su hueco. |
| 5 | Morvane era segadora, no guardiana | Vallegrís era el pueblo que daba de comer a la guardia. El pan es uno de los cinco oficios de la vela. |
| 6 | El carro de Brasal lleva suministros a Vallegrís, que ya está vacío | El carro salió antes de saberse. En Brasal nadie quiso ser quien lo dijera. Tema del capítulo, no error. |
| 7 | «Cuatro forasteros», pero Nilo conoce cada chimenea de Brasal | Nilo no pregunta por la escalera: la pregunta la hacen los demás. Línea propia en `c1_gate`. |
| 8 | `HEROES.md` dice dieciséis héroes; hay dieciocho (faltan Dorrin y Silvia) | Resuelto: `HEROES.md` cuenta ya veintiuno, y este paquete los cubre todos (Íñigo, Martiño y Manveth llegaron después). |
| 9 | Vida de Varkhul: 10 + 4/héroe en `MISIONES.md`, 12 + 5/héroe en `units.ts` | Manda el código. |
| 10 | En `night_watch`, Kael registra «el carro que dejaron los enterradores» | Se presenta ese carro en `c1_coffin`. La línea sigue valiendo: al día siguiente lo han arrastrado hasta el camposanto. |
| 11 | El incidente `ruins` presenta el Fuerte del Peaje por primera vez en el Acto I | El refugio de `c1_lead` es otro edificio, **la Posta Vieja**, para no pisarlo. |
| 12 | `crypt_won` afirma que las campanas no vuelven a sonar | Se cumple en los cuatro desenlaces de victoria, y cada uno explica por qué. |

## 3. Aviso: nombres de terceros en el repositorio

Las campañas de `blood-books.ts` y `saradyn.ts`, los guiones de `docs/guiones/` y algunas fichas de `units.ts` contienen nombres propios que reconozco como de un juego de tablero comercial ajeno: entre otros, Terrinoth, Waiqar, Kethiri, Tamilir, Vorakesh, Rellegar y Splig. Choca con la regla del propio proyecto (`MISIONES.md §0`, `REGLAMENTO.md §0`) y con el encargo de originalidad.

- **Aquí no se usa ninguno.** Las Crónicas de Sangre se tratan como línea aparte, sin relación con este canon.
- **No se ha tocado nada de eso**; decidirlo corresponde a quien dirige el proyecto. No es una opinión legal.
- **Decidido el 24/12/2026:** los nombres de enemigos de [nombres-descent2e.md](../bestiary/nombres-descent2e.md) se conservan y se pueden usar en las campañas. Los de lugares y facciones (Terrinoth, Waiqar, Kethiri…) siguen sin decidir.
- Dos fichas de héroes jugables los arrastran. Propuesta de sustitución, usada ya en este paquete:

| Héroe | Hoy en `units.ts` | Propuesta |
|---|---|---|
| Liss | «el vado de Kethiri» | «el vado de Almarga» |
| Ingrith | «el puente de Tamilir» | «el puente de Corvera» |

### Parecidos que conviene decidir

La revisión independiente señaló, de memoria y sin contrastarlo, un parecido de conjunto con *Dark Souls*: un fuego primero, gente enviada abajo a sostenerlo que acaba «hueca», un rey de ceniza y unas campanas que lo ponen todo en marcha. También recuerda, por el sorteo, a «La lotería», de Shirley Jackson. *El Ascua Primera*, *huecos* y *Varkhul* son nombres del canon que el juego ya tiene; este paquete no los cambia.

Lo que lo separa es lo que el capítulo pone delante: un puesto vacío, una fórmula de relevo y la solución por turnos, no el sacrificio de nadie. En texto nuevo se prefiere «los que bajaron» y «la guardia vieja» a «huecos». Si el proyecto va a publicarse, quien lo dirige debería decidir si renombra *huecos*.

## 4. Lagunas que este paquete rellena

- Por qué suenan las campanas y por qué vienen cuatro forasteros.
- De qué vive el Ascua (la pregunta de Eldric en `night_watch`).
- Quién gobierna Brasal, qué calla y quién pagó por ello.
- Qué fue la Orden del Umbral, de la que Kael es el último centinela.
- Por qué un hueco suelta el arma con alivio.
- Qué queda si se pierde: hasta ahora, una página de epílogo.

## 5. Oportunidades aprovechadas

| Detalle ya presente | Uso nuevo |
|---|---|
| Trono de dos casillas en el mapa | Pista visual del asiento del relevo |
| 211 muescas en la garita | El escolta del Umbral que esperó al último sorteado |
| La cuerda del pozo de Vallegrís, sujeta desde abajo | La soga de la torre de Brasal, igual |
| El sueño educado de la silla | «Siéntense, por favor»: la frase la dice antes Bastián, en persona |
| «¿Cuántos de vuelta?» (el barquero) | Cuarenta y tres bajaron; nadie llevó esa cuenta en voz alta |
| Los sabuesos «siguen oliendo a sus amos» | Los perros no atacan Brasal: vuelven a casa |
