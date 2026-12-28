# De entre los restos

Interludio I de *Herederos de Sangre*, en un solo tablero: `wreckage`. Un carruaje vacío hace de cebo. Lady Eliza Farrow baja a abrirlo, y cuando lo descubre, o cae peleando, huye en niebla roja a su cubil bajo la colina. Allí hay que derrotarla de nuevo antes de que su llamada reciba respuesta.

Plano y láminas aprobados el 28-12-2026: `restos/imagenes/{planta,general,restos,cubil}.jpg`. El plano se redibuja con `python docs/art/restos/planos/trazado.py`, que usa el trazador de El cruce (`docs/art/cruce/planos/plano.py`, en la rama `feature/cruce` hasta que se una).

## Reglas

Los datos están en `packages/game-core/src/content/wreckage.ts` y el terreno en `wreckage-plan.json`.

| Momento | Qué pasa |
| --- | --- |
| Salida | Cada héroe hace dos pruebas, Fuerza e Instinto. Con las dos superadas queda en la zona de emboscada; con una, en el cruce; con ninguna, en la ladera |
| Estratagema | Eliza entra por el sur y va al carruaje. Tiene +1 de armadura por cada monstruo a su lado. Cada turno del Hueco entra un Merriod por detrás |
| Descubierto | Si llega al carruaje, vuelve a su sala con toda la vida. Si la derriban antes, vuelve con dos dados carmesí |
| Cubil | Se abre la verja. Barghests en la sala, arañas en la cueva, Ettins en el abismo. Lord Merick abre primero la cueva y luego el abismo |
| La llamada | Medidor de 10, avisa en 7. Empieza cuando un héroe pisa la sala o cinco rondas después de la huida. En el Acto I sube además por cada héroe caído |
| Final | `unmasked`: Eliza cae. `overrun`: la llamada llega a 10. `hollow`: caen todos |

Los siete bultos, cofres y zurrones se reparten al azar entre una bolsa de seis hallazgos.

### Diferencias con el libro

- La llamada empieza más tarde: las distancias de este tablero son cerca del doble.
- Con dos héroes en el Acto II no salen Ettins, y la llamada empieza siete rondas después de la huida.
- En el Acto II la niebla de Eliza (esquivar y reaparecer a unos pasos) solo sale con cuatro héroes.
- El tercer arquero entra con tres héroes.
- No están las reliquias del libro. El nombre de la de los héroes y la siguiente aventura del Señor Supremo salen cortados en las fotos.

### Piezas nuevas del motor

Sirven a cualquier mapa y se editan en el creador de mundos: dones de un enemigo según las condiciones (`gifts.ts`: armadura por compañía, esquivar, reaparecer), pruebas de atributo con dos salidas, llevar a un héroe a un punto, llamar de vuelta a un jefe caído, papel de «buscador» y retirada de un teniente al caer.

## Equilibrio

Partidas de bots con `tsx src/tools/lair.ts` (desde `packages/game-core`), victorias de los héroes:

| | 2 héroes | 3 héroes | 4 héroes |
| --- | --- | --- | --- |
| Acto I | 15 de 30 | 16 de 30 | 14 de 30 |
| Acto II | 13 de 30 | 16 de 30 | 18 de 30 |
| Experto | 12 de 24 | 9 de 24 | 7 de 24 |

Las demás misiones están entre el 26 y el 60 %.

## Arte

- **Terreno** (`apps/web/src/app/render/art/woodland/lair.ts`): el mismo relieve que las láminas aprobadas. Barranco con río, puente de arco con dovelas y pretiles rotos, colina abierta por la mitad, sala con escalones y alfombra hasta el trono, cueva de huesos y abismo con pasarela de tablas, cascada y estanque.
- **Una escena del bosque puede traer su propio relieve** (`Relief`), piezas de cantería, tintes de estación y luces. La Caravana y los mapas del creador no cambian.
- **Láminas** `restos-bridge` (entrada de la misión y página del libro) y `restos-hall`: fotografías del tablero repintadas con `art/scripts/liturgia/plates.mjs` y `plates.py`. Sin gasto en servicios.
- Lady Eliza usa la figura de Morvane, el Merriod la de la Madre del Fango y el Ettin la del bruto de la cripta, como en el resto del tomo.

## Comprobaciones

- Reglas: `wreckage.spec.ts`. Terreno: `woodland.spec.ts`. Partidas enteras en el navegador: `e2e/wreckage.spec.ts` (una victoria con cuatro héroes y una derrota por la llamada con tres).
- Capturas del juego: `restos/juego/`.
- Rendimiento, RTX 3070 a 1600 × 900, unas 200 órdenes de dibujo y 1,7 millones de triángulos. Con la tarjeta fría, 3 a 7 ms por imagen. Con la tarjeta a 87 °C y frenada a 780 de 2100 MHz: 7 ms de mediana a distancia de juego (la Caravana, 4) y de 20 a 40 ms en la vista general de todo el mapa, donde lo que pesa es el bosque (sin él, 4 ms). Las medidas en caliente oscilan mucho; hay que repetirlas con la tarjeta fría antes de aligerar nada.
- La primera imagen del mapa ya no se para: de casi 3 s a un cuarto de segundo, al cargar de entrada las piezas de la guarida.
