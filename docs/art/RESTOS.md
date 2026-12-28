# De entre los restos

Interludio I de *Herederos de Sangre*, en un solo tablero: `wreckage`. Un carruaje vacío hace de cebo. Lady Eliza Farrow baja a abrirlo, y cuando lo descubre, o cae peleando, huye en niebla roja a su cubil bajo la colina. Allí hay que derrotarla de nuevo antes de que su llamada reciba respuesta.

Plano y aspecto aprobados el 28-12-2026, después de dos rechazos («un poco pobre e inconexa»; «le falta coherencia y complejidad de diseño»): `restos/propuesta/` (`plano.jpg` lleva los números de las piezas del libro). La lección está en el orden: primero el plano y una vista real del juego, y solo con el sí se construye la misión.

## Plano

`art/scripts/restos/lair_plan.py` es el plano como datos: 53 × 48 casillas, alturas de 0 a 20. Comprueba que todo se alcanza, que las piezas se tocan como en el libro y que cada peldaño sube, y escribe `packages/game-core/src/content/wreckage-plan.ts`. La lámina del plano la dibuja `restos/planos/propuesta.py` sobre una vista del juego.

- Todo gira en torno al barranco: el puente lo cruza, la capilla de los Farrow se asoma a él y el Abismo es su fondo.
- Del carruaje al trono hay 39 pasos por la puerta roja y 54 por la **cornisa del río**, el único camino que no está en el libro. Su verja se abre a la vez que la puerta roja y baja al Abismo: evita a los Barghests y mete al grupo entre los Ettins, con la sala a una puerta de distancia.

## Reglas

Los datos están en `packages/game-core/src/content/wreckage.ts` y el terreno en `wreckage-plan.ts`.

| Momento | Qué pasa |
| --- | --- |
| Salida | Cada héroe hace dos pruebas, Fuerza e Instinto. Con las dos superadas queda en la zona de emboscada; con una, en el cruce; con ninguna, en la ladera |
| Estratagema | Eliza entra por el sur y va al carruaje. Tiene +1 de armadura por cada monstruo a su lado. Cada turno del Hueco entra un Merriod por detrás |
| Descubierto | Si llega al carruaje, vuelve a su sala con toda la vida. Si la derriban antes, vuelve con dos dados carmesí |
| Cubil | Se abren la puerta roja y la verja de la cornisa. Barghests en la sala, arañas en la cueva, Ettins en el abismo, de donde no salen hasta que Lord Merick abre su puerta. Merick abre primero la cueva y luego el abismo |
| La llamada | Medidor de 10, avisa en 7. Empieza cuando un héroe pisa la sala o siete rondas después de la huida; con dos héroes, siempre nueve rondas después. En el Acto I sube además por cada héroe caído |
| El arco | Eliza lleva el *Beso del Escorpión*: el primer golpe que acierta en cada ronda envenena. Si ganan los héroes, se lo quedan con su otro nombre, *Infalible*; si no, lo conserva el Hueco para las misiones siguientes |
| Final | `unmasked`: Eliza cae. `overrun`: la llamada llega a 10. `hollow`: caen todos |

Los siete bultos, cofres y zurrones se reparten al azar entre una bolsa de seis hallazgos.

### Diferencias con el libro

- La llamada empieza más tarde: las distancias de este tablero son más del doble.
- Hay un segundo camino, la cornisa del río.
- Con dos héroes en el Acto II no salen Ettins.
- En el Acto II la niebla de Eliza (esquivar y reaparecer a unos pasos) solo sale con cuatro héroes.
- El tercer arquero entra con tres héroes.
- La reliquia de los héroes sale cortada en la foto («In…»). En el juego original el *Beso del Escorpión* es la otra cara de *Trueshot*, y de ahí *Infalible*. Lo que hacen las dos caras está pensado para este juego; no copia las cartas. La siguiente aventura del Señor Supremo también sale cortada y no se usa.

### Piezas nuevas del motor

Sirven a cualquier mapa y se editan en el creador de mundos: dones de un enemigo según las condiciones (`gifts.ts`: armadura por compañía, esquivar, reaparecer), pruebas de atributo con dos salidas, llevar a un héroe a un punto, llamar de vuelta a un jefe caído, papel de «buscador», retirada de un teniente al caer y un refuerzo que llega con una reliquia puesta.

## Equilibrio

Partidas de bots con `tsx src/tools/lair.ts` (desde `packages/game-core`), victorias de los héroes:

