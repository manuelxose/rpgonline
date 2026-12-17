# Informe — Hito 02: «La Campaña de las Cenizas»

**Ashes of the Hollow** · 17/12/2026

## Resumen

La campaña de tres mazmorras se puede jugar entera, en local y en línea:
- **Mazmorras:** la Cripta, las Forjas Anegadas y el Santuario Hueco.
- **Jefes:** Varkhul, Brannoc y Seradyn.
- **Entre mazmorras:** un campamento con subida de nivel y una mejora por héroe; el equipo se conserva.
- **Tras una derrota:** se reintenta la mazmorra con el grupo tal como entró.

En línea, el servidor guarda cada campaña en SQLite, y el anfitrión la retoma con un código tras reiniciarlo.

El juego está **en español e inglés**, con **modo daltónico** y el **tablero jugable solo con teclado**.

Para desarrollo hay un **editor de mazmorras** que valida en vivo con las mismas reglas que las pruebas de mapas y permite jugar el borrador en el tablero real. No llega al build de producción.

Del plan de siete puntos se han hecho cuatro: **campaña**, **persistencia**, **accesibilidad e inglés** y **editor de mazmorras**. Los tres restantes están bloqueados por recursos externos; el motivo de cada uno está en la tabla.

**No hubo delegación en agentes.** Todo lo hizo un único agente.

## Estado por punto de la propuesta

| # | Punto | Estado | Evidencia o motivo |
|---|---|---|---|
| 3 | Campaña de 3 mazmorras con progresión y botín persistente | **PASS** (con una desviación) | Motor, mapas, sala y cliente. Pruebas: `campaign.spec.ts` (7), `core.spec.ts` valida los 3 mapas, `room.spec.ts` (campaña en línea con 2 jugadores), `e2e/campaign.spec.ts` (campaña completa en el navegador, sin atajos). **Desviación:** sin experiencia; un nivel por mazmorra (GDD §10). |
| 2 | Persistencia | **PASS** (con SQLite en lugar de PostgreSQL) | `store.ts` y `store.spec.ts` (sobrevive a cerrar y reabrir el archivo). `room.spec.ts`: sala nueva retoma la campaña con el código. Comprobado en el navegador con un reinicio real del servidor de desarrollo. Solo se guardan campañas, en su punto de control; no hay perfiles ni cuentas. |
| 1 | Arte esculpido glTF | **BLOQUEADO** | No hay modelos glTF disponibles y el hito prohíbe enlazar recursos remotos. Brannoc y Seradyn son miniaturas **procedurales** nuevas, del mismo estilo que el resto. |
| 4 | Editor de mazmorras dev-only | **PASS** | `validate-map.spec.ts` (6): las 3 mazmorras son válidas y se detectan errores de forma, unidades, conexión y la reja. `e2e/editor.spec.ts`: pintar, validar en vivo, colocar un enemigo y jugar el borrador, con clics reales. `pnpm build`: ni el chunk ni el código del editor están en producción. |
| 5 | Inglés, modo daltónico, tablero por teclado | **PASS** | `i18n.spec.ts` (4): mismos marcadores en ES y EN, todo el contenido traducido, crónica de una campaña completa sin restos de español. `cursor.spec.ts`. `e2e/accessibility.spec.ts`: navegador en inglés, mover con flechas e Intro, paleta daltónica, cambio a español en caliente. El panel de depuración (solo desarrollo) sigue en español. |
| 6 | Rendimiento en GPU integrada | **BLOQUEADO** | Necesita el hardware; solo se dispone de la RTX 3070 Laptop. |
| 7 | CI | **BLOQUEADO** | No hay repositorio remoto ni servicio de CI donde ejecutarlo. `pnpm test` y `pnpm test:e2e` siguen siendo los comandos que lo harían. |

## Qué hay nuevo

- **Motor por datos.** Jefes, invocaciones, textos, sala clave, sala del jefe y decoración de cada mapa salen de `UnitDef` y `MapDef`. El motor, la IA y el bot ya no mencionan a Varkhul ni a la cripta.
- **Dos mazmorras nuevas**, cada una con su jefe (habilidades nuevas: Latigazo de cadena, Colada fundida, Lanza del Vacío, Colapso del Vacío, Invocar acólitos).
- **Campamento** con selector de mejora por héroe que muestra el efecto real (+1 dado o −1 de recarga) y espera a los demás jugadores.
- **Resultados de campaña:** «Siguiente mazmorra», «Reintentar mazmorra», «¡Campaña completada!».
- **Lobby:** el anfitrión elige «Mazmorra suelta» o «Campaña» y puede continuar una campaña guardada.
- **Menú:** «Nueva campaña» en local, con guardado entre mazmorras.
- **El tablero** pinta agua, niebla, partículas y círculos rúnicos según el mapa.
- **Idiomas.** Español e inglés; por defecto, el del navegador, y se cambia en Opciones sin recargar.
  - El motor ya no escribe frases: cada línea de la crónica, cada rechazo y cada aviso del servidor viaja como clave y argumentos (`game-core/src/i18n.ts`).
  - Así, en una sala en línea cada jugador lee la crónica en su idioma. El texto en español se conserva para guardados y registros.
