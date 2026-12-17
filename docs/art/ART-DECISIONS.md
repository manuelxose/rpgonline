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