| | 2 héroes | 3 héroes | 4 héroes |
| --- | --- | --- | --- |
| Acto I | 15 de 24 (63 %) | 13 de 24 (54 %) | 23 de 48 (48 %) |
| Acto II | 13 de 24 (54 %) | 14 de 24 (58 %) | 14 de 24 (58 %) |
| Experto | 8 de 24 (33 %) | 7 de 24 (29 %) | 11 de 24 (46 %) |

Las demás misiones están entre el 26 y el 60 %. El Acto I con dos héroes queda apenas por encima. Antes de que Eliza llevara el arco, el Acto I daba 67 y 75 % con dos y tres héroes. Con estas muestras, cada cifra puede bailar unos diez puntos.

## Arte

- **Una sola obra** (`python art/scripts/restos/lair.py`, unos 45 s; `--dress` conserva la roca de la última vez): roca, suelos, muros, puente, árboles y estatuas modelados de una pieza sobre el plano, como Saradyn y el archivo de Arrizon. Escribe `environment/wreckage.glb` (15 MB, 1,3 millones de triángulos) y `apps/web/src/app/render/art/wreckage.json` con sus luces. Si el plano cambia hay que rehacer la obra: `vault.spec.ts` avisa si no casan.
- **Cada suelo tiene su dibujo** y hay una sola paleta (`restos/propuesta/paleta.jpg`): caliza clara, pizarra azul solo en la capilla y en lo que cayó de ella, agua turquesa, fuego y carmesí Farrow. La luz es de noche, compuesta con focos cálidos.
- El guion avisa si algo alto queda en medio de una casilla que se pisa (`standing`). Lo que se admite: costillas del fósil, telarañas y el bordillo del sello.
- **Materiales**: los de `textures/caldera` más césped, musgo y roca escaneados de Poly Haven (CC0), `python art/scripts/wreckage/scans.py <carpeta de escaneos>`. Los originales no se guardan en el repositorio.
- Las estatuas de los fundadores y el cráneo de la cueva salen de figuras del bestiario en piedra (`stone.mjs`).
- `monastery.py`, `saradyn_plan.py`, `ground.py` y `hew.py` son los mismos ficheros de `feature/saradyn-llamas`.
- **Láminas** `restos-bridge` (entrada de la misión y página del libro) y `restos-hall`: fotografías del tablero repintadas con `art/scripts/liturgia/plates.mjs` y `plates.py`. Sin gasto en servicios.
- **El arco** (`trueshot`): las dos ilustraciones son modelos de Blender, `art/scripts/item_model.py trueshot` y `trueshot.hollow`, y luego `item_paint.py`. Sin gasto en servicios.
- Lady Eliza usa la figura de Morvane, el Merriod la de la Madre del Fango y el Ettin la del bruto de la cripta, como en el resto del tomo.

## Rendimiento

RTX 3070 Laptop, calidad alta, junto a `caldera_archive`, ya aprobado, en la misma tanda. La gráfica se frena sola por el calor, de 1.710 a 780 MHz. La primera medida es solo el tiempo de la gráfica; la segunda, el fotograma entero esperando a que termine, con el reloj anotado en cada muestra. No se comparan entre sí.

| Vista | De entre los restos | Archivo de Arrizon |
| --- | --- | --- |
| Inicio, tiempo de gráfica (`bench.mjs`) | 4,3 ms | 4,6 ms |
| General, tiempo de gráfica | 5,8 ms | 5,8 ms |
| Inicio, fotograma entero a 780 MHz, 1920 × 1080 | 25 ms | 38 ms |
| Centro, fotograma entero a 780 MHz | 36 ms | 40 ms |
| General, fotograma entero a 780 MHz | 27 ms | 43 ms |

En `bench.mjs` hubo dos filas sueltas de este mapa a 9,2 y 28,7 ms, sin el reloj anotado; se atribuyen al freno, sin comprobar.

Carga en frío con el servidor de desarrollo: 27,1 s y 45 MB, frente a 23,5 s y 36 MB. En calidad baja los dos mapas van a unos 60 fotogramas incluso con la gráfica frenada (16,8–18,4 ms de media este, 16,7–17,2 el archivo). Falta repetir la medida de fotogramas reales en alta con la gráfica fría.

## Comprobaciones

- Reglas: `wreckage.spec.ts`. Partidas enteras en el navegador: `e2e/wreckage.spec.ts` (una victoria con cuatro héroes y una derrota por la llamada con tres).
- Capturas del juego: `restos/juego/`.
