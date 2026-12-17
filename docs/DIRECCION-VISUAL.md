# Dirección visual y sonora

## Idea

El juego debe parecer un **diorama de mesa en una habitación a oscuras**. El tablero de losas descansa sobre una mesa de madera, las miniaturas pintadas van sobre peanas con borde dorado, y la luz viene de la luna y de las antorchas. El tablero ocupa casi toda la pantalla y la interfaz se queda en los márgenes.

## Paleta

| Uso | Color |
|---|---|
| Fondo / obsidiana | `#0b0a0c`, carbón `#17141a` |
| Acentos y marcos | oro antiguo `#c9a45c` / `#e6c886` |
| Peligro, botón principal | borgoña `#6e1f2a` |
| Salud, curación | esmeralda desaturado `#3f6b55` |
| Magia, movimiento | azul arcano `#5b8bdc` |
| Luz cálida, fuego | ámbar `#d99a3a` |

Overlays del tablero (reglas de color de la especificación):
- azul: alcanzable
- dorado: cursor
- rojo: ataque
- morado: magia
- verde: curación
- naranja: peligro

## Luz y cámara

- **Luces de base.** Tonemapping ACES. Luna direccional fría con sombras PCF (según calidad), relleno cálido y una luz suave desde la cámara para que las figuras se lean desde cualquier ángulo.
- **Luces dinámicas.** Antorchas y braseros parpadean. Las luces dinámicas salen de un **pool fijo**: añadir o quitar luces recompila shaders y causa tirones.
- **Cámara.** Isométrica a 45°. Rota 90° con Q/E y hace zoom con la rueda. Paneo con botón central, WASD o flechas. Se enfoca sola en el héroe activo y en los eventos.
- **Muros.** Los que tapan la vista se recortan según la orientación de la cámara.

## Tipografía e interfaz

- **Tipos de letra.** Cinzel para títulos y cifras importantes; Alegreya Sans para texto y log.
- **Paneles.** Fondo oscuro translúcido con borde dorado fino. Sin gradientes chillones ni emojis. Los iconos son trazados SVG originales de línea.
- **Accesibilidad:**
  - movimiento reducido (sin animación de dados ni temblor de cámara)
  - desactivar el temblor por separado
  - volumen independiente de música, efectos y ambiente
  - foco visible en los controles
  - `prefers-reduced-motion` respetado

## Audio

Todo se sintetiza con WebAudio, sin archivos:
- **Música de exploración y de jefe.** Progresiones de acordes lentas con pad y bajo.
- **Ambiente.** Viento filtrado, zumbido grave y goteo aleatorio.
- **Efectos.** 29 efectos (espada, golpe pesado, flecha, magia, fuego, escarcha, curación, puerta, reja, cofre, palanca, sello, trampa, dados, rugido, victoria, derrota…).

## Regiones y figuras nuevas

La paleta por región, los props, los esqueletos y las fichas de modelado de las figuras de la campaña completa están en [MISIONES.md](MISIONES.md) §7–§8.

## Pendiente (honesto)

Ver `LIMITACIONES-Y-HITO-02.md`. Las miniaturas son geometría procedural con buen acabado de material, pero no tienen el detalle de un modelo esculpido. La siguiente mejora visual sería sustituirlas por modelos glTF esculpidos manteniendo el mismo esqueleto de animación.
