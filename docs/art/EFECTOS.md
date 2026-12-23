# Dados, combate y sonido

## Tiradas

El jugador inicia la tirada al confirmar su ataque o curación. El motor comunica cada tipo y cara. Rapier simula la trayectoria sobre la bandeja y el visor aplica una simetría del cubo para presentar el resultado recibido. La simulación local no tira de nuevo ni consume el generador de la partida. El ataque y la defensa comparten la bandeja, con realce de la defensa siete fotogramas después del ataque. El contacto con el tapete dispara el golpe de sonido. Saltar la tirada y reducir el movimiento muestran la posición final directamente.

Los seis dados de la campaña comparten un cubo redondeado y seis grupos de material. Las vetas, el marco de latón y los símbolos se dibujan en texturas locales. La profundidad del grabado se simula con relieve. El terciopelo lleva un sol de ocho rayos y filigranas en las esquinas. La bandeja se adapta al tamaño disponible. Lanza hasta doce dados; con más, sin WebGL o si se pierde a mitad de tirada, dibuja en 2D las mismas caras. Un dado apoyado en un canto o encima de otro vuelve a rodar, y la tirada que no se asienta se simula otra vez antes de enseñarla. La Crónica escribe cada línea cuando ya se ha visto lo que cuenta.

Los siete dados de referencia, solo en el perfil experimental y en el laboratorio, son modelos de Blender: ver [docs/dados](../dados/README.md).

## Combate

El estudio y la partida usan el mismo método `Effects.signature`. Sus argumentos son la habilidad, dos posiciones de suelo y la velocidad. Los eventos del presentador determinan las posiciones, la orientación y el momento. Para comprobar un efecto aislado se puede abrir [el estudio local](http://localhost:4200/dev/art-studio) y seleccionar Efectos.

| Grupo | Lectura |
|---|---|
| Kael | Filo de latón, onda de impacto y guardia facetada |
| Sylra | Retícula verde, trazos dobles, barrido de detección y caída de puntas |
| Eldric | Rayos trenzados, ascua en espiral, cristales de hielo y estallido radial |
| Maelis | Hélice dorada, purificación, sol y cúpula translúcida con brillo de borde |
| Jefes | Espinas de brasa para Varkhul, bandas de metal para Brannoc y corona violeta para Seradyn |

El movimiento reducido sustituye las figuras complejas por un anillo breve. Desactivar partículas elimina las ráfagas y las estelas. Tres luces se reutilizan y el conjunto de chispas conserva hasta 48 sprites. Al salir se liberan los efectos activos, incluidas las estelas generadas por proyectiles durante el fotograma. La cámara retorna a la posición y distancia anteriores tras la entrada del jefe. Los desplazamientos de combate respetan tanto la opción de cámara cinemática como la de movimiento reducido.

## Sonido

Web Audio sintetiza la música, el ambiente y los efectos en canales independientes. Los pasos se sitúan en estéreo según la posición proyectada en la cámara. El agua, las runas, los escombros, las escaleras y las plataformas añaden capas diferentes al contacto del pie. La armadura produce un tintineo y la ropa ligera un roce. La Cripta usa viento y crepitar, las Forjas añaden resonancias metálicas y vapor y el Santuario tiene armónicos sostenidos. Al abandonar la partida se detienen los bucles ambientales.

## Comprobaciones y límites

Los archivos de Vitest `effects.spec.ts`, `dice-physics.spec.ts`, `dice-orient.spec.ts` y `presenter.spec.ts` cubren las 35 habilidades, la retirada de mallas y estelas, las opciones de cámara y las orientaciones físicas. En Chrome, `e2e/effects.spec.ts` compara la cara superior y el material resaltado con los 30 resultados solicitados y comprueba la revisión de la partida.

La [captura de Maelis](after/escudo.png) usa la escena inicial de la partida real con efectos de prueba lanzados desde el visor de desarrollo. Se utilizó para corregir una cúpula que ocultaba el rostro. En otra comprobación a 1366 × 768 se midió una amplitud máxima positiva de 0,03135 en el canal de efectos al sintetizar dos pasos. Es una prueba de señal. Quedan pendientes la escucha con distintos altavoces y la revisión individual de cada animación completa. El posicionamiento es estéreo y el material no utiliza muestras grabadas.
