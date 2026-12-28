# Decisiones de arte

## D-01 · Texturas procedurales en Python, no IA ni compras
Las losetas y muros salen de `art/scripts/environment.py` (numpy + PIL) en WebP. Es reproducible, sin licencias de terceros ni coste de API, y aguanta iterar a mano. Los scripts comprueban que las texturas sean tileables, que haya 16 variantes únicas y que las normales tengan z > 127.

## D-02 · Aparejo y giro por hash de casilla
`stoneAt(x, y)` mezcla las coordenadas con un hash entero. Los aparejos singulares (tallado 8, dañado 14, 11) se rebajan a uno de cada tres para que no se repitan. El giro se aplica en la matriz de instancia, no en el shader.

## D-03 · Miniaturas procedurales con pintura por shader
No se usan GLB: las figuras se construyen en código sobre un rig de articulaciones. La inyección `painted()` añade luz cenital y realce de aristas, como en una miniatura pintada. Así se mantiene la lectura a distancia de mesa sin texturas por figura.

## D-04 · Fusión de mallas rígidas por articulación
Tras construir la figura, `bake()` fusiona las mallas hijas de cada articulación que comparten material. Las piezas que animan su propia transformación (cristal y motas de Eldric, brasa del cultista, eslabones de Brannoc, orbe de Seradyn) se marcan con `live()` y quedan fuera. La jerarquía de animación no cambia.

## D-05 · Arquitectura horneada por sala con color de vértice
`render/art/environment.ts` hornea arcos, contrafuertes, forjas y rosetones en una malla por sala y lado. Los tonos se oscurecen por mazmorra (`shade`) y varían por bloque para encajar con la sillería texturizada. Cada pieza lleva `userData.side`. El tablero la oculta cuando su pared no mira a la cámara (`cos(yaw - side) > 0`).

## D-06 · Identidad original
No se reproducen personajes ni piezas de otros juegos. Las referencias solo orientan proporción y legibilidad. La heráldica (sol hueco, león rampante, runa en cheurón del culto) es propia.

## D-07 · Equipo y postura
El modelo GLB integra el equipo de clase en las mallas de cada material. La vista filtra los triángulos de cada mano al cambiar de carta y reutiliza los índices para la misma combinación de equipo. El arco y la flecha de Sylra se retiran juntos. Los objetos de botín se montan sobre las articulaciones de las manos, el torso, el cinturón o los dedos. Cada frasco representa una clase de consumible y la cantidad se lee en el pergamino.

## D-08 · Mesa y autoridad
La posición de las cartas y el modo de inspección son locales. El motor compartido decide alcance, bando, visión y gasto. El evento de lanzamiento confirmado activa el sello y la animación del tablero. El final de cada héroe se recarga al resolver la ronda. Las mejoras de arma se guardan por héroe y por carta.

## D-09 · Motor y dirección técnica (2026-12-18)
No se cambia de motor: se sigue con three.js, Angular para menús y HUD, Colyseus con servidor autoritativo y la cadena Blender → glTF 2.0 → gltf-transform (meshopt, KTX2: UASTC para normales y ETC1S para color), validada con Playwright y `bench.mjs`. Unity o Godot exportados a web se descartan por peso, arranque y por perder lo construido.

Se adopta, por este orden y siempre con una comparación A/B en el banco antes de cambiar el valor por defecto:
1. `WebGPURenderer` con WebGL2 como respaldo automático; shaders nuevos en TSL.
2. Menos draw calls: lo que hoy son mallas sueltas por código (columnas, velas, escombros, barriles) pasa a `BatchedMesh` o `InstancedMesh`, como suelos y muros. Meta: la sala del jefe en Ultra deja de ir justa (15,6 ms).
3. Kits modulares de Blender para todo el escenario (mármol del Santuario, musgo, arcos y puertas), con atlas compartido y luz horneada, como la Cripta y las Forjas.
4. Objetos de Blender en lugar de código, empezando por los más vistos (puertas, cofres, columnas, estatuas), con LOD y textura compartida; solo se aceptan si ganan en el juego.
5. Luz horneada en lo fijo y pocas luces dinámicas, limitadas por preset; fuego y chispas con partículas en GPU.
6. Carga por mazmorra: solo los kits y figuras de la actual, precargando la siguiente en el campamento, para quitar los tirones al entrar.
7. Posprocesado por preset: GTAO, bloom suave y corrección de color; en Bajo, ninguno.

