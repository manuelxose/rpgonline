# Informe final — Hito 01: mazmorra multijugador jugable

**Ashes of the Hollow — La Cripta de las Cenizas** · 17/12/2026

## Resumen

El juego se puede jugar de principio a fin en el navegador, en local o en línea con 1 a 4 jugadores, y cuenta con un servidor autoritativo.

Las pruebas pasan sobre el stack real:
- **48 pruebas unitarias y de integración**.
- **Una E2E con 4 navegadores independientes** que recorre las 16 fases de la sala hasta la revancha.
- **Una partida completa sin atajos.** En dos ejecuciones terminó en victoria en las rondas 15 y 13.

Las desviaciones del stack están documentadas en [LIMITACIONES-Y-HITO-02.md](LIMITACIONES-Y-HITO-02.md): sin PostgreSQL, audio sintetizado en lugar de Howler, tweener propio en lugar de GSAP y sin Docker.

**No hubo delegación en agentes especialistas.** Todo lo hizo un único agente. Los intentos de lanzar subagentes fueron rechazados por el entorno.

## Cómo jugar

Requisitos: Node 20 o superior (probado con 24.18) y pnpm 10. No hace falta ninguna clave, ningún servicio de pago ni conexión a internet.

### Más fácil

Doble clic en **`START-GAME.bat`**. Instala, compila si hace falta y abre **http://localhost:2567**.

### Comandos

| Comando | Qué hace | URL |
|---|---|---|
| `pnpm install` | Instala dependencias | — |
| `pnpm dev` | Servidor de juego con depuración (`AOTH_DEBUG=1`) + cliente Angular con recarga en caliente | **http://localhost:4200** (juego en el puerto 2567) |
| `pnpm build` | Compila `game-core`, servidor y cliente de producción | — |
| `pnpm start` | Servidor de producción: sirve el cliente compilado y las salas en un solo puerto | **http://localhost:2567** |
| `pnpm test` | Pruebas unitarias y de integración (48) | — |
| `pnpm test:e2e` | Playwright contra el stack real (usa el Chrome instalado) | — |
| `pnpm simulate` | 10 partidas del bot sin interfaz, para equilibrio | — |

### Multijugador

1. El anfitrión pulsa **Crear sala**, escribe su apodo y comparte el **código de 5 letras** o el botón **Copiar enlace**, que genera `http://<host>:2567/?sala=CÓDIGO`.
2. Los demás pulsan **Unirse a sala**, o abren el enlace, que ya trae el código.
3. Cada jugador reclama un héroe. El anfitrión controla los héroes que nadie reclame.
4. Los invitados pulsan **Listo** y el anfitrión pulsa **Comenzar expedición**.
5. Si alguien recarga o pierde la conexión, **Continuar partida** le devuelve a su asiento durante 120 s.

**En red local (LAN):** el anfitrión ejecuta `pnpm start` (o el `.bat`). Los demás abren `http://<IP-del-anfitrión>:2567`. Hay que permitir Node en el cortafuegos de Windows (puerto 2567). Detalles en el [README](../README.md).

## Estado por requisito

**PASS** = comprobado funcionando, con la evidencia indicada. **PARCIAL** = implementado, con una parte sin verificar o incompleta. **BLOQUEADO** = no hecho.

