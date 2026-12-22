---
name: ashes-campaign-art
description: Produce ASHES campaign book art, illustrations, title/intro cinematics, narration and music assets, and turn them into optimised web files. Use for the campaign book, loading/intro screens, cinematic renders, narration audio or the title theme.
---

# Arte de campaña, cinemáticas, narración y música

Todo se produce offline y el juego solo lee los archivos optimizados de `apps/web/public`. Detalle editorial en `docs/CAMPANA.md` y `docs/NARRACION.md`.

| Activo | Fuente | Comando |
|---|---|---|
| Láminas del libro | `art/campaign/prompts.json` → `art/campaign/source/<id>.png` (no versionado) | `node art/scripts/campaign-art.mjs [ids]`; luego `python -B art/scripts/campaign_assets.py` (WebP + `art/manifests/campaign.json`) |
| Ilustraciones de objetos | `art/scripts/illustration-source` | `node art/scripts/illustrations.mjs` (FFmpeg con WebP) |
| Portada animada | `apps/web/public/art/citadel.webp` | `python art/scripts/citadel_motion.py [--preview dir]` |
| Cinemática de misión | el tablero tal como lo dibuja el juego | con `pnpm dev`: `node art/scripts/intro-capture.mjs "<capítulo del atlas>"` (`--still S`) filma el vuelo en el propio juego, con su agua, niebla y roca. Antes se hacía en Blender: `node art/scripts/board-to-glb.mjs "<capítulo del atlas>" test-results/<id>`; luego `pnpm blender art/scripts/mission_intro.py test-results/<id>` (`--still F`, `--fast`) → `assets/intros/<mapId>.webm`, registrada en `ui/mission-intro.ts` |
| Pantalla de carga / intro | `apps/web/src/app/ui/intro`, `ui/menu-scene.ts` | código Angular; capturas con `e2e/intro.spec.ts` |
| Narración | guion de `game-core` | `python art/scripts/narration_build.py` (ver su cabecera) |
| Tema del título | partitura en el script | `python art/scripts/theme_music.py` |
| Capturas del libro | partida real | `node art/scripts/campaign-capture.mjs <dir> [ids]` |

**Servicios de pago:** `campaign-art.mjs` usa la herramienta de imágenes de Codex o, con `OPENAI_API_KEY`, la API de imágenes de pago. Nunca se ejecuta sin autorización expresa del usuario para esas láminas concretas.

## Cinemáticas renderizadas en Blender

Para planos de cámara de una sala o figura (tráiler, portada de capítulo): abrir la escena (`art/blender/...`), animar la cámara con las recetas de `.agents/skills/blender-cameras` y `blender-rendering`, renderizar sin interfaz con `pnpm blender <script.py>` a `test-results/`, y convertir con FFmpeg a WebM/WebP para la web. El juego nunca reproduce `.blend`; solo vídeo o imágenes optimizados, cargados por la intro o el libro.

## Validación

Libro y pantallas: `pnpm test:e2e e2e/book.spec.ts e2e/intro.spec.ts e2e/campaign.spec.ts` y revisión visual en el navegador. Tamaños y hashes: `python -B art/scripts/validate_assets.py --check`.
