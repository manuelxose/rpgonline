# Informe del Hito 04 — El Hueco

Rama `feature/m03b-art-direction-overhaul`. El Hito 04 convierte a los enemigos en un bando que juega para ganar, como piden [REGLAMENTO.md](REGLAMENTO.md) §3 y §15–§17 y [MISIONES.md](MISIONES.md) §1 y §5. Las partidas guardadas antes de este hito siguen cargando: al abrirlas, el Hueco recibe su mazo y su reloj, y el Bruto coloca su segunda casilla.

## Qué entra

- **Turno del Hueco.** Sustituye a la fase enemiga y a la de entorno, que desaparece. En orden:
  1. avanza el reloj si toca;
  2. roba un Presagio y juega los de «al empezar su turno»;
  3. resuelve los peligros anunciados;
  4. activa a todos sus grupos.
  Las invocaciones periódicas del jefe pasan a este turno.
- **Reloj del Hueco.** Cada mazmorra tiene un contador que se ve arriba, junto al objetivo. Si llega al límite, gana el Hueco:
  - **Cripta:** avanza al final de cada ronda; límite 16.
  - **Forjas:** avanza en cada turno del Hueco en que Brannoc está despierto y ningún héroe está junto a él; límite 8. MISIONES proponía 5, pero con 5 el simulador perdía 3 de cada 4 partidas.
  - **Santuario:** avanza al empezar el turno del Hueco si un sectario pisa una runa; límite 6. Los sectarios buscan las runas.
- **Derrota al final de la ronda.** El Hueco también gana si todos los héroes siguen derribados al acabar una ronda. Mientras tanto, un héroe todavía puede levantarse en su turno.
- **Grupos y capitanes.** Cada tipo de monstruo forma un grupo cuyo tamaño, `[comunes, capitanes]`, depende del número de héroes: guardias 2+1, 3+1 y 4+1; arqueros 1+1, 2+1 y 3+1; sectarios 1+1, 2+1 y 2+1; brutos 1+0, 0+1 y 1+1.
  - Los mapas no cambian: sobran figuras con menos héroes, y las más profundas son capitanes.
  - Un capitán tiene +2 de Vida y un dado de defensa más fuerte (la obsidiana suma una ceniza). En el tablero lleva un aro de brasas.
  - Los refuerzos no superan el tamaño del grupo.
  - El Hueco activa un grupo entero antes del siguiente, empezando por el más cercano a los héroes.
  - Cada monstruo hace 2 acciones con un solo ataque: si no puede atacar, mueve dos veces.
- **Monstruos grandes.** El Bruto ocupa 1×2.
  - Bloquea y recibe golpes en sus dos casillas, y se le ve desde cualquiera de ellas.
  - Se mueve como si ocupara una y al llegar se recoloca en la orientación que quepa.
  - El foso y la lava solo le afectan si sus dos casillas lo son, y un empujón desplaza el cuerpo entero.
  - En el tablero se dibuja centrado sobre una peana alargada.
- **Presagios.** Los 15 básicos tienen nombres y textos propios:
  - Hueste: *Marea de ceniza*, *Coro de huesos*, *Llamada del Hueco*, *Remiendo negro*, *Piel de lápida*.
  - Insidia: *Ceniza que agarra*, *Losas de agujas*, *Lazo de brasas*, *Esporas de tumba*, *Glifo falso*.
  - Maleficio: *Miembros de plomo*, *Susurro podrido*, *Pavor*, *Duda*, *Rencor*.

  Cómo se juegan:
  - La mano inicial tiene tantas cartas como héroes. El Hueco roba 1 al empezar su turno y 1 por cada héroe que derriba, y cuando se acaba el mazo baraja el descarte.
  - La IA juega una carta cuando su momento llega y le sirve: refuerza a un monstruo que podría rematar, pone trampas tras un movimiento, cura a quien ha perdido 3 o más…
  - Solo un Presagio por momento y objetivo en cada ronda.
  - El servidor oculta la mano: los jugadores ven cuántas cartas tiene, no cuáles. Al jugarse, cada carta sale en un cartel y en la crónica.
- **Heraldos.** Varkhul, Brannoc y Seradyn tienen atributos y hacen pruebas como los héroes. Su Vida es una base más una cantidad por héroe: 12+5, 16+7 y 20+8. Con cuatro héroes valen 32, 44 y 52, lo mismo que antes.

## Balance medido

`pnpm simulate 16` a nivel 1, con el bot heurístico jugando también al reloj:

| Mapa | Hito 03 | Hito 04 |
|---|---|---|
| Cripta | 100 %, 11,1 rondas | 100 %, 12,4 rondas |
| Forjas | 100 %, 11,7 rondas | 69 %, 13,1 rondas |
| Santuario | 100 %, 14,3 rondas | 94 %, 14,5 rondas |

La campaña completa se terminó 16 de 16 veces; las Forjas necesitaron 17 intentos.

La derrota vuelve a existir. En las Forjas llega sobre todo por el reloj: Brannoc mantiene la distancia con su largo alcance, y la presión de los Presagios hace el resto. La Cripta sigue siendo la misión de entrada.

## Qué queda fuera

- Valores de Acto II, reliquias de los heraldos y compra de Presagios de nivel 2 y 3 (Hito 05).
- Los relojes de las misiones nuevas: solo existen las tres mazmorras actuales.
- Un modelo propio para el Bruto de 1×2: sigue siendo la figura de antes, centrada sobre una peana alargada.
- Partidas de 2 o 3 héroes en la interfaz. El motor ya las admite y dimensiona los grupos (`heroes` en `createGame`), pero el menú y el lobby siempre ponen a los cuatro.
- Una IA del Hueco que planifique: juega cada Presagio con reglas sencillas cuando llega su momento.

## Validación

- Motor: 126 pruebas. `hollow.spec.ts` cubre:
  - los tres relojes, la derrota al final de la ronda y el atajo de depuración `clockNear`;
  - los tamaños de grupo con 2, 3 y 4 héroes, los capitanes y el tope de refuerzos;
  - el mazo, la mano oculta, el robo, el robo al derribar, un maleficio, una trampa con la regla de un Presagio por momento, y *Coro de huesos*;
  - la ocupación, el alcance, la visión, el foso del Bruto de 1×2, y la Vida y las pruebas de los heraldos.
- Servidor: 9 pruebas.
- E2E nueva, `e2e/hollow.spec.ts`: el Hueco gana la Cripta porque se cumple su reloj, con héroes todavía en pie. Además comprueba el reloj y la mano en la barra superior.
- E2E de juego pasan todas: `hollow`, `effects`, `table` (7), `playthrough`, `multiplayer` y `campaign`.
