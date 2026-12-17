# Hito 03 · Arte del tablero y equipo

Base de trabajo de rpgonline en GitHub `564f4576f20e3e78d1e83c2a2c56928ffc043b84`.

## Cómo revisar la partida

El menú «Elegir mazmorra» abre las tres aventuras locales por separado. Los cuatro héroes empiezan a nivel 1. Entrar sustituye la partida local guardada. «Nueva campaña» conserva la progresión entre capítulos. El selector solo afecta a las partidas individuales.

El plano muestra las salas descubiertas, las puertas adyacentes, el agua y las unidades del estado visible. Los círculos representan a los héroes y los triángulos a sus enemigos. El círculo amarillo señala al héroe seleccionado. Pulsar sobre una casilla del plano centra la cámara. Usa Q y E para girar, la rueda para acercar o alejar y F para enfocar al personaje.

El inventario indica la rareza y muestra qué atributos del equipo cambiarían al sustituir una pieza. Son modificadores de equipo. Una bonificación a distancia solo afecta a las habilidades de ese tipo. Las fichas de acción muestran los dados, el alcance y la recarga calculados por el motor. Los valores del texto descriptivo de cada habilidad corresponden a su versión básica.

## Arte

La portada, los tres fondos de capítulo, los cuatro retratos y la textura de caliza se generaron para este proyecto. Se distribuyen en WebP dentro de `apps/web/public/art`. Los manuales aportados se usaron como referencia de lectura del tablero. Los archivos del juego no incluyen sus páginas.

Un atlas de 16 losas aporta variaciones de piedra sin cargar una textura por celda. Las coordenadas y la rotación dependen de la posición, de modo que cada jugador ve el mismo patrón. Cada mazmorra tiene su propia paleta y emblema. Las alfombras y estandartes son decorativos. La cuadrícula respeta la exploración.

Los héroes siguen siendo figuras articuladas creadas con Three.js. Se ampliaron los volúmenes del cuerpo y se trabajaron las capas, los pliegues, el penacho, el arco, las trenzas, los adornos y los anillos de las peanas. Los retratos son ilustraciones independientes. Las miniaturas aún no tienen el detalle de una escultura glTF.

## Validación

- Compilación de Angular, servidor y motor. Angular advierte de la dependencia CommonJS ws del SDK de Colyseus.
- 64 pruebas del motor, 9 del servidor y 9 de la interfaz.
- En la distribución compilada se conectaron cuatro clientes del SDK, cada uno con un héroe. Tras mover a Kael, todos recibieron la revisión 2 y su nueva posición.
- Las simulaciones de ocho semillas por mapa a nivel 1 terminaron sin bloqueos. En Cripta y Forjas hubo ocho victorias en cada una. En Santuario hubo cuatro victorias y cuatro derrotas. Las ocho campañas completas con progresión terminaron con éxito, con un reintento en el Santuario.
- La validación gráfica se ha realizado en Chromium con WebGL por software. Queda por medir el rendimiento en una GPU real y probar el lanzador en Windows.

## Próximos cambios

Terminar M03 con elecciones de especialización y objetos exclusivos de cada capítulo. Revisar la dificultad del Santuario con jugadores antes de retocar el equilibrio. Para M04, incorporar al editor existente una previsualización de las salas y un selector visual de piezas. El director humano de M05 sigue pendiente.

- En Chromium pasaron las tres pruebas de navegador seleccionadas. Cubren accesibilidad, inventario, plano, carga de ilustraciones y entrada directa a las Forjas. La partida multijugador se verificó con cuatro clientes del SDK, sin ejecutar la partida completa en cuatro navegadores.
