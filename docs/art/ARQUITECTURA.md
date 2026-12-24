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

## 2. Cómo se construye

La planta, las cotas y los suelos del mapa deciden la arquitectura; no hay geometría puesta a mano para un mapa concreto.

| Sistema | Archivo | Qué hace |
| --- | --- | --- |
| Reglas de colocación | `apps/web/src/app/render/art/vault.ts`, `vaultPlaces` | Muro delgado centrado en la celda, pilares en esquinas y tramos largos, arcos en cada paso de 1 a 4 casillas, contención con arquería, túneles y contrafuertes en las caídas, pretiles, zancas, peldaños, muelles, bancadas, caños y riscos. Un risco se asienta al pie del muro más bajo que alcanza y nunca entra en una sala |
| Ruinas al aire libre | `vault.ts`, `buildVault(map, shape, true)` | Las mismas piezas en un mapa exterior (`look: 'twilight'`): muros rotos, sin riscos ni túneles, y el arco de entrada donde está el decorado `portico` |
| Pavimento | `pavement.ts` | Cada cuarto de casilla toma su suelo; la losa artística mide 8 × 8 casillas y no coincide con la rejilla |
| Materiales y luz | `masonry.ts` | Sillería, madera, tela y roca con color, normales, oclusión y rugosidad; humedad y verdín según la altura sobre el agua; volumen de luz con sombra que se calcula al cargar; llamas, haces de luz y agua de los caños con su propio sombreador |
| Mobiliario | `kit-props.ts`, tabla `DECOR` | Una línea por pieza |
| Agua | `terrain.ts` | La de siempre; añade el reflejo de los fuegos que tiene a menos de cinco casillas, uno a uno |
| Reflejos | `reflections.ts` | Reflejo de estudio del tablero, los dados y el taller. Si el navegador pierde el contexto gráfico se vuelve a dibujar; sin eso, la escena queda un tercio más oscura hasta recargar |
| Lectura táctica | `board.ts` | Anillo dorado, gema y halo del héroe activo; anillo rojo del enemigo; silueta de quien queda tras un muro |
| Corte de cámara | `vault.ts`, `hidesRoom` | Los muros que tapan una sala se hunden hasta su cornisa y quedan como pretil |

### Letras de suelo

| Letra | Pavimento | Uso |
| --- | --- | --- |
| `l` | Lajas grandes irregulares | Salas |
| `q` | Piedra de muelle, poligonal | Canal |
| `c` | Canto | Pasos bajos |
| `e` | Octógonos y medallones tallados | Biblioteca |
| `t` | Adoquín oscuro | Armería |
| `x` | Suelo roto | Derrumbes |

## 3. Fabricar o cambiar piezas

Todo se genera en Blender 5.3 sin interfaz. Los maestros quedan en `art/blender/masonry/*.blend` (64 MB) y las pinturas de partida en `art/rellegar/source/`. Git ignora ambas carpetas: están solo en la máquina donde se generaron. Con las pinturas delante, los maestros se rehacen así, en este orden.

```powershell
pnpm blender art/scripts/masonry/stones.py
pnpm blender art/scripts/masonry/stones.py --timber
python art/scripts/masonry/cloth.py
pnpm blender art/scripts/masonry/pavements.py
pnpm blender art/scripts/masonry/pieces.py
```

`pieces.py <nombre> …` rehace solo esas piezas y las cambia dentro de `kit.blend`. `stones.py` talla los sillares en malla densa y hornea sus normales y oclusión sobre la malla ligera. `pavements.py` hace lo mismo con cada pavimento, piedra a piedra.

Render de Blender a partir de un mapa real, con las piezas donde las pone el juego:

```powershell
$env:ASHES_PORT = 4300; node art/scripts/vault-scene.mjs rellegar_archives test-results/vault-scene.json
pnpm blender art/scripts/masonry/render.py test-results/vault-scene.json test-results/render
```

## 4. Desde el creador de mundos

- «Mazmorra vacía» ya nace con este estilo. «Mazmorra de cantería, a varias alturas» es una plantilla jugable con biblioteca, armería, canal y escaleras. Su encuentro trae un ejemplo de cada cosa para copiar o cambiar: un farol que se alza, refuerzos que salen del suelo, que saltan desde la escalera y que vuelven de una llama, los cuatro finales (a salvo, en ruina, sepultados y caídos) y una reliquia de premio. Con robots se gana el 57 %, el 80 % y el 93 % de las partidas con dos, tres y cuatro héroes (30 de cada).
- Pintar muros, alturas y suelos basta: arcos, pretiles, peldaños, arquerías y muelles salen solos.
- «Muro: …», en Decoración, abre un vano de dos casillas: estantería, ventana, hornacina, tapiz, trofeo o chimenea. Pide dos casillas de muro recto, lejos de esquinas y puertas; si no caben, no se pinta.
- Armería y biblioteca tienen además yunque con hoja al rojo, armadura en su percha y libros apilados, que ocupan casilla en el dibujo (píntala como bloqueada), y rejilla de desagüe y armas por el suelo, que se pisan.
- Ambiente → Estilo → «Bóveda abierta», y las antorchas con fuerza y color propios.
- Una escalera de una casilla sube dos niveles (1 m). Una monumental son varias seguidas.

- Lo que cae, se abre o flota ya viene animado con la pieza (`KitSpec.motion`). En el encuentro se elige cómo llegan los refuerzos («enter»), el texto y la escena de cada final («Finales») y las reliquias («Reliquias al terminar»).
- Se alza ante la cámara todo objeto del que dependa el encuentro: el que pide una condición, una cerradura, un premio o un final. Con su pieza si tiene (`model` en su ficha de `items.ts`); si no, con su pintura; si su carta usa la de otro objeto (`art`), sube solo una luz. «Objeto que se alza», en cada final, dice de quién trata la escena y qué levanta al salir a la luz.
- Arde al caer quien el encuentro pueda traer de vuelta «de una llama». No hay que marcar nada más.
- «Haz de luz fría», en Decoración, abre un hueco en la bóveda: baja luz de día con polvo y con sombra. Las antorchas no le cambian el color.
- Los arcos de tres y cuatro casillas pueden salir enteros o con la clave caída (`portal_3r`, `portal_4r`). Lo decide la posición en el mapa, así que un mapa sale siempre igual.
