# Limitaciones conocidas y estado del Hito 02

## Desviaciones del stack pedido (decididas y documentadas)

| Pedido | Entregado | Motivo |
|---|---|---|
| Howler | Audio sintetizado con WebAudio (`core/audio.ts`) | No había archivos de audio originales que reproducir; la síntesis evita depender de assets de terceros. Howler no aporta nada sin archivos. |
| GSAP | Tweener propio mínimo (`render/art/tween.ts`) | Solo hacían falta interpolaciones con easing. Se evita una dependencia. |
| PostgreSQL | SQLite integrado en Node 24 (`node:sqlite`), un archivo en `apps/game-server/data/aoth.sqlite` (`AOTH_DB` para cambiarlo) | PostgreSQL no está instalado y habría que descargarlo y mantener un servicio. Para un servidor local basta un archivo. El almacén es una clase pequeña (`apps/game-server/src/store.ts`) que se puede pasar a PostgreSQL si varios servidores tienen que compartir partidas. |
| Experiencia (Hito 02, punto 3) | Un nivel por mazmorra superada | Ver GDD §10. |
| Docker (opcional) | No incluido | `START-GAME.bat` y `pnpm start` cubren la ejecución local. |
| Paquetes separados (ui, renderer, protocol…) | `game-core` + `apps/web` + `apps/game-server` | La separación real que importa (simulación sin navegador frente a cliente frente a servidor) se mantiene. Dividir más no aportaba nada en este alcance. |
| Agentes especialistas en paralelo | **No hubo delegación.** Todo lo hizo un único agente. | Los intentos de lanzar subagentes fueron rechazados por el clasificador de permisos del entorno, y no se insistió. |

## Limitaciones

### Arte y presentación

- **Miniaturas procedurales.** Tienen esqueleto, animación procedural y materiales PBR, pero no el detalle de un modelo esculpido.
- **Animaciones procedurales, no capturadas.** Son correctas y legibles, pero rígidas comparadas con animación hecha a mano.
- **Paneles sobre el tablero en 1366×768.** Los paneles laterales tapan una franja de cada borde del tablero, y la barra de acciones pasa a dos filas. Se comprobó en el navegador y es jugable. La cámara se centra en el héroe activo, pero el encuadre automático no descuenta los paneles.
- **2560×1440.** La interfaz se amplía con CSS `zoom` (×1,33) para conservar las proporciones de 1080p; el tablero 3D usa la resolución nativa.

### Rendimiento y build

- **Rendimiento medido en un único equipo** (RTX 3070 Laptop). No se ha medido en GPU integradas; ver `RENDIMIENTO.md`.
- **Unas 2000 draw calls** en la escena del jefe en Medio y Alto, porque los props no están instanciados.
- **Bundle de 5,5 MB** (1,5 MB comprimido), por Three.js y el WASM de Rapier incrustado.
- **Código muerto de depuración.** Las plantillas del panel de depuración quedan en el bundle de producción. No se pueden mostrar (`DEV=false`, y el servidor rechaza los comandos), pero el texto está presente.

### Multijugador

- **Sin cuentas.** Si el servidor se reinicia, las salas en curso se pierden; solo se conserva el **punto de control de las campañas** (inicio de la mazmorra en curso o campamento), que el anfitrión retoma con el código. Lo jugado dentro de la mazmorra se pierde. Una mazmorra suelta no se guarda. La reconexión sin reinicio sigue cubriendo 120 s en la misma pestaña (`sessionStorage`).
- **El código de campaña es la única credencial.** Quien lo conozca puede retomar esa campaña en otra sala. Basta para partidas entre amigos en local o LAN; no para un servidor público.
- **Sin espectadores ni chat.** La sala admite exactamente de 1 a 4 jugadores.

### Contenido

- **Tres mazmorras y progresión simple** (nivel por mazmorra y una mejora por nivel). Sin botín nuevo específico de las mazmorras 2 y 3: reutilizan los objetos de la cripta.
- **Brannoc y Seradyn son miniaturas procedurales** del mismo estilo que Varkhul (cuerpos parametrizados, piezas nuevas y materiales emisivos), no modelos esculpidos.

### Idiomas y accesibilidad

- **El inglés no lo ha revisado un hablante nativo.**
- **El panel de depuración y las trazas de la IA siguen en español.** Solo existen en desarrollo.
- **Lector de pantalla sin probar** con NVDA o VoiceOver. Se verificó el texto de la región `aria-live` del cursor, no cómo lo lee cada lector.
- **El modo daltónico solo cubre el tablero** (overlays, resaltados, cursor). Las barras de vida conservan sus colores, pero siempre llevan el número.

### Editor de mazmorras (solo desarrollo)

- **Sin cambio de tamaño.** El mapa conserva el tamaño del que se carga; «Vacía» es de 24×18.
- **Botín, decoración, objetivos y textos se editan en el JSON**, no con herramientas visuales.
- **Interfaz solo en español**, como el panel de depuración.
- **Añadir la mazmorra al juego es manual.** Hay que crear el archivo de contenido, registrarlo, añadirlo a la campaña si procede y traducirlo (ver README).
- **El texto del botón del menú queda en el bundle de producción**, como el del panel de depuración. Nunca se muestra, y el editor en sí no se incluye.

### Pruebas

- **Pruebas e2e en Chrome.** Usan el Chrome instalado (`channel: 'chrome'`). No se han automatizado Firefox ni Safari.

## Estado del Hito 02 (ver `INFORME-HITO-02.md`)

Hecho: puntos 2 (con SQLite), 3, 4 y 5. Bloqueados: 1 (sin assets glTF), 6 (necesita el hardware) y 7 (no hay remoto git ni CI donde ejecutarlo).

## Propuesta original del Hito 02: «La Campaña de las Cenizas»

1. **Arte esculpido.** Modelos glTF para héroes y enemigos, manteniendo el mismo esqueleto e interfaz `Miniature`, más un kit modular de props instanciado. Objetivo: menos de 600 draw calls en Alto.
2. **Persistencia.** PostgreSQL para salas, partidas guardadas y reconexión tras reiniciar el servidor; perfiles por apodo y token.
3. **Campaña de 3 mazmorras** que reutilizan el validador de mapas, con experiencia, mejora de habilidades y botín persistente entre mazmorras.
4. **Editor de mazmorras dev-only.** Las mazmorras ya son datos; falta editarlas visualmente.
5. **Accesibilidad e idiomas.** Inglés (el i18n ya está preparado), modo daltónico para los overlays y control total por teclado del tablero.
6. **Rendimiento en GPU integrada.** Medir y ajustar el preset Bajo en una Intel o AMD integrada a 1366×768.
7. **CI.** Ejecutar `pnpm test` y `pnpm test:e2e` en cada cambio, con capturas comparativas.
