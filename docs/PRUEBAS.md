# Pruebas

Resultados reales del 17/12/2026, en Windows 11 con Node 24.18 y el Chrome instalado (Playwright 1.66, `channel: 'chrome'`).

## Unitarias e integración — `pnpm test` → **77/77** (Hito 02; 48 en el Hito 01)

| Suite | Pruebas | Qué cubre |
|---|---|---|
| `packages/game-core/src/core.spec.ts` | 44 ✔ | Desde el Hito 02, la validación de mapa se repite para las 3 mazmorras (`describe.each(MAPS)`). |
| (Hito 01, `core.spec.ts`) | — | Mapa 24×18 con 5 áreas y validación de conectividad. A\* (diagonales, sin cortar esquinas, agua coste 2, puertas, enemigos, ocupación). Presupuesto de movimiento. Línea de visión. Turnos, PA, enfriamientos y propiedad. Dados (6 caras, valores esperados documentados, uniformidad y determinismo por semilla). Fórmula de daño, cobertura, derribo y revivir, Escudado. Las habilidades de los 4 héroes, con las heroicas de un solo uso. Estados (duración, no apilado, Bendecido/Debilitado). IA (acercarse, arqueros a distancia). Puertas, cofres, cofre trampa, equipo, consumibles, palanca, trampas ocultas censuradas. Sellos → reja → trono. Victoria y derrota. Partida completa del bot con reglas normales. |
| `packages/game-core/src/validate-map.spec.ts` | 6 ✔ | `validateMapDef`, las reglas que usa el editor. Las 3 mazmorras son válidas. Detecta borde abierto, salidas que faltan, enemigo desconocido y área inexistente. Detecta un área del jefe accesible sin la reja y áreas inalcanzables. No deja rastro en el registro de mapas. |
| `packages/game-core/src/i18n.spec.ts` | 4 ✔ | Los mensajes ES y EN usan los mismos marcadores. El inglés cubre todas las unidades, habilidades, objetos, estados, mapas, áreas y objetivos. La crónica de una campaña completa del bot se traduce entera: en español coincide con el texto original; en inglés no queda español ni marcadores sin rellenar. Un comando rechazado trae su mensaje traducible. |
| `apps/game-server/src/room.spec.ts` | 7 ✔ | Hito 01: Sala privada con código y 4 jugadores (la quinta conexión se rechaza). Propiedad de héroes. Sincronización de movimiento y revisión. Ids de comando duplicados. Acciones simultáneas serializadas. Dados idénticos para todos con el RNG fuera del cliente. Reconexión con el mismo asiento. Autojuego hasta el final, **revancha con revisión monótona** y regreso a la sala. |
| `apps/web/src/app/render/dice-orient.spec.ts` | 5 ✔ | Las 24 rotaciones del cubo. Para cada par (cara caída, cara deseada), la corrección muestra la deseada. 2000 poses aleatorias en reposo. Las 6 caras de los 5 tipos de dado. |
| `apps/web/src/app/render/cursor.spec.ts` | 1 ✔ | Cursor de teclado: cada flecha avanza una casilla en un eje, flechas opuestas son opuestas, y las cuatro direcciones giran con la cámara. |
| `apps/web/src/app/render/dice-physics.spec.ts` | 1 ✔ | 25 lanzamientos reales en Rapier (de 1 a 6 dados): todos se detienen dentro de la bandeja, planos, con la cara pedida hacia arriba. |

## E2E — `pnpm test:e2e`

Requiere el stack real: `node tools/dev.mjs` arranca el servidor Colyseus con `AOTH_DEBUG=1` y el cliente Angular. Playwright lo reutiliza si ya está en marcha.

### `e2e/multiplayer.spec.ts` — 4 navegadores independientes → **PASS** (1,1 min; 45,8 s en la ejecución final)

Cuatro `BrowserContext` aislados, cada uno con su almacenamiento y su conexión WebSocket, contra el servidor real:

