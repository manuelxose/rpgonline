# El Pacto del Crisol

Misión de dos encuentros enlazados: `crucible_observatory` (El Observatorio del Hollín) y `crucible_chamber` (La Cámara del Crisol). En el primero hay que sacar cinco núcleos de condensación por el andén de carga antes de que se cierre la ventana. En el segundo, derribar al Custodio Vhar mientras la presión del crisol sube. Lo que se saque del primero decide con cuánta presión empieza el segundo.

## Auditoría previa

| Qué pide el encargo | Qué había ya | Qué falta |
| --- | --- | --- |
| Rejilla con alturas, pisos y conectores | `elevation`, `deck`, escaleras, rampas y saltos (`map.ts`, `pathfinding.ts`); línea de visión con pisos | Montacargas: un paso entre dos alturas que se abre y se cierra |
| Encuentro declarado como datos | `EncounterDef` (`encounter.ts`) y su panel en el creador de mundos | Cargas que se llevan, medidores que suben por ronda, aparatos con espera |
| Dos mapas y consecuencias | Misiones por secciones (`mission.next`, `s.entered`, `s.outcomes`) | Que el medidor de B arranque según cómo acabó A |
| Jefe con estados | Fases por vida, cartas con aviso y marcas en el suelo (`beasts.ts`) | Canalizar, sobrecalentarse y quedar expuesto |
| Aspecto | Juego de piedra tallada en Blender que levanta la arquitectura desde el mapa (`vault.ts`, `art/scripts/masonry`) | Terrazas abiertas al vacío, suelos circulares, barandas de hierro, pasarela, maquinaria con clips |
| Enemigos | 84 del bestiario; ninguno es un vigía, sabueso o autómata de la Orden | Cuatro figuras nuevas |
| Guardado, reconexión, niebla | Servidor autoritativo, instantáneas y `redact.ts` | Nada: los estados nuevos viajan en la misma instantánea |

Referencia de rendimiento antes de tocar nada: la de `LITURGIA-CARMESI.md` (misma máquina y mismo aspecto).

## ADR: decisiones de arquitectura

1. **Todo es dato.** Ninguna regla nombra estos mapas ni a Vhar. Los medidores, las cargas, el montacargas, la espera de los aparatos y las posturas de un jefe son campos de `EncounterDef`, `MapDef` o la ficha del enemigo, y se editan en el creador de mundos.
2. **Un solo medidor para alarma y presión** (`gauges`). La alarma de A y la presión de B son la misma pieza con números distintos: sube al cerrar la ronda, avisa a partir de un valor, deja de avisar por debajo de otro y, al llegar al tope, concede una ronda entera antes de romperse. Dos árbitros distintos acabarían contradiciéndose.
3. **Los núcleos son objetos del tablero, no cosas del inventario** (`cargo`). Su sitio (tablero, encima de alguien, fuera, perdido) y su estabilidad son dos datos aparte, como pide el encargo, y cada núcleo es un único objeto, así que no puede duplicarse.
4. **El montacargas es un paso, no una animación** (`MapDef.lifts`). Une dos casillas vecinas de distinta altura y solo se puede usar con su marca encendida. Vale igual para héroes y para la IA porque lo resuelve la búsqueda de caminos. La plataforma se mueve cuando el servidor confirma el paso.
5. **Alturas:** un nivel es media unidad. Los +2,4 m del encargo son 4 niveles, los −1,2 m son −2, los +1,8 m son 3 y los −4 m son −6. Se conservan proporciones y se respeta que un tramo de escalera sube dos niveles por casilla.
6. **Prioridad del último instante:** si Vhar cae en la misma ronda en que se cumple el plazo, gana la compañía. La muerte se resuelve al ocurrir y la presión solo al cerrar la ronda.
7. **Arquitectura desde el mapa.** Los planos se dibujan en `art/scripts/crisol/plan.py`. El aspecto `vault` levanta muros, arcos y barandas. Se le añaden terrazas que caen a la niebla, suelos circulares, pasarelas de hierro y un viaducto, que sirven a cualquier mapa.
8. **Las máquinas llevan clips.** Se exportan de Blender con sus piezas separadas y sus acciones con nombre; el juego las reproduce al recibir el estado del servidor y nunca al revés.

## Planos

`python art/scripts/crisol/plan.py` los imprime y escribe `crucible-plans.ts`.

| Observatorio | Altura | Papel |
| --- | --- | --- |
| Recepción | +2 | Llegada, en una terraza sobre la niebla |
| Pasarela | +2 | Cruza el patio por arriba hasta la galería; se camina también por debajo |
| Patio del horno | 0 | Centro; el foso ocupa el medio y se rodea |
| Galería de condensación | +2 | Estación y vigías |
| Filtros inferiores | −1 | Rampa desde el patio, canal seco, segunda estación, escalera de servicio al taller |
| Taller | 0 | Sabuesos, cofres, cobertura |
| Andén de carga | 0 | Terminal y pie del montacargas |
| Salida de mantenimiento | 0 | Tras la reja; de ahí parte el viaducto |

| Cámara | Altura | Papel |
| --- | --- | --- |
| Esclusa | 0 | Llegada |
| Anillo | 0 | Rodea el pozo; dos caminos a la plataforma |
| Regulación térmica | +1,5 | Volante; galería directa a la plataforma |
| Plataforma del Custodio | +1,5 | Vhar |
| Purga | 0 | Palanca; al usarla se abre el atajo |
| Enfriamiento | −1 | Compuerta y estanque |
| Pozo y foso | −3 | No se pisa |
| Evacuación | 0 | Tras la reja, el botín |

Capturas del esqueleto en el juego: `pacto-crisol/blockout-observatorio.jpg` y `pacto-crisol/blockout-camara.jpg`.