| Área | Requisito | Estado | Evidencia |
|---|---|---|---|
| Base | Monorepo pnpm; comandos install/dev/test/test:e2e/build | PASS | Ejecutados en esta sesión (`pnpm test:e2e` final: 2/2 en 2,3 min) |
| Base | Simulación sin navegador, RNG inyectable determinista | PASS | `core.spec.ts` (misma semilla, mismo resultado); `pnpm simulate` |
| Base | Contenido orientado a datos | PASS | `game-core/src/content/` (héroes, enemigos, habilidades, objetos, mapa) |
| Mazmorra | «La Cripta de las Cenizas» 24×18, 5 áreas, validación de conectividad | PASS | `core.spec.ts` › map |
| Mazmorra | Niebla de guerra (las áreas se revelan, el servidor censura lo oculto) | PASS | `redactState` probado; trampas ocultas censuradas |
| Héroes | Kael, Sylra, Eldric, Maelis con las estadísticas pedidas y 2 PA | PASS | `content/heroes.ts`; pruebas |
| Héroes | 4 habilidades + 1 heroica por mazmorra | PASS | «every hero ability…», «heroic abilities… only once» |
| Enemigos | 4 tipos + Varkhul con fases, ataques telegrafiados e invocación | PASS | Fases al 70 % y al 40 %; telegrafía en el tablero; la E2E llega a la victoria contra él |
| Enemigos | IA de utilidad transparente | PASS | Traza por enemigo («utilidad N [motivo]») en el panel de depuración |
| Reglas | A\*, diagonal = 1, sin cortar esquinas, terreno difícil = 2 | PASS | `core.spec.ts` › pathfinding |
| Reglas | Línea de visión, cobertura y trampas | PASS | Pruebas de LoS, cobertura (+1 dado de defensa) y trampas |
| Reglas | Colores de alcance (azul), hover (oro), ataque (rojo), magia (púrpura), curación (verde), peligro (naranja) | PASS | `render/board.ts`; visto en el navegador |
| Reglas | Fase de héroes (cualquier orden) → enemigos → entorno → nueva ronda | PASS | Prueba «all heroes ending triggers…»; paso 13 de la E2E |
| Dados | 5 dados físicos con símbolos; probabilidades documentadas | PASS | [GDD.md](GDD.md) (tabla y valores esperados) |
| Dados | Rapier se asienta en el resultado decidido por el servidor; el cliente no decide | PASS | `dice-physics.spec.ts` (25 tiradas reales); `dice-orient.spec.ts` (todas las caras) |
| Dados | Velocidad (normal, acelerada, omitir) y movimiento reducido | PASS | Opciones; visto en el navegador |
| Combate | Estados con duración, desglose de combate, crónica en español | PASS | Pruebas de estados; captura `04-combate-dados.png` |
| Interacción | Puertas, reja, cofres, cofre trampa, barriles, santuario, palanca, sellos | PASS | Pruebas de interacción; partida completa |
| Botín | 7 objetos; el equipo cambia estadísticas | PASS | «chests give loot… equipment changes stats» |
| Multijugador | Colyseus autoritativo, sala privada, código, enlace, apodo, héroe, listo, inicio | PASS | E2E de 4 navegadores, pasos 1–8 |
| Multijugador | Propiedad de héroes, ids de comando, duplicados, revisiones | PASS | `room.spec.ts`; E2E pasos 9–11 |
| Multijugador | Reconexión, volver a la sala, jugar de nuevo | PASS | E2E pasos 12 y 16; `room.spec.ts` |
| Multijugador | 1–4 jugadores; el anfitrión controla los héroes libres | PASS | `room.spec.ts`; E2E paso 15 |
| Multijugador | Unirse desde otro equipo de la LAN | **PARCIAL** | Documentado y el servidor escucha en `0.0.0.0`, pero **no se probó desde un segundo equipo** |
| Modo local | Sin conexión, con la misma simulación | PASS | `e2e/playthrough.spec.ts`: victoria en las rondas 15 y 13 |
| Interfaz | Menú en español (Nueva partida, Crear sala, Unirse, Continuar, Opciones, Cómo jugar), sin botones muertos | PASS | Cada botón comprobado en el navegador |
| Interfaz | Preparado para i18n | **PARCIAL** | Hay un catálogo tipado `t(clave)` en `core/i18n.ts`, usado por 4 módulos. **Muchos textos de las plantillas siguen escritos directamente** y la crónica la genera `game-core` en español |
| Presentación | Cámara isométrica: zoom, desplazamiento, giro de 90°, oclusión de muros | PASS | Botones y teclas (Q/E, WASD, rueda); recorte de muros cercanos en Opciones |
| Presentación | Efectos visuales | PASS | Textos flotantes, anillos, partículas, sacudida de cámara |
| Presentación | Audio con buses de volumen independientes (música, efectos, ambiente) | **PARCIAL** | Implementado con WebAudio y deslizadores por bus. **No se verificó de oído**: el entorno de pruebas no tiene salida de audio |
| Presentación | Calidad Bajo/Medio/Alto con medición real | PASS | [RENDIMIENTO.md](RENDIMIENTO.md); **medido solo en un equipo** (RTX 3070 Laptop) |
| Presentación | 1920×1080, 2560×1440, 1366×768 | PASS | Comprobado en el navegador; en 1366 los paneles tapan los bordes del tablero |
| Presentación | Arte premium de diorama, sin primitivas de marcador | **PARCIAL** | Miniaturas procedurales con esqueleto, PBR y animación; no llegan a la calidad de modelos esculpidos |
| Herramientas | Panel de depuración solo en desarrollo | PASS | Producción comprobada: sin botón, sin `window.__aoth`, y el servidor rechaza depuración sin `AOTH_DEBUG=1` |
| Herramientas | `START-GAME.bat` | **PARCIAL** | Cada paso (`pnpm install`, build, `pnpm start` en :2567) se verificó por separado; **el `.bat` no se ejecutó completo** |
| Pruebas | Unitarias + Playwright con 4 contextos reales + partida genuina | PASS | [PRUEBAS.md](PRUEBAS.md) |
| Datos | PostgreSQL | **BLOQUEADO** (desviación) | Estado en memoria; `GameState` es JSON serializable |
| Docs | Arquitectura, GDD, manifiesto de assets, dirección visual, rendimiento, limitaciones y Hito 02 | PASS | Carpeta `docs/` |
| Docs | Capturas de la aplicación real | PASS | `docs/evidencias/01…06`, generadas por las E2E |

## Errores reales encontrados al probar

Los cuatro están corregidos y tienen prueba:

1. **«Jugar de nuevo» en línea no reiniciaba los clientes.** La revisión volvía a 0 y los clientes la descartaban. La revisión ahora es monótona entre partidas.
2. **Un cliente podía activar la depuración** en un servidor de producción. Ahora depende solo de la variable de entorno del servidor.
3. **`pnpm dev` se colgaba.** El servidor de juego heredaba el puerto 4200 y `ng serve` esperaba una respuesta en la entrada estándar.
4. **«Nuevo objetivo» aparecía en cada actualización de progreso**, incluida la victoria.

Detalle en [PRUEBAS.md](PRUEBAS.md).

## Documentación

- [ARQUITECTURA.md](ARQUITECTURA.md)
- [GDD.md](GDD.md)
- [MANIFIESTO-DE-ASSETS.md](MANIFIESTO-DE-ASSETS.md): todo es original o procedural; fuentes OFL; sin enlaces remotos.
- [DIRECCION-VISUAL.md](DIRECCION-VISUAL.md)
- [RENDIMIENTO.md](RENDIMIENTO.md)
- [PRUEBAS.md](PRUEBAS.md)
- [LIMITACIONES-Y-HITO-02.md](LIMITACIONES-Y-HITO-02.md): limitaciones y propuesta del Hito 02.
