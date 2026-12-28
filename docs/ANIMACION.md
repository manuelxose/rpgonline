# Animación de los héroes

## Piezas

| Qué | Dónde |
|---|---|
| Registro de arquetipos: arma → postura, héroe → aspecto, carta → clip, proyectil, efecto y sonido | `apps/web/src/app/render/art/archetypes.ts` |
| Máquina de estados: qué clip suena, mezcla, cola e interrupciones | `render/art/hero-figure.ts` |
| Armas en la mano, cuerda del arco, frascos | `render/art/loadout.ts` |
| Ajuste de cada clip a los brazos y piernas de cada figura | `render/art/refit.ts` |
| Biblioteca de clips (generada) y sus tiempos | `characters/hero-clips.glb`, `render/art/clips.ts` |
| Coreografía de los clips | `art/scripts/hero_moves.py`, sobre el motor `clip_motion.py` y el esqueleto de `clip_rig.py` |
| Exportador y fuentes de Blender | `art/scripts/hero_clips.py`, `hero_rig.py`, `class_gear.py`, `art/blender/heroes/*.blend` |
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

## Cómo está hecho un golpe

Cada acción de `hero_moves.py` es una lista de posturas con su segundo exacto. Lo que hay entre ellas lo pone `clip_motion.py`:

- **Peso.** La cadera sale primero, después el pecho, la mirada, los brazos y el arma, y vuelven en ese mismo orden. La cadera baja antes de que una pierna quede corta.
- **Arcos.** Las manos giran alrededor del hombro y el arma tiene su propia rotación. El filo se orienta solo hacia donde corta.
- **Contacto.** La postura marcada `tag='hit'` se cruza a plena velocidad, y ese instante es el que espera el tablero. `jolt` es el rebote en brazos y pecho.
- **Pies.** `fr=(x, z, giro)` planta un pie. El que carga no resbala; el que avanza despega de punta y llega de talón.
- **Muñecas y codos.** Se eligen para el clip entero, sin saltos de un fotograma al siguiente.

Las letras mayúsculas (`R`, `L`, `W`…) son direcciones del suelo y las minúsculas, del pecho.

```powershell
python art/scripts/hero_moves.py slash 'mace*'   # solo números: alcance, velocidad, choques, resbalones y tirones
python art/scripts/hero_clips.py                 # exporta el GLB y clips.ts (un minuto, sin Blender)
pnpm blender art/scripts/hero_clips.py           # lo mismo, y rehace hero_clips.blend
```

El primero avisa si el arma atraviesa cuerpo, escudo o suelo, si una mano no llega o si una articulación gira demasiado deprisa. Un clip no está terminado mientras avise de algo que se vea.

## Qué golpe sale

- **Turnos.** Un golpe corriente no se repite dos veces seguidas: tajo, revés y estocada con espada; hendido y hachazo con hacha. La lista está en `TURNS` (`archetypes.ts`).
- **Con todo.** Si el ataque lleva ascuas, sale el remate de esa arma: `sunder`, `execute`, `smite`, `judge`, `shadow_stab` o `shoot_far`.
- **Alcance.** `reach` dice hasta dónde llega la punta. Si el blanco queda más lejos (una diagonal, unas dagas o un héroe bajo), la figura avanza lo que falta con la zancada y lo devuelve al recogerse.

## Añadir un clip o un arma

Un arma nueva necesita su postura en `S` (`hero_moves.py`) y en `HELD`, su pieza en `class_gear.py` (o en `item_gear.py`, si es del mercado) y su golpe en `BASIC`. Reposo, marchas, giro, golpes recibidos, estados y llegada salen solos de la postura: `idle_`, `walk_`, `run_`, `climb_`, `descend_`, `turn_`, `hit_`, `stagger_`, `knockback_`, `dodge_`, `block_`, `stunned_`, `held_`, `sick_` y `arrive_`.

## Movimiento reducido e intensidad

Ajustes → «Intensidad de efectos» regula estelas, chispas y polvo. Con «Movimiento reducido» no hay estelas, pausa de impacto ni temblor de cámara.
