# ASHES — instrucciones para agentes

- Juego 3D multijugador en navegador (Angular + three.js, servidor en `apps/game-server`). Continuar este proyecto; no crear prototipos aparte.
- Arte 3D, Blender y validación en el juego: skill `.agents/skills/ashes-art-pipeline/SKILL.md`. Hoja de ruta y estado en `docs/art/`.
- Los personajes son humanos realistas de fantasía oscura, fieles a las ilustraciones aprobadas, hechos sobre una base anatómica (MPFB) y validados por puertas con revisión independiente. Nunca figuras chibi ni de juguete montadas con primitivas: las 11 figuras de `characters.py` son legado y no se retocan. Criterios de rechazo y flujo en la skill de arte.
- `pnpm dev` levanta cliente (4200) y servidor (2567). Pruebas: `pnpm test`, `pnpm test:e2e`.
- Trabajar en una rama de feature, un commit por hito, sin subir ni fusionar sin autorización. Conservar los cambios sin commit que ya haya.
- Skills de ASHES en `.agents/skills/`: `ashes-characters`, `ashes-environments` (mazmorras modulares, PBR, procedural), `ashes-campaign-art` (libro, cinemáticas, narración), `ashes-runtime-optimization` (meshopt/KTX2, LOD, benchmark A/B) y `blender-mcp`. Recetas genéricas de Blender: `blender-*` y `create-3d-model` (de terceros, MIT).
- Blender 5.3 sin interfaz: `pnpm blender <script.py> [args]`. MCP oficial de Blender Lab (`blender-mcp`, puerto 9876) configurado en `.codex/config.toml` y `.mcp.json`; Blender se abre con `--online-mode`. Instalación `tools/blender-mcp/install.ps1`; comprobación `& "$(uv tool dir)/blender-mcp/Scripts/python.exe" tools/blender-mcp/smoke.py`.
- Varias sesiones a la vez: `ASHES_PORT=<cliente> pnpm dev` (servidor = cliente − 1633); E2E y scripts de `art/scripts` respetan `ASHES_PORT`.