1. Los cuatro abren el menú.
2. El anfitrión crea una sala privada y recibe un código de 5 letras.
3. El jugador 2 se une con el código.
4. El jugador 3 se une con el **enlace de invitación** `/?sala=CÓDIGO` (el formulario llega relleno).
5. Se une el jugador 4 y los cuatro ven a los cuatro jugadores.
6. Cada uno reclama un héroe distinto y todos ven quién controla a cada uno.
7. **Comenzar** sigue deshabilitado hasta que los tres invitados pulsan *Listo*.
8. El anfitrión inicia y los cuatro ven el tablero en la ronda 1 con la misma revisión.
9. **Propiedad:** el jugador 2 intenta mover a Kael, el servidor lo rechaza (aviso visible) y el estado no cambia.
10. El anfitrión mueve a Kael y los cuatro clientes lo ven en la misma casilla.
11. Revisión y unidades idénticas en los cuatro clientes.
12. **Reconexión:** el jugador 4 recarga el navegador, pulsa *Continuar partida* y vuelve con Maelis como héroe propio.
13. Cada jugador termina su activación; la última cierra la fase de héroes y pasa la fase enemiga hasta la ronda 2 en todos.
14. **Dados físicos:** Sylra dispara a Varkhul. La bandeja anima la tirada, aparece el desglose y el log crece. Vida del jefe y revisión idénticas en los cuatro.
15. Con el jefe a 1 PV (atajo de depuración), **cada jugador juega su propio héroe** (comandos elegidos por el bot, enviados desde la página del dueño) hasta la **victoria**. Los cuatro ven la pantalla de resultados.
16. **Revancha y vuelta a la sala:** *Jugar de nuevo* arranca una expedición nueva en la ronda 1 para los cuatro, y *Volver a la sala* devuelve a los cuatro al lobby con el mismo código.

Capturas generadas por la prueba en `docs/evidencias/`:
- `01-sala-4-jugadores.png`
- `02-partida-anfitrion.png`
- `03-partida-jugador3.png`
- `04-combate-dados.png`
- `05-victoria.png`

### `e2e/playthrough.spec.ts` — partida completa sin atajos

**PASS (2,3 min).** *Nueva partida* en modo local, sin ningún comando de depuración.

- Cada comando lo elige el bot heurístico de `game-core` sobre el estado **censurado** que ve el cliente, y se envía por la ruta real de la interfaz (`GameComponent.send` → `SessionService` → motor).
- Todas las animaciones y tiradas de dados se reproducen, con la velocidad de dados en «omitir».

Hubo dos ejecuciones. La semilla es aleatoria en cada partida, así que el recorrido cambia.

**Primera ejecución:**
- **victoria en la ronda 15**
- 134 comandos y 121 s de juego
- **0 errores de página**
- áreas exploradas: Entrada, Sala de Sepelios, Cámara Ritual, Trono

**Ejecución final**, con `pnpm test:e2e` y tras los últimos cambios del cliente: **victoria en la ronda 13**, 109 comandos, 87 s, mismas áreas.

El bot no necesitó atravesar la Galería Inundada, que es una ruta alternativa. Tampoco abre cofres: persigue objetivos, y por eso la columna «Botín» de los resultados sale 0. El botín y el equipo se prueban en `core.spec.ts`. Captura: `docs/evidencias/06-partida-completa-victory.png`.

### `e2e/campaign.spec.ts` (Hito 02, retirada con la campaña lineal): campaña completa sin atajos → **PASS** (5,5 min)

Local, sin comandos de depuración. Resultados:
- **Cripta:** victoria en la ronda 15 (133 comandos).
- **Forjas:** victoria en la ronda 11 (95 comandos).
- **Santuario:** victoria en la ronda 13 (124 comandos).

Entre mazmorras: recarga de la página y *Continuar partida* (el guardado sobrevive). Después, una mejora por héroe con clic real en el campamento. Se comprueban nivel y mejoras, que aparezca «¡Campaña completada!» y que el guardado se borre al final. Captura: `docs/evidencias/07-campana-completada.png`.

Ejecución completa del Hito 02: `pnpm test:e2e` → **3/3 en 8,1 min** (multijugador 37,6 s; partida completa: victoria en la ronda 17).

Tras accesibilidad e inglés: **4/4 en 8,9 min**. La campaña tardó 5,9 min: Cripta en la ronda 13, Forjas en la 11 y Santuario en la 13, todas al primer intento. La partida completa acabó en victoria en la ronda 13 (119 comandos).

### `e2e/accessibility.spec.ts` (Hito 02): inglés, teclado y modo daltónico → **PASS** (13,5 s)

Con el navegador en inglés (`locale: 'en-US'`):
1. El menú y la partida salen en inglés y `<html lang="en">`.
2. La crónica está en inglés.
3. Solo con teclado (foco en el tablero, `↑`, `→`), la región `aria-live` describe la casilla.
4. `Intro` mueve a Kael a esa casilla.
5. Con clics reales en Opciones, el modo daltónico cambia la paleta del tablero.
6. El cambio a español rehace al momento la interfaz y la crónica.

Las demás pruebas E2E fijan `locale: 'es-ES'` porque comprueban textos en español.

### `e2e/editor.spec.ts` (Hito 02): editor de mazmorras → **PASS** (12,3 s)

1. Se abre desde el menú y la cripta original sale válida.
2. Tapiar una de las dos puertas de la entrada mantiene la mazmorra válida.
3. Tapiar las dos deja «No se puede llegar…» y bloquea «Probar en el tablero».
4. Se repone una puerta y se coloca un Guardia Hueco con clics reales.
5. «Probar» arranca una partida local en `editor_draft` con ese guardia.
6. La partida guardada no se sobrescribe y no hay errores de página.

