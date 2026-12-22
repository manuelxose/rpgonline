# Dirección del libro interactivo

Sigue la [biblia de arte](../../../../../art/ART-BIBLE.md) y las disposiciones que el libro ya tiene (`panorama`, `encounter`, `dialogue`, `dungeon`…). Aquí se fija lo que cada página hace **por defecto**; el [storyboard](storyboard.md) y las escenas dicen solo lo que cambia.

## Secuencias de página

| Secuencia | Disposición | Qué hace | Estado |
|---|---|---|---|
| **Apertura del capítulo** (`prologue`, `c1_lead`) | Doble página | El libro se abre sobre negro; la brasa ilumina el papel desde dentro. La lámina tarda dos segundos en llegar | **[hay]**. Se enciende una vez: al volver a la página ya está encendida |
| **Paisaje ilustrado** (`c1_fork`, `c1_gate`, `c1_dawn`) | `panorama` | Empuje de cámara del 4 % en 12 s. Nada importante a menos de 6 % del lomo | **[hay]** |
| **Transición animada** | Paso de página | Vuelta normal. Tres excepciones: rasgado diagonal (al tablero), tinta que corre (rutas) y página en blanco (`c1_lost_seal`) | **[hay]**. La tinta sale de `c1_fork`, `c1_hub` y `c1_hub_late`, desde el sitio elegido; el rasgado, al entrar en cualquier tablero |
| **Ilustración de personaje** | `dialogue` | Retrato de medio cuerpo, borde deshecho en el pergamino | **[hay]** |
| **Conversación por capas** | `dialogue` ampliado | Fondo, retrato que escucha y retrato que habla, a tres profundidades | **[hay]** con los retratos que existen; sin retrato, se ve la lámina y el nombre |
| **Composición cinemática** | `panorama` | Los planos del storyboard sobre una sola lámina: recorte, empuje y luz. Sin vídeo | **[hay]**, en todas las páginas con lámina |
| **Intervención del narrador** | Cualquiera | Texto sin retrato, letra del libro. Si habla sobre un plano, la lámina no se mueve | **[hay]** |
| **Camino interactivo** (`c1_fork`, `c1_square`, `c1_streets`) | `encounter` | Enfocar un botón ilumina su zona de la lámina. También con teclado | **[hay]** |
| **Lugar revelado** (`c1_hub`, `night_watch`) | Mapa | La tinta dibuja el sitio desde su centro | **[hay]** en el valle; en `c1_hub`, el plano de Brasal, que también se toca |
| **Descubrimiento oculto** | Zona tocable sin señalar | Ver la lista. Nunca da premio ni bandera | **[hay]**, dibujado a línea sobre la lámina |
| **Cambio de capítulo** (`act1`) | Lámina `chapter-1` | Siete golpes, el mapa se abre y se entintan tres rutas | **[hay]** |

### Descubrimientos ocultos

| Dónde | Qué se toca | Qué pasa |
|---|---|---|
| `c1_coffin` | Las huellas | Se encienden las de perro: iban andando |
| `c1_gate` | La fuente | El centro del sol está gastado por dedos |
| `c1_supper` | El plato vuelto | Se gira. Nadie comenta nada |
| `c1_tower` | El tres en raya | Aparece una equis. En `c1_anselmo`, la partida de abajo tiene la misma |
| `crypt` | La mitad vacía del banco | La ceniza conserva la forma de alguien sentado |

Cada uno necesita texto alternativo y se alcanza con el tabulador.

## Cómo entra y sale una voz

Las columnas de la escena dan retrato, gesto, posición y dirección. El resto sale de esta tabla:

| Elemento | Valor por defecto |
|---|---|
| **Retrato** | `who-<voz>`. La expresión es la del gesto; si la lámina no la tiene, la más cercana de `expressions` en [assets.json](assets.json) |
| **Posición** | `I`: borde izquierdo, mira a la derecha. `D`: al revés. `C`: sobre el lomo, más pequeño |
| **Fondo** | La lámina del campo 16, desenfocada un 30 % y un tercio más oscura |
| **Luz** | La de la lámina: hogar, farol, luna. Quien habla, +15 %; quien escucha, −35 % |
| **Efecto** | Ninguno. Solo ceniza, humo o vapor cuando la escena los pide |
| **Entrada** | 0,3 s de fundido y 12 px desde su borde. Si ya estaba en la página, solo cambia la luz |
| **Texto** | Aparece entero a los 0,2 s de la voz. Nunca letra a letra |
| **Paso a la siguiente voz** | 0,5 s. Con «—» (interrupción) en la dirección, 0 s y se corta el audio anterior |
| **Voz** | La de la [hoja de grabación](../dialogues/recording-script.md). Sin grabación, texto solo **[hay]** |

**El Hueco** es la excepción: sin retrato, sin posición y sin nombre. Su texto usa la letra de quien dijo la frase y su audio es **la misma toma**, sin respiración («sin aire»). Por eso estas líneas se graban dos veces, normal y sin aire: `c1_supper.01`, `c1_vigil.promise.1`, `c1_noa.lie.1`, `c1_mine_partial.promise.1`, `c1_mine_lost.promise.1`, `c1_mine_partial.04`.

## Color y luz a lo largo del capítulo

| Tramo | Clave | Ámbar |
|---|---|---|
| Camino | Gris pizarra, barro | Solo lo que traen los héroes |
| Noche del toque | Azul muy oscuro | Los perros y las puertas |
| El día | Ocre pálido | Casi nada: el calor viene del suelo |
| Víspera | Negro y brasa | La hoguera |
| Cripta | Hierro y naranja | Pasa del rey al banco |
| Victoria | Blanco, la nieve cuaja | Se retira |
| Derrota | Gris tibio | Detrás de las tablas |

## Accesibilidad

- Con movimiento reducido: sin empujes ni vibraciones; ni la apertura a oscuras ni las tres transiciones especiales: la página cambia de golpe, como cualquier otra vuelta.
- Ningún plano da información que el texto no dé.
- Contraste del texto sobre papel: 4,5:1 o más, también con la página ennegrecida.
- El corte de sonido de `c1_gate` y el pitido de `c1_lost_seal` llevan subtítulo: «(Silencio)», «(Un pitido)».
