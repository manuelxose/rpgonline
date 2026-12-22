# Informe del Hito 06 — Héroes animados

Rama `feature/heroes-animados`, sin subir, sin unir a `main` y sin desplegar.

## Qué entra

- **Dieciséis héroes jugables, cuatro por arquetipo.** A Kael, Sylra, Eldric y Maelis se suman los doce de las fichas aportadas, con nombre propio y los números, capacidades y proezas de su ficha. Los supuestos están en [HEROES.md](HEROES.md).
- **198 clips compartidos por todos los esqueletos**, con posturas distintas para espada y escudo, hacha, dagas, arco, báculo, maza, martillo, cayado y hachuela.
- **Combate sincronizado.** El motor decide el resultado y la imagen lo sigue. La reacción llega con el impacto del clip o cuando llega el proyectil.
- **Elección de héroe** con vista 3D, en local y en sala. Un grupo lleva como máximo dos héroes del mismo arquetipo.
- **Laboratorio** en <http://localhost:4200/dev/animation-lab>, solo en desarrollo.

## Las quince entregas

| Entrega | Dónde |
|---|---|
| 1. Código | `packages/game-core`, `apps/game-server`, `apps/web` |
| 2. Fuentes de Blender | `art/blender/heroes/*.blend` y los guiones de `art/scripts/` |
| 3. Archivos del juego | `apps/web/public/assets/models/characters/` y `gear/class-gear.glb` |
| 4. Biblioteca de clips | `characters/hero-clips.glb`; sus tiempos, en `render/art/clips.ts` |
| 5. Registro de arquetipos | `render/art/archetypes.ts` |
| 6. Elección de héroe | `ui/roster.ts` y `render/hero-stage.ts` |
| 7. Integración en combate, campaña y salas | `game/presenter.ts`, `render/art/hero-figure.ts` |
| 8. Laboratorio | `ui/lab.ts` |
| 9. Pruebas automáticas | `heroes.spec.ts`, `archetypes.spec.ts`, `hero-figure.spec.ts`, `e2e/` y `art/scripts/hero-lab.mjs` |
| 10. Matriz de cobertura | [MATRIZ-ANIMACION.md](art/MATRIZ-ANIMACION.md) |
| 11. Antes y después | [antes-despues.png](art/qa/heroes/antes-despues.png), anterior a las últimas correcciones |
| 12. Rendimiento | [RENDIMIENTO.md](RENDIMIENTO.md) |
| 13. Procedencia y licencias | [MANIFIESTO-DE-ASSETS.md](MANIFIESTO-DE-ASSETS.md) |
| 14. Revisión independiente | [INFORME-QA.md](art/qa/heroes/INFORME-QA.md) |
| 15. Cómo añadir un héroe | [ANIMACION.md](ANIMACION.md) |

## Comprobado

- **Cartas:** las 95 se jugaron en el laboratorio con el motor real. Sonó el clip esperado en todas y no hubo errores.
- **Gestos:** esas 95 cartas usan 53 gestos distintos y 36 son de una sola carta. El resto son compartidos y la matriz lo dice carta por carta.
- **Salas:** cuatro cartas se jugaron con dos navegadores en la misma sala, con el mismo clip y el mismo estado en ambos. Las demás no se han probado así.
- **Pruebas:** unitarias, 380 de 380 (motor 320, web 52, servidor 8). De navegador, 39 pasan, 2 se omiten y 1 falla: la cinemática de Rellegar (`book.spec.ts:90`), que falla igual en `main`. La partida de cuatro jugadores falló una vez al entrar en la sala, con la compilación y las demás pruebas a la vez, y pasó al repetirla con menos carga.
- **Compilación de producción:** termina bien y no incluye el laboratorio

## Límites conocidos

- **Tres héroes sin cuerpo propio.** Orsen, Liss e Ingrith usan los de Aldous, Sylra y Kael. El saldo de fal.ai se agotó antes de encargar sus mallas.
- **La sala del jefe no llega a 60 FPS.** La entrada va a 60. En la sala del jefe se midieron 57 con el grupo original y 52 con Torvald, Nilo, Vesna y Runa. Se midió antes de la última corrección de clips, que no añade geometría.
- **Defectos visibles de malla.** Los más claros son los costados del vestido de Maelis y la túnica de Eldric al correr. La lista completa está en la revisión.
- **Tamaño de la descarga inicial:** 6,60 MB frente al aviso de 6 MB del proyecto.
- **Rellegar y Splig** están en otra rama y no se han probado con estos héroes.
