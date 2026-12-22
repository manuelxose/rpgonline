# Arquitectura de mazmorra: reconstrucción

Kit de sillería, pavimentos y luz de `EnvironmentDef.look: 'vault'`. Nace de rechazar la primera versión de los archivos de Rellegar (commit `2aedc1f`) y sirve para cualquier mazmorra nueva del creador.

## 1. Comparación previa (22-12-2026)

Referencias: la cámara del canal y las otras tres láminas de «La calidad que debemos exigir» (autoridad artística) y la página del segundo encuentro (autoridad funcional: qué sala da a cuál).

| Aspecto | Versión rechazada | Referencia | Qué se hace |
| --- | --- | --- | --- |
| Muros | Una caja maciza de 1 × 1 casilla por celda, con la coronación plana y azul. Es lo que más superficie ocupa en pantalla y lo que más recuerda a Minecraft | Muros esbeltos con pilastras, arcos y cornisa; se leen como fábrica, no como relleno | Muro de 0,44 casillas centrado en la celda, el suelo llega hasta él; pilares en esquinas y encuentros; sillares sueltos esculpidos |
| Corte de cámara | El muro baja a una losa lisa de una casilla de ancho | El corte es un pretil acabado | El muro se hunde en el suelo y enseña su propia cornisa como pretil |
| Suelo | Losas rectangulares de un solo tamaño, un único material en todo el mapa, sin relieve | Lajas irregulares, juntas hondas, piezas hundidas, charcos, color distinto en cada zona | Seis pavimentos con geometría propia por piedra, en macrolosas de 8 × 8 casillas ajenas a la rejilla |
| Cotas | 2 unidades entre la sala y el muelle; el agua queda a ras del suelo, como una piscina | Terraza alta con fuego y cámara inundada muy por debajo | 4 unidades de caída entre la terraza y el muelle, 4,5 hasta el lecho |
| Escalera principal | Dos casillas de largo, empotrada en el borde | Tramo largo y exento que entra en el agua entre dos zancas | Cuatro casillas de largo y cuatro de ancho, veinte peldaños modelados, exenta, con agua a ambos lados |
| Canal | Rectángulo con cuatro esquinas recortadas y bordillo | Muros de contención con arcos, bocas de túnel, contrafuertes, columnas rotas, postes con cadena | Cámara hidráulica: arquería de contención, bocas con luz, galería a media altura, puente, columnas sumergidas, compuerta |
| Mobiliario | Barriles, jarras y velas repetidos; la biblioteca apenas tiene libros | Estanterías de suelo a techo dentro de cada arco, mesas, faroles | Vanos de estantería integrados en el muro, mesas de estudio, atriles, alfombras, panoplias, bancos de trabajo |
| Ornamento | Arcos planos superpuestos al muro | Basas, capiteles, impostas, frisos, relieves | Molduras y relieves esculpidos y horneados |
| Desgaste | Color pintado, igual en todas partes | Aristas comidas, piezas rotas, verdín donde hay agua | Aristas talladas pieza a pieza; humedad y verdín según la altura sobre el agua; hollín junto al fuego |
| Luz | Tres luces turquesa y una dorada sin sombra; el resto, ambiente plano | Focos ámbar con sombra suave y agua que ilumina los muros desde abajo | Volumen de luz calculado al cargar: todas las antorchas, con sombra de muros, pilares y desniveles; cáusticas sobre la piedra |
| Composición | Salas en fila alrededor de un patio plano | Un punto alto y cálido, una bajada, un fondo frío | Biblioteca arriba al fondo, armería sobre el canal, escalera como eje |

Nada de esto lo impide el motor. Lo que faltaba: muros que no fueran la celda entera, suelo con geometría, materiales con normales, rugosidad y oclusión, y luz con sombra para muchas antorchas a la vez.