Ejecución completa con el editor: `pnpm test:e2e` → **5/5 en 9,8 min**. La campaña acabó en victoria en las rondas 14, 12 y 12, todas al primer intento, y la partida completa en la ronda 14 (123 comandos).

### `e2e/arrival.spec.ts` (llegada cinemática) → **3/3** (23-12-2026, 3,8 min; 121 ms de desfase entre los dos clientes)

- Los cuatro héroes llegan de uno en uno en el orden del servidor, nunca dos en el aire, cada uno desde más de 1,5 unidades de altura. Durante la llegada el servidor rechaza cualquier acción. Al acabar, las posiciones son las mismas y no quedan luces, bruma ni héroes ocultos.
- Se puede saltar, y saltarla no cambia la partida.
- Dos navegadores ven la misma llegada con menos de 500 ms de desfase, y quien recarga a mitad vuelve a entrar en ella.

Unitarias de la llegada: orden, tiempos y cualquier grupo legal en `packages/game-core/src/arrival.spec.ts`; reloj y rechazo de acciones en `apps/game-server/src/room.spec.ts`; línea de tiempo, bruma, materiales y sonido en `apps/web/src/app/render/arrival/*.spec.ts` y `core/arrival-sound.spec.ts`.

Con la llegada en su rama, antes de unirla a `main` (23-12-2026; después no se han repetido): 381 unitarias de reglas, 12 de servidor y 88 de cliente en verde. La batería de navegador que ya existía: 51 de 54, 2 omitidas (faltan las grabaciones del narrador, que no van en git) y 1 fallo que no es de la llegada.

La máquina estaba compartida con otras sesiones: el primer dibujo del tablero tardaba más que los 30 s que Playwright da a cada clic. Se pasó con 180 s por acción y la gráfica dedicada, sin tocar ninguna comprobación. Con los 30 s de `playwright.config.ts` y la integrada, dos pruebas fallaron por tiempo antes de empezar la partida.

El fallo: «Dejad el nombre» (`book.spec.ts`) depende del azar. En el 7 % de las semillas (14 de 200, solo con las reglas) el Hueco juega Pavor cuando Kael se acerca a Varkhul, le quita la acción y el botón queda desactivado, como debe. Falló dos veces y luego pasó seis seguidas.

## Errores reales encontrados por estas pruebas (y corregidos)

- **(Hito 02) Opciones y «Cómo jugar» quedaban debajo de su velo dentro de la partida.** Un clic real no llegaba a sus controles. Lo encontró `accessibility.spec.ts`; las comprobaciones manuales anteriores usaban clics por script y no lo veían.

- **(Hito 02) Al retomar una campaña a mitad del campamento se perdía una mejora ya elegida.** El punto de control solo se actualizaba al terminar el campamento. Se encontró reiniciando de verdad el servidor en el navegador. Ahora cada elección se anota al momento; hay prueba de regresión en `campaign.spec.ts`.

- **La revancha en línea no funcionaba.** El servidor reiniciaba la partida con `revision = 0`, y los clientes descartaban esa actualización por «obsoleta». La pantalla de victoria no se cerraba.
  - Corrección: revisión monótona entre partidas en el servidor, y reconstrucción del tablero en el cliente al empezar una expedición nueva.
  - Prueba de regresión en `room.spec.ts`.
- **El servidor de producción aceptaba `debug: true` enviado por el cliente** si `NODE_ENV` no era `production`.
  - Ahora la depuración depende solo de `AOTH_DEBUG=1` en el proceso del servidor.
- **El servidor de desarrollo se quedaba sin responder.** El servidor de juego heredaba `PORT=4200` del entorno y ocupaba el puerto del cliente.
  - `tools/dev.mjs` fija ahora los puertos y desconecta la entrada estándar de los procesos hijos.

- **El aviso «Nuevo objetivo» salía también en las actualizaciones de progreso**, incluida la muerte del jefe, y se veía detrás de la pantalla de victoria .
  - Corrección: el aviso solo se muestra cuando cambia el objetivo.

## Pruebas manuales en navegador (panel del navegador de Claude Desktop)

Comprobado a mano:
- menú
- partida local
- movimiento con seguimiento de cámara
- selección de habilidad con objetivo resaltado
- tirada de dados con desglose
- *Ir al jefe*
- *Continuar partida* tras recargar
- creación de sala en línea
- 1920×1080, 1366×768 y 2560×1440
- build de producción servido por `pnpm start` sin controles de desarrollo:
  - sin botón de depuración
  - sin `window.__aoth`
  - la tecla \` no abre nada