Se evita: trazado de rayos, iluminación global en tiempo real y sombras de cada antorcha; y montar escenas enteras en Blender. Las mazmorras se siguen montando desde los datos de game-core; Blender fabrica las piezas.

## D-10 · La llegada de los héroes (2026-12-22)
La presentación completa está en `docs/LLEGADA.md`. Lo que se decide aquí:
1. El héroe es siempre su figura aprobada. El tejido (`weave.ts`) envuelve sus materiales mientras baja y los devuelve intactos: ni mallas ni texturas nuevas, y nada de transparencia, que obligaría a ordenar piezas y dejaría ver el interior.
2. La grieta es un plano orientado a cámara con el interior oscuro y los labios finos. Un núcleo lleno de luz se leía como un tubo de neón.
3. La bruma es una simulación pequeña en CPU sobre las casillas (`mist-field.ts`) dibujada en capas con ruido 3D. Así rodea columnas y baja escaleras; un sprite o una textura animada no puede.
4. Los colores son los de las antorchas y las telas del juego, bajados de saturación. El color puro solo aparece en los bordes.
5. La luz sale de la reserva fija de tres luces de efectos: no se añade ninguna y los shaders del escenario no se recompilan.

## D-11 · Un edificio único puede modelarse entero (2026-12-24)
Excepción a la última línea de D-09, solo para el castillo de la Torre Celestial y el risco que lo sostiene. El kit de piezas daba muros repetidos y sin luz propia, y el arte se rechazó dos veces por eso. Una tercera, porque el modelo parecía un bloque de hormigón y la cascada quedaba lejos de la lámina: de ahí la piedra por zonas, las ruinas y el río simulado.

- El mapa sigue mandando. `celestial_castle.py` y `celestial_crags.py` leen las casillas, alturas y plantas de `broken-tower.json` y levantan encima la obra. Reglas, visión y rutas no salen del modelo.
- El modelo guarda el plano con el que se hizo (`celestial-castle.json`). Si alguien cambia esa zona en World Creator, el plano deja de coincidir y el juego vuelve solo al kit de piezas.
- La luz de los fuegos va horneada en una sola textura. En vivo solo cuentan la luna y el parpadeo.
- El río se simula una vez, fuera del juego, y se guarda como hilos. En el juego no se calcula nada por fotograma.
- Lo que se rompe tiene su ruina modelada: un suceso no solo quita muro, también deja los restos.
- Cada vértice lleva la casilla que decide su corte (`_CUT`), de modo que una ménsula o un estandarte se corta con su muro.

Coste: tras cambiar el plano hay que volver a exportar y hornear. Para el resto de mazmorras sigue valiendo D-09.

## D-12 · Los dos mapas del cruce de Caladen se modelan enteros (2026-12-28)
Misma excepción que D-11, para la aldea y el puente. El kit de piezas se rechazó por genérico y la primera versión del puente, por simple.

- El mapa manda: `homes.py`, `bridge.py` y `gorge.py` (en `art/scripts/cruce/`) leen casillas y alturas del plano y levantan encima la obra. Si el plano cambia, el juego vuelve al kit hasta que se ejecuten otra vez.
- Puente de piedra con suelo de tablones y barandilla de madera, por decisión del dueño.
- Las hogueras iluminan muros, suelo y charcos por cuenta propia, sin luces nuevas en la reserva del juego.
- La obra se dibuja en dos pasadas: la primera marca lo que queda delante y la segunda pinta solo eso. Vale para cualquier obra con recortes y mucho tapado detrás.

## D-13 · El cruce de Caladen usa materiales escaneados (2026-12-28)
Excepción a D-01, autorizada por el dueño. Las texturas generadas por código se rechazaron en el puente por básicas y simples.

- Fuente única: Poly Haven, licencia CC0 1.0. 15 texturas a 2K y 10 modelos, la lista completa en `art/scripts/cruce/scans.py`. Los originales no se guardan en Git; el guion los baja y comprueba su suma.
- Al juego solo llega la versión retocada para esta noche: `textures/caladen/` y `caladen/pieces.glb`.
- El relieve del escaneo se talla también en la malla, para que las piedras asomen de verdad en el borde del muro.
- La luz de las hogueras se hornea con sombras, por vértice en la obra y en `bridge-light.webp` y `village-light.webp` en el suelo. Al mover una hoguera hay que ejecutar otra vez `bridge.py` o `homes.py`.
- Cualquier otra descarga necesita permiso nuevo.
