# Animación de los héroes

## Piezas

| Qué | Dónde |
|---|---|
| Registro de arquetipos: arma → postura, héroe → aspecto, carta → clip, proyectil, efecto y sonido | `apps/web/src/app/render/art/archetypes.ts` |
| Máquina de estados: qué clip suena, mezcla, cola e interrupciones | `render/art/hero-figure.ts` |
| Armas en la mano, cuerda del arco, frascos | `render/art/loadout.ts` |
| Biblioteca de clips (generada) y sus tiempos | `characters/hero-clips.glb`, `render/art/clips.ts` |
| Fuentes de Blender | `art/blender/heroes/*.blend`, `art/scripts/hero_clips.py`, `hero_rig.py`, `class_gear.py` |
| Paso de los eventos del motor a movimientos | `game/presenter.ts` |
| Laboratorio (solo en desarrollo) | <http://localhost:4200/dev/animation-lab> |

El motor de reglas decide y el presentador solo enseña. El golpe se resuelve antes de animar, y la reacción del blanco espera al instante de impacto del clip (`hits`). Un fallo provoca esquiva o nada, nunca daño.

Prioridad, de mayor a menor: gesto (ataque, reacción, caída, reanimación), en el suelo, en marcha, giro, estado, reposo.

## Añadir un héroe

1. **Reglas:** entrada en `UNIT_DEFS` y en `ROSTER` (`packages/game-core`), con sus cartas. Una capacidad nueva va en `engine.ts` con una prueba en `heroes.spec.ts`.
2. **Textos:** `capacity_<id>` y `capacityDesc_<id>` en `core/i18n.ts`, en español y en inglés; nombres en inglés en `content/en.ts`.
3. **Retrato:** `apps/web/public/art/hero-<id>.webp`.
4. **Figura:** vistas y malla en `docs/art/<id>/`, medidas en `FIG` de `hero_rig.py`, y después:

   ```powershell
   pnpm -s blender art/scripts/hero_rig.py -- <id>
   ```

   Sin malla propia, `stand: '<otro héroe>'` en `LOOKS` toma prestada una.
5. **Aspecto:** entrada en `LOOKS` (color, victoria, gestos de reposo, ritmo).
6. **Cartas nuevas:** entrada en `CASTS`. `by` da la variante de cada arma.
7. **Comprobar:** `archetypes.spec.ts` falla si falta algo. En el laboratorio, «Este héroe» juega todas sus cartas con el motor real. Si una carta pide algo previo (`needs`: un sello, un ancla, un vínculo…), se pone sobre la mesa en `lay()` de `lab.ts`. Las pasivas y las reacciones se enseñan sin que el motor las dispare. `node art/scripts/hero-lab.mjs` las juega todas (unos 6 minutos) y `npx tsx tools/animation-matrix.ts` rehace la [matriz](art/MATRIZ-ANIMACION.md).

## Añadir un clip o un arma

Los clips se escriben como posturas en `hero_clips.py`. Sin argumentos exporta la biblioteca y `clips.ts` (unos dos minutos). Un arma nueva necesita su postura en `HELD`, su pieza en `class_gear.py` (o en `item_gear.py`, si es del mercado) y los clips `idle_`, `walk_`, `run_`, `climb_`, `descend_`, `turn_`, `hit_`, `stagger_`, `knockback_`, `dodge_`, `block_`, `stunned_`, `held_` y `sick_` de esa postura.

## Movimiento reducido e intensidad

Ajustes → «Intensidad de efectos» regula estelas, chispas y polvo. Con «Movimiento reducido» no hay estelas, pausa de impacto ni temblor de cámara.
