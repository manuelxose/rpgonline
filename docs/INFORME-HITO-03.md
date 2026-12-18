# Informe del Hito 03 — Núcleo de reglas

Rama `feature/m03b-art-direction-overhaul`. El Hito 03 lleva al motor (`packages/game-core`) y a la mesa las reglas de [REGLAMENTO.md](REGLAMENTO.md) §5–§9, §11 y §14. Las partidas guardadas antes de este hito siguen cargando: al abrirlas se añade la fatiga y *Congelado* pasa a *Inmovilizado*. Aun así, el balance de una partida a medias cambia.

## Qué entra

- **Seis dados.** Marfil (ataque), carmesí y ámbar (potencia), ceniza, acero y obsidiana (defensa). Los símbolos son daño ♥, brasa ✦, alcance, escudo ▲ y fallo ✕. Todo ataque tira el marfil más los dados de potencia de su carta. Desaparecen el crítico, la precisión y la cobertura.
- **Ataque.** Cualquier ✕ falla. Un ataque a distancia también falla si el alcance de la tirada no llega a la distancia, contada desde una casilla adyacente. Cada efecto ✦ se paga una vez por ataque, y un héroe puede gastar una brasa sobrante para recuperar 1 de fatiga. Cada ▲ anula un ♥; Perforante ignora escudos. Un estado solo se aplica si el ataque hace al menos 1 de daño después de la defensa.
- **Fatiga y Aliento.** Las cartas de los héroes cuestan fatiga en vez de recarga, y la fatiga nunca puede superar el Aliento. El movimiento extra también se compra con fatiga. *Descansar* (1 acción) borra toda la fatiga al terminar el turno y sustituye a *Defender*. Los monstruos conservan sus recargas.
- **Atributos y pruebas.** Fuerza, Sabiduría, Voluntad e Instinto, de 1 a 5. Una prueba tira acero + obsidiana y se supera con tantos ▲ o menos que el atributo. Los monstruos fallan todas las pruebas.
- **Estados en el turno de la víctima.** Al empezar el turno, el veneno pide una prueba de Fuerza (fallarla cuesta 1 de daño) y la quemadura hace 1 de daño. Al terminar, la quemadura se quita con Instinto, la inmovilización con Fuerza y la debilidad con Voluntad, y el aturdimiento desaparece. Escudado y Provocando cuentan rondas. Los estados negativos de un monstruo duran hasta el final de su siguiente activación. *Congelado* pasa a llamarse *Inmovilizado*.
- **Derribo.** Al caer, la fatiga sube al máximo. *Levantarse* ocupa todo el turno: se tiran 2 carmesí, la vida pasa a ser el número de ♥ (mínimo 1) y se recuperan tantos puntos de fatiga como ✦ salgan. *Reanimar* es la misma tirada hecha por un aliado adyacente, por 1 acción. Cualquier curación levanta al héroe.
- **Movimiento y visión.** Las diagonales se permiten siempre. Se ve a un objetivo si alguna recta de esquina a esquina no cruza un muro, un obstáculo ni una figura en pie. Rozar una esquina no corta la línea, recorrer un borde sí. Las casillas adyacentes siempre se ven.
- **Terreno.** El agua cuesta 2 y apaga la quemadura. El foso (`_`) hace 2 de daño y detiene el movimiento; salir de él cuesta una acción. La lava (`%`) quema 1 al entrar y derrota a quien termine su turno en ella. Pilares, estatuas, escombros, braseros, sarcófagos y tronos bloquean el paso y la visión.
- **Mesa.** Bandeja de dados con los seis dados, ✦, el alcance con su número y ✕. Botones de *Descansar* y *Levantarse*. Fatiga y Aliento en la ficha del héroe. El desglose del ataque muestra el alcance, el fallo y las brasas. *Cómo jugar* está reescrito en castellano e inglés.

## Valores

| Héroe | Vida | Vel | Defensa | Aliento | Fue / Sab / Vol / Ins |
|---|---|---|---|---|---|
| Kael | 14 | 4 | Acero | 4 | 4 / 2 / 3 / 2 |
| Sylra | 10 | 5 | Ceniza | 5 | 2 / 3 / 2 / 4 |
| Eldric | 8 | 4 | Ceniza | 5 | 1 / 5 / 3 / 2 |
| Maelis | 12 | 4 | Acero | 4 | 2 / 3 / 4 / 2 |

Los monstruos pasaron a: guardia 5 de vida con acero; arquero 4 con acero; sectario 5 con acero; bruto 12 con obsidiana; Varkhul 32, Brannoc 44 y Seradyn 52, todos con obsidiana (Seradyn suma una ceniza). Sus ataques ganaron un dado de potencia y una brasa de +1 de daño.

## Balance medido

`pnpm simulate 16`: el bot heurístico juega 16 partidas por mapa a nivel 1.

| Mapa | Antes (reglas del GDD) | Primera prueba con las reglas nuevas | Tras el ajuste |
|---|---|---|---|
| Cripta | 100 %, 13 rondas | 100 %, 9,7 rondas | 100 %, 11,1 rondas |
| Forjas | 100 %, 17,1 rondas | 100 %, 9,9 rondas | 100 %, 11,7 rondas |
| Santuario | 70 %, 30,3 rondas | 100 %, 10,3 rondas | 100 %, 14,3 rondas |

La campaña completa, con progresión, se terminó 16 de 16 veces sin reintentos; sus tres mazmorras duran de media 11,1, 10,5 y 9,8 rondas.

Con las reglas nuevas, los héroes fallan alrededor de un 25 % de sus ataques, y un monstruo hace entre 2,5 y 3 de daño por ataque. En cada partida hay de 1,5 a 2,9 derribos.

**La derrota es casi imposible.** Un héroe derribado se levanta solo, así que el grupo solo pierde si cae entero en la misma ronda. Esto no se corrige subiendo los números. La presión tiene que venir de los objetivos con tiempo y de los Presagios del Hueco, que llegan en el Hito 04. Hasta entonces, la medida útil es la duración de la partida y el número de derribos, no el porcentaje de victorias.

## Qué queda fuera

- Ataque sin arma.
- Estallido con fuego amigo: las áreas siguen dañando solo a enemigos.
- Equipo por manos, armadura y abalorios, e intercambio al moverse.
- Mazo de botín con valor en oro.
- Capacidades propias de los héroes (última columna de §2).
- Fatiga forzada por efectos.
- Heroica una vez por tramo: hoy se recupera cada ronda, como antes.
- Que los monstruos abran puertas.
- Que el Hueco robe una carta al derribar a un héroe (Hito 04).
- Atributos y pruebas para los heraldos (Hito 04). Hoy los jefes fallan las pruebas como cualquier monstruo.
- Los fosos y la lava funcionan en el motor y en sus pruebas, pero ningún mapa de la campaña los usa todavía, y la mesa no tiene aún una pieza para dibujarlos.

## Validación

- Motor: 104 pruebas, entre ellas las nuevas de `rules.spec.ts`: visión por esquina y por borde, obstáculos, agua, foso, lava, límites de fatiga, movimiento extra, pruebas de atributo por Monte Carlo y monstruos que fallan.
- Interfaz: 18 pruebas. Servidor: 9 pruebas.
- Compilación sin errores del motor y de la web.
- E2E: ver el resumen de la entrega.
