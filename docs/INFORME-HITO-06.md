# Informe del Hito 06 — Héroes animados

Rama `feature/heroes-animados`, unida a `main` el 22/12/2026. Sin desplegar.

## Qué entra

- **Dieciséis héroes jugables, cuatro por arquetipo.** A Kael, Sylra, Eldric y Maelis se suman los doce de las fichas aportadas, con nombre propio y los números, capacidades y proezas de su ficha. Los supuestos están en [HEROES.md](HEROES.md).
- **198 clips compartidos por todos los esqueletos**, con posturas distintas para espada y escudo, hacha, dagas, arco, báculo, maza, martillo, cayado y hachuela.
- **Con `main` llegan Dorrin y Silvia**, así que se puede elegir entre 18. Las figuras usan las mallas nuevas de esa rama, e Ingrith ya tiene cuerpo propio.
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

- **Cartas:** 117 jugadas en el laboratorio con el motor real, entre 18 héroes. Sonó el clip esperado en todas.
- **Gestos:** la matriz dice, carta por carta, qué clip es propio y cuál es compartido.
- **Salas:** cuatro cartas se jugaron con dos navegadores en la misma sala, antes de unir `main`. Las demás no se han probado así.
- **Rendimiento:** 60 FPS en la entrada y en la sala del jefe con los dos grupos medidos.
- **Pruebas:** unitarias, 399 de 399 (motor 330, web 61, servidor 8). De navegador, 40 pasan, ninguna falla y 2 se omiten porque necesitan la voz local del narrador. La compilación de producción termina bien y no incluye el laboratorio.

## Límites conocidos

- **Orsen y Liss** usan los cuerpos de Kael y Sylra: el saldo de fal.ai se agotó antes de encargar sus mallas.
- **Defectos visibles menores:** restos de dedos junto a la cadera de Maelis, capa de Sylra algo abierta al disparar y espada que roza el escudo en el tajo. La lista completa está en la revisión.
- **Voces:** las grabaciones se generan en cada equipo y no van a git. Sin ellas, las frases salen como texto.
- **Tamaño de la descarga inicial:** 6,62 MB, frente al aviso de 6 MB del proyecto.
