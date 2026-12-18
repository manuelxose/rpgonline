# ASHES — instrucciones para agentes

- Juego 3D multijugador en navegador (Angular + three.js, servidor en `apps/game-server`). Continuar este proyecto; no crear prototipos aparte.
- Arte 3D, Blender y validación en el juego: skill `.agents/skills/ashes-art-pipeline/SKILL.md`. Hoja de ruta y estado en `docs/art/`.
- Los personajes son humanos realistas de fantasía oscura, fieles a las ilustraciones aprobadas, hechos sobre una base anatómica (MPFB) y validados por puertas con revisión independiente. Nunca figuras chibi ni de juguete montadas con primitivas: las 11 figuras de `characters.py` son legado y no se retocan. Criterios de rechazo y flujo en la skill de arte.
- `pnpm dev` levanta cliente (4200) y servidor (2567). Pruebas: `pnpm test`, `pnpm test:e2e`.
- Trabajar en una rama de feature, un commit por hito, sin subir ni fusionar sin autorización. Conservar los cambios sin commit que ya haya.
