# Informe del Hito 05 — Campaña completa

Rama `feature/m03b-art-direction-overhaul`. El Hito 05 convierte el libro de campaña en la campaña de [REGLAMENTO.md](REGLAMENTO.md) §16, §19–§21 y [MISIONES.md](MISIONES.md) §4 y §6. Las reglas viven en el motor (`packages/game-core`); el libro (`campaign-book.ts`) las aplica entre misiones y el servidor sigue siendo quien tira los dados.

## Qué entra

- **Ocho clases con su mazo.** Cada héroe elige una de dos clases en la entrada de la primera misión: Kael, Baluarte o Verdugo; Sylra, Saeta o Rastreadora; Eldric, Piromante o Criomante; Maelis, Custodia o Penitente.
  - Cada clase trae su carta básica, su equipo y un mazo de cuatro cartas que cuestan 1, 1, 2 y 3 XP.
  - Son 31 cartas nuevas, todas con mecánicas que el motor ya tenía: dados, perforación, brasas, estados, radio, curación.
  - La tabla está en REGLAMENTO §19.
- **XP por héroe y del Hueco.** Cada misión da 1 XP a cada héroe y al Hueco, gane quien gane. Los héroes gastan la suya en el campamento para aprender cartas de su clase.
- **Oro, mercado y reventa.**
  - El botín que se encuentra en la mazmorra se convierte en oro al terminar la misión: 25 los consumibles y entre 50 y 100 el equipo.
  - Cada acto tiene un mazo de mercado de 8 cartas. En cada visita, Garrán saca una carta por héroe más una.
  - Lo comprado sale de la bolsa común. Se revende a mitad de precio, redondeado a 25; el equipo de clase se revende por 25.
  - Se equipa en el campamento o en el mercado.
- **Presagios de nivel 1 a 3.** A los 15 básicos se suman 14 de campaña: 4 de Hueste, 4 de Insidia, 4 de Maleficio y 2 universales.
  - Una carta cuesta tantos XP como su nivel. El nivel 2 pide dos cartas de nivel 1 de su tipo y el nivel 3, tres cartas de su tipo; las universales no piden nada.
  - Cada carta comprada entra en el mazo en lugar de una básica de su tipo, así que el mazo sigue teniendo 15.
  - El Hueco ahorra para la mejor carta que puede comprar y reparte los tipos.
  - Los efectos de los Presagios ahora son datos de la carta (daño, estado, fatiga, dados, curación, refuerzos, robo, reloj). La IA juega en cada momento la carta más fuerte que tiene.
- **Reliquias de dos caras.** Hay 12, y solo se ganan como premio de una misión.
  - La cara de los héroes es un abalorio que va a la mochila más ligera y no se puede vender.
  - La cara del Hueco la lleva un heraldo en las misiones siguientes, una por heraldo: más Vida, un dado de ataque o de defensa, o Velocidad.
- **Premio del ganador.** Cada misión del libro tiene el premio que fija MISIONES §6: oro por héroe, 1 XP más para el Hueco o una reliquia.
- **Acto II.** Empieza al resolver el Interludio.
  - Los monstruos tienen 2 de Vida más y 1 dado de poder más. Los heraldos, 4 de Vida base más y también 1 dado de poder más.
  - La primera visita al mercado saca todo lo que queda del Acto I, y desde la siguiente se vende el mazo del Acto II.
- **Guardado.** `aoth.book.v2` guarda todo lo que pide §20.7: XP, oro, clases, cartas, equipo, reliquias, el mazo del Hueco, los ganadores y la misión actual. Los libros de antes de este hito se migran: cada héroe recibe la XP de la bolsa común y el Hueco, la que habría ganado.
- **Juego épico.** En *Elegir mazmorra* se elige el nivel: Básico, Avanzado o Experto.
  - Avanzado: cada héroe recibe una clase, 3 XP de cartas y 150 de oro del mercado del Acto I (el oro se junta); el Hueco, 4 XP de Presagios.
  - Experto: 6 XP y 250 de oro por héroe, también del mercado del Acto II; el Hueco, 8 XP y valores de Acto II.
  - *Reiniciar* conserva el nivel.

## Pruebas

| Prueba | Resultado |
|---|---|
| Motor (`vitest`) | 144 de 144. Incluye la campaña simulada completa por las dos ramas: 9 misiones, Acto II, premios y Final correcto. |
| Web (`vitest`) | 18 de 18 |
| `ng build` | Correcto |
| E2E del libro | 8 de 8. Incluye la fase de campaña con carta de clase, compra, reventa y elección de misión. |

Simulación del bot, 12 partidas por mazmorra, con las dos combinaciones de clases recién elegidas:

| Clases | Cripta | Forjas | Santuario |
|---|---|---|---|
| Baluarte, Saeta, Piromante, Custodia | 100 % | 92 % | 92 % |
| Verdugo, Rastreadora, Criomante, Penitente | 92 % | 58 % | 92 % |

Juego épico, 10 partidas por mazmorra:

| Nivel | Cripta | Forjas | Santuario |
|---|---|---|---|
| Avanzado | 70 % | 50 % | 80 % |
| Experto | 70 % | 30 % | 60 % |

El bot gana menos en épico que en básico. El Hueco mejora más que los héroes porque el bot no aprovecha bien todas las cartas compradas. Experto en las Forjas (30 %) es la combinación más dura.

## Lo que falta y decisiones abiertas

- **Seis misiones nuevas, el Interludio y el Final no tienen mazmorra jugable.** En el libro aparecen como «pendientes»: el Bosque, la Bóveda, la Brecha, las seis del Acto II y los dos Finales. Necesitan mapas, monstruos y heraldos nuevos, y su arte, según AGENTS.md, son modelos realistas hechos sobre MPFB y validados por puertas. Hace falta decidir el orden y si se hace ya ese arte.
- **Campaña lineal retirada.** Ya no existen *Nueva campaña*, el modo *Campaña* del lobby ni su código en SQLite. Tampoco la fase de campamento con subida de nivel. Las salas en línea juegan la mazmorra suelta. Las partidas guardadas de esa campaña se avisan y se descartan (§20.7). Queda pendiente llevar el libro al servidor para jugarlo en línea: es trabajo propio.
- **Valores de Acto II.** La documentación no daba cifras. Las elegidas están en REGLAMENTO §15 y se pueden ajustar.
- **No incluido:** el objeto *Pico de Tavia* de las Minas, que necesita su mazmorra.

## E2E

`e2e/book.spec.ts`: 8 de 8. La fase de campaña falló en la primera pasada porque esperaba el oro de antes del premio de la Cripta (125 en lugar de 225). Corregida la cifra, pasó (27 s); las otras 7 pasaron a la primera (6,2 min).
