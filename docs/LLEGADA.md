# La llegada de los héroes

Al empezar una partida el escenario está vacío. La cámara encuadra la zona de despliegue y los héroes caen de uno en uno desde una grieta. Hasta que el último está en guardia nadie mueve, combate ni pasa turno. La demostración que juega sola va directa a la mesa, sin llegada. Solo ocurre al empezar: las partidas reanudadas y los cambios de sección ponen a los héroes en su casilla.

## Quién decide qué

| Capa | Archivo | Qué hace |
|---|---|---|
| Núcleo | `packages/game-core/src/arrival.ts` | `ARRIVAL` (tiempos) y `planArrival(estado, id)`: orden, segundo de cada héroe y duración |
| Mapa | `MapDef.arrival` (`order`, `gap`) | Orden narrativo y ritmo de una misión. Sin él, el orden es el de los participantes |
| Servidor | `apps/game-server/src/crypt-room.ts` | Abre la llegada, espera a que todos hayan cargado (`AOTH_ARRIVAL_WAIT`, 30 s; 0 la quita), da la salida, rechaza órdenes con `arriving` y la cierra |
| Sesión | `core/session.ts` | `arrival()`: el plan y el instante de salida en el reloj de esta página, corregido con media latencia. La partida local hace de servidor |
| Tablero | `render/board.ts` | Esconde a los héroes, precarga, elige la vista, lleva la cámara y lo limpia todo |
| Escena | `render/arrival/` | Grieta, tejido del cuerpo, bruma, partículas, luz y aire |
| Sonido | `core/arrival-sound.ts` | Siete capas sintetizadas |

La presentación no toca el estado: al acabar, las posiciones y las estadísticas son las que ya estaban.

**Mensajes.** El servidor manda `arrival` (plan y segundos transcurridos, o `null` mientras espera). El cliente contesta `arrival` con `{ id, skip }` cuando su tablero está listo. Quien entra tarde o recarga recibe el tiempo transcurrido y se incorpora en ese punto; mientras faltan jugadores por cargar se avisa en pantalla. En local no hay a quién esperar y siempre empieza por el primer héroe. Un mismo `id` no se repite. Se salta con el botón, `Esc`, `Espacio` o `Intro`; en línea, cuando lo piden todos los conectados.

## La secuencia de un héroe

| Segundo | Fase |
|---|---|
| 0,00 | El aire se tuerce, el polvo sube de las losas, destellos en las juntas (en suelo natural, en las vetas) |
| 0,24 | Se abre la grieta |
| 0,40 | Silueta entera, luego armadura y al final armas y equipo; baja tejiéndose |
| 1,20 | Contacto: golpe, onda, polvo, luz corta, temblor leve, bruma |
| 1,25–1,95 | Se absorbe el impacto y vuelve a la guardia |
| 2,25 | No queda nada de la llegada sobre el héroe; la bruma se disipa en 2–3 s |

Entre dos héroes pasan 1,5 s. Cuatro héroes: contactos a 1,9 / 3,4 / 4,9 / 6,4 s y control devuelto a 8,4 s, contando 0,7 s de cámara antes del primero. La cámara espera a que el último esté en guardia y vuelve a la vista de juego en 1,05 s, sin tirones; las líneas del tablero y las casillas a su alcance suben a la vez; la rejilla del tablero reaparece con el control.

La altura de salida es 1,9 veces la del héroe y se recorta bajo cubiertas y techos (`headroom`, `dropOf`). La bruma se simula en una rejilla sobre el terreno (`mist-field.ts`): la empuja cada aterrizaje, la frenan muros y columnas, baja por las cuestas y no cae al piso de abajo. Junto a un héroe que aterriza la bruma no pasa de la rodilla hasta que se incorpora (`lid`), y a cielo abierto es más fina. La grieta se dibuja tan honda como la espalda del héroe: vista desde arriba, un plano por su eje le taparía la cabeza. Si el decorado tapa la bajada, el tablero gira un cuarto de vuelta antes de empezar (`turnToSee`).

## Perfiles

`render/arrival/profiles.ts`. Dependen del arquetipo y del arma, nunca del nombre. Cada uno tiene su color, su forma de grieta (`gash`: anchura y dientes), su caída, su bruma y su sonido.

| Perfil | Quién | Carácter |
|---|---|---|
| `warrior` | Guerreros | Ámbar y rojo de fragua, caída a plomo, más polvo, metal |
| `scout` | Exploradores | Verde y plata, viento, bruma hacia los lados |
| `shade` | Exploradores con dagas | Violeta apagado, bruma oscura y rápida, casi sin ruido |
| `mage` | Magos | Azul violeta, muchos filamentos, baja suspendido |
| `healer` | Sanadores | Oro viejo y marfil, solemne, destello cálido |

Los clips `arrive_<postura>` (nueve) salen de `art/scripts/hero_clips.py` y su fuente editable es `art/blender/heroes/hero_clips.blend`. El contacto está en 0,65 s en todos. El guion toma el esqueleto de ese mismo `.blend`, no de una figura: así los demás clips no cambian al exportar. En el juego, `scrub.plant` corrige en cada figura lo que la flexión hundiría las suelas.

## Calidad gráfica

`ARRIVAL_QUALITY` en `profiles.ts`.

| Preset | Capas de bruma | Celdas por casilla | Partículas | Octavas de ruido | Distorsión del aire |
|---|---|---|---|---|---|
| Bajo | 7 | 5 | 260 | 2 | no |
| Medio | 10 | 7 | 620 | 3 | no |
| Alto | 14 | 9 | 1100 | 4 | sí |
| Ultra | 20 | 11 | 1700 | 4 | sí |

Solo se dibujan las teselas con bruma y cada píxel vacío se descarta antes del ruido caro. La llegada espera (15 s como mucho) a que figuras y decorado estén cargados, porque la vista se elige según lo que tape a los héroes. Durante esa carga el tablero ensaya un fotograma oculto con los héroes, la grieta y sus sombras, para que ningún shader se compile a mitad de la caída. La ficha del héroe activo también se monta durante la llegada, invisible e inerte: crearla justo al devolver el control congelaba la imagen.

Con «Reducir movimiento» no hay cámara, temblor ni distorsión, la caída es menor y salen la mitad de partículas. Con los dados en «Omitir» no hay llegada.

## Ver, medir y probar

Con el juego en marcha (`pnpm dev`):

```powershell
node art/scripts/arrival-capture.mjs --name cripta --size 1920x1080
node art/scripts/arrival-capture.mjs --map raven_tower_1 --still 1.7 --still 2.1
node art/scripts/arrival-capture.mjs --quality medium --bench
node art/scripts/arrival-capture.mjs --quality high --fps
node art/scripts/arrival-capture.mjs --quality high --bench --discrete   # con la gráfica dedicada; sin esto Chrome usa la integrada
```

El primero filma la secuencia con su sonido y dice cuánto se aparta cada golpe de su contacto. El segundo saca fotos. El tercero mide el coste alternando fotogramas con y sin llegada. El cuarto la deja correr a su ritmo y cuenta los FPS durante la llegada y en la partida que sigue. Todo va a `test-results/arrival/`.

Pruebas: `arrival.spec.ts` (núcleo), `room.spec.ts` (servidor), `render/arrival/*.spec.ts` y `core/arrival-sound.spec.ts` (cliente) y `e2e/arrival.spec.ts` (de uno en uno, salto, dos clientes y recarga a mitad).

Las medidas están en [PERFORMANCE.md](art/PERFORMANCE.md) y la revisión independiente en [LLEGADA-REVISION.md](art/LLEGADA-REVISION.md).
