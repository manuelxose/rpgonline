# Ashes of the Hollow · M03-B

Entrega local en `feature/m03b-art-direction-overhaul`. El último cambio de diseño se centra en las miniaturas y la mesa de personaje. La revisión de la versión final está en pausa por petición del usuario.

## Acceso local

- [Juego](http://localhost:4200/)
- [Estudio de arte](http://localhost:4200/dev/art-studio)
- [Estado del servidor multijugador](http://localhost:2567/health)

Se inició la pila de desarrollo durante el trabajo. No se volvió a consultar su disponibilidad tras la pausa. El estudio es una herramienta de desarrollo. Los commits se han mantenido en local.

## Mesa de personaje

Selecciona a tu héroe y pulsa el retrato o **V** para examinarlo. **Esc** sale de la inspección o cancela una jugada. El pergamino muestra vida, movimiento, defensa, estamina y reanimación. El escudo adicional y las pociones aparecen cuando el personaje los posee. La ficha de reanimación consume 1 PA y recupera 4 PV de un aliado caído adyacente.

Puedes arrastrar la carta a una miniatura o casilla, o pulsarla y elegir destino. Los retratos de aliados válidos se iluminan al preparar una ayuda. Arrastrar una habilidad sobre otra intercambia su posición y sus atajos durante la partida. Los cambios de orden no se guardan en la campaña.

Tira del rodillo superior hacia arriba para desplegar el equipo y la mochila sobre el mismo pergamino. Un toque o la tecla **I** también abre y cierra el rollo. Los huecos reciben cartas por arrastre y cada pieza tiene un botón equivalente. El retrato, las fichas y la mano siguen a la vista. Los héroes empiezan con las armas de su miniatura y una provisión. Las cartas de clase usan la ilustración y la acción de la habilidad correspondiente. Las armas de botín añaden ataques. El campamento coloca las mejoras de habilidad y arma en el lugar de la mano. Los finales quedan excluidos. Las decisiones de fin de turno y ronda se presentan en cartas sobre esa misma superficie.

| Pieza | Alcance y objetivo | Presentación |
|---|---|---|
| Poción o antídoto | Propio héroe o aliado adyacente que pueda beneficiarse | Frasco en el cinturón, trayectoria desde la mano cuando se lanza a otro héroe |
| Espada de hierro | Enemigo visible hasta 3 casillas | Hoja giratoria de ida y vuelta |
| Arco encantado | Enemigo visible hasta 6 casillas incluyendo la bonificación del arco | Flecha dirigida |

Los alcances, el retorno de la espada y el coste de 1 PA son decisiones de diseño provisionales. El motor vuelve a comprobar la jugada antes de gastar recursos. Las reglas completas están en el [documento de diseño](../GDD.md).

## Ataques finales

Cada uno de los cuatro héroes tiene una carga por ronda. La confirmación del motor hace que la ilustración se eleve del pergamino, se ilumine la peana y la miniatura ejecute la acción. El modo de movimiento reducido conserva la señal de estado y limita el movimiento. La carga pertenece a cada héroe y se restablece al resolver la ronda.

| Héroe | Final | Acción |
|---|---|---|
| Kael | Inquebrantable | Golpe a los enemigos adyacentes, curación propia, escudo y provocación |
| Sylra | Lluvia de flechas | Salva sobre un área de 3 × 3 |
| Eldric | Cataclismo arcano | Descarga en 5 × 5 que ignora cobertura |
| Maelis | Segundo amanecer | Pulso ofensivo a dos casillas, reanimación, curación y bendición del grupo |

El cambio de frecuencia frente a la versión anterior y los efectos ofensivos añadidos a Kael y Maelis pueden alterar la dificultad de las tres misiones.

## Fuentes editables

| Área | Archivos principales | Contenido |
|---|---|---|
| Miniaturas | `art/scripts/characters.py`, `character_*.py`, `apps/web/public/assets/models/characters/` | Kael, Sylra, Eldric, Maelis, guardia, arquero, cultista, bruto, Varkhul, Brannoc y Seradyn |
| Render WebGL | `apps/web/src/app/render/art/character.ts`, `character-paint.ts`, `loadout.ts`, `miniatures.ts` | Esqueletos por figura, 26 clips por modelo, pintura de superficie, desgaste y accesorios por hueso. El arma y la pieza de la otra mano se muestran según las cartas equipadas |
| Entorno | `environment.ts`, `board.ts`, `art/scripts/environment.py` | Losetas de caliza, basalto, mármol y musgo, normales, rugosidad, muros y detalles de arquitectura de las tres mazmorras. Cámara, recorte y resaltado de objetivos |
| Cartas | `apps/web/src/app/ui/game.ts`, `game.html`, `hero-sheet.ts`, `table.css`, `parchment.svg`, `public/art/emboss.svg` | Pergamino vectorial, cantos enrollados, fichas con relieve y sombras, ilustraciones locales de habilidades y objetos. Los ataques de arma reutilizan su ilustración |
| Reglas | `packages/game-core/src/engine.ts`, `content/abilities.ts`, `types.ts`, `bot.ts` | Consumo, alcance, equipo, mejoras, turnos y eventos compartidos entre local y multijugador |
| Presentación | `game/presenter.ts`, `render/effects.ts`, `render/dice-tray.ts`, `core/audio.ts` | Lanzamientos, animaciones de ataque, impactos, tiradas físicas y sonido espacial |
| Herramientas | `ui/studio.ts`, `studio-report.ts`, `ui/panels.ts`, `art/manifests/assets.json`, `art/scripts/validate_*` | Estudio, inventario de activos, ajustes de calidad y herramientas de validación |

El [manifiesto](ASSET-MANIFEST.md) describe la procedencia y el proceso de reproducción. El [registro de arte](ART-PROGRESS.md) recoge los commits. Las [notas de combate](EFECTOS.md) describen dados, magia y sonido.

## Evidencia y límites

Antes de la última ampliación pasaron 64 pruebas del núcleo, 16 del cliente y 9 del servidor. La compilación previa terminó con un aviso de CommonJS de `ws`. También pasaron tres pruebas de interacción de mesa. Se interrumpió la ejecución completa de E2E al solicitar el usuario que se pausaran las verificaciones. Los casos añadidos posteriormente para armas, consumibles, intercambio de cartas y finales siguen sin ejecutar.

Las [mediciones iniciales](baseline/metrics.json) registraron 60,5, 60,6 y 56,7 FPS a 1366, 1920 y 2560 píxeles de ancho respectivamente. Las imágenes de [mesa](after/mesa.jpg) y [escudo](after/escudo.png) corresponden a una iteración anterior al último pergamino. Faltan grabación y comparativas finales. No hay medición actual de FPS ni evaluación artística independiente de esta versión.

## Siguiente hito

M03B-21 queda pendiente de autorización. Conviene empezar por compilación y pruebas de reglas, continuar con arrastre mediante ratón y tacto, reconexión entre clientes y recarga por héroe. Revisar la lectura de la mano en pantallas estrechas, la posición de las piezas sobre las capas, los efectos y la visibilidad de las tres salas de jefe en los cuatro preajustes. Comparar después las métricas y ajustar el equilibrio de los finales a partir de partidas completas.
