---
name: ashes-characters
description: Model, rig, animate, equip and validate ASHES characters and creatures (heroes, enemies, bosses, weapons, shields, carried gear) as browser GLB figures. Use for any figure, creature, equipment or skeletal-animation work.
---

# Personajes, criaturas, equipo y animación

**Dirección:** manda la sección «Dirección de personajes» de `.agents/skills/ashes-art-pipeline/SKILL.md` y `AGENTS.md` (humanos realistas de fantasía oscura sobre base MPFB, puertas A–J con revisión independiente). Las 11 figuras de `characters.py` son legado de combate: se mantienen y validan, no se retocan para «parecerse» a las láminas. Leer esa sección antes de empezar.

## Contrato de ejecución (lo que el juego espera de un GLB de figura)

- Ruta `apps/web/public/assets/models/characters/<figura>.glb`, cargada por `render/art/character.ts`. Una figura por archivo, con su propio armamento.
- Esqueleto con huesos `Root`, `Chest`, `Head`, `WeaponL`, `WeaponR`; el equipo visible se cuelga de `WeaponL/WeaponR` en `render/art/loadout.ts` (`CarriedGear`, `mount(...)`).
- Clips con los nombres de `character_motion.py` (idle, walk, run, hit, block, dodge, cast, heal, death, victory…); `character_import.py` exige al menos 20.
- Escala en casillas: la figura cabe en una casilla (1 unidad) y apoya en y = 0.

## Comandos

| Tarea | Comando |
|---|---|
| Regenerar una figura legado | `pnpm blender art/scripts/characters.py kael` (salida determinista) |
| Validar los 11 GLB en Blender | `pnpm blender art/scripts/character_import.py` (`--save` guarda `.blend` en `art/blender/characters`) |
| Inventario y métricas | `python -B art/scripts/validate_assets.py --check` |
| Proyecto Blender con todas las figuras | `pnpm blender art/scripts/blender_project.py` (rama principal) |
| Modelado interactivo | skill `blender-mcp`; recetas en `.agents/skills/blender-modeling`, `blender-rigging`, `blender-animation`, `animation-quality-gate` |
| Optimizar para el navegador | Automático al regenerar: `characters.py` pasa cada GLB por `node tools/compress-character.mjs` (meshopt, posiciones en float). Un GLB de personaje nuevo (MPFB) debe pasar por la misma herramienta; `validate_assets.py` rechaza los que no lleven `EXT_meshopt_compression`. Con texturas, además KTX2 (skill `ashes-runtime-optimization`) |

Criaturas: mismo contrato de huesos y clips; si una criatura no puede llevar armas, los huesos `WeaponL/WeaponR` existen igualmente (vacíos) para que `loadout.ts` no falle. Armas y escudos nuevos: malla propia en el GLB de la figura o pieza en `loadout.ts`; se ajustan en el estudio.

## Validación obligatoria en ASHES

1. Estudio: `http://localhost:4200/dev/art-studio?kind=<figura>&view=full|face|back|table` (puerto `ASHES_PORT` si el stack corre en otro worktree). Pestaña Personajes: armas, esqueleto, hojas de ángulos y poses.
2. `node art/scripts/validate_studio.mjs` (capturas en `test-results/art-studio`).
3. En partida: la figura en la sala de inicio y en combate, con `node art/scripts/bench.mjs` antes y después (draw calls, triángulos, GPU ms por preajuste).
4. E2E de arte: `pnpm test:e2e e2e/art.spec.ts`.

Un render de Blender nunca cierra una figura; solo la revisión dentro del juego.