- **Modo daltónico** (Opciones): overlays, resaltado de objetivos y cursor con la paleta Okabe–Ito, sin pares rojo/verde.
- **Editor de mazmorras (solo desarrollo).** Se abre desde el menú principal con `pnpm dev`.
  - Pinta el terreno y los objetos con la leyenda ASCII de los mapas, y coloca las salidas de héroe, los enemigos y los refuerzos.
  - Edita las áreas y sus papeles (inicio, clave, jefe). Botín, decoración, objetivos y textos se editan en el JSON completo.
  - Valida en vivo con `validateMapDef` (`game-core/src/validate-map.ts`): las mismas reglas que las pruebas de mapas, que ahora lo usan.
  - **Probar en el tablero** juega el borrador en local; nunca sobrescribe la partida guardada.
  - Exporta el JSON (copiar o descargar). El README explica cómo convertirlo en una mazmorra del juego.
- **Tablero por teclado.**
  - Con el tablero enfocado (`Tab`), las flechas mueven un cursor de casilla, e `Intro` actúa sobre ella igual que un clic: mover, atacar, interactuar o reanimar.
  - La dirección de las flechas gira con la cámara.
  - Una región `aria-live` describe la casilla: coordenadas, muro, unidad con sus PV, objeto o coste de mover.
  - `N` cambia de héroe.

## Pruebas

| Prueba | Resultado |
|---|---|
| `pnpm test` | **77/77**: game-core 61, servidor 9, web 7. |
| `pnpm test:e2e` | **5/5 en 9,8 min** (con el editor; antes, 4/4 en 8,9 min y 3/3 en 8,1 min). |
| ↳ `editor.spec.ts` (nueva) | Editor: validación en vivo, botón «Probar» bloqueado con errores, enemigo colocado y borrador jugado en el tablero sin tocar la partida guardada. |
| ↳ `accessibility.spec.ts` (nueva) | Inglés, tablero solo con teclado, paleta daltónica y cambio de idioma en caliente, con clics reales. |
| ↳ `campaign.spec.ts` (nueva) | Campaña completa en local, sin atajos, en 5,5 min. Cripta: victoria en la ronda 15 (133 comandos). Forjas: victoria en la ronda 11 (95). Santuario: victoria en la ronda 13 (124). Mejoras elegidas con clics reales y guardado comprobado recargando entre mazmorras. Captura: `evidencias/07-campana-completada.png`. |
| ↳ `multiplayer.spec.ts` | 4 navegadores, 37,6 s. |
| ↳ `playthrough.spec.ts` | Victoria en la ronda 17 (154 comandos); en la última ejecución, ronda 13 (119). |
| `pnpm build` | Correcto. En el bundle de producción no están `__aoth`, el chunk del editor ni su código. |
| Navegador (manual) | Campamento, resultados de campaña, Brannoc y Seradyn en su sala, selector de modo del lobby, y campaña en línea retomada con su código tras reiniciar el servidor de desarrollo. |
| `pnpm simulate` | Ver GDD §10. |

## Errores encontrados y corregidos en este hito

- **Balance invertido.** En la primera versión, las mazmorras 2 y 3 se superaban antes que la 1 porque los niveles pesaban más que los jefes. Se subieron los PV de Brannoc (38) y de Seradyn (44, def 3).
- **Los rótulos de jefe decían siempre «Varkhul»** (aparición y cambio de fase), también con Brannoc y Seradyn. Ahora usan el nombre y el título del jefe.
- **Opciones y «Cómo jugar» quedaban debajo de su velo dentro de la partida.** El panel se veía oscurecido y un clic real no llegaba a sus controles. Viene del Hito 01; lo detectó la nueva prueba E2E, que usa clics reales.
- **`Tab` estaba capturado en toda la partida** para cambiar de héroe, así que no se podía mover el foco con el teclado. Ahora solo cambia de héroe si nada tiene el foco; `N` lo hace siempre.
- **Una mejora se perdía al retomar a mitad del campamento.** El punto de control solo se actualizaba al acabar el campamento, así que un héroe que ya había elegido salía de `pending` sin su mejora guardada. Ahora cada elección se anota en el punto de control en el momento. Se encontró al probar el reinicio real en el navegador; hay prueba de regresión en `campaign.spec.ts`.

## Riesgos y siguiente paso recomendado

- **La curva de dificultad solo está medida con el bot.** Hay que probarla con personas.
- **El código de campaña es la única credencial.** Basta en local o LAN, no en un servidor público.
- **La traducción inglesa no la ha revisado un hablante nativo.**
- **El lector de pantalla no se ha probado con NVDA ni con VoiceOver.** Solo se comprobó el texto de la región `aria-live`.
- **Siguiente paso:** una prueba de juego con personas (curva de dificultad, inglés, teclado). Lo que queda del plan (arte glTF, GPU integrada, CI) depende de recursos que aquí no hay.
