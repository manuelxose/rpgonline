---
name: blender-mcp
description: Drive a live Blender 5.3 from Codex or Claude Code through the official Blender Lab MCP server (interactive modelling, scene inspection, materials, viewport screenshots, renders, GLB export). Use for interactive art direction and look-dev in ASHES; batch production stays headless (`pnpm blender`).
---

# Blender MCP (Blender Lab, oficial)

Dos modos, permanentes y complementarios:

| Modo | Para qué | Cómo |
|---|---|---|
| Sin interfaz | Producción reproducible: generadores, horneado, exportación, validación | `pnpm blender <script.py> [args]` (`tools/blender.mjs`) |
| MCP interactivo | Modelado guiado, inspección de escenas, materiales, encuadre, revisión visual | Servidor `blender` registrado en `.codex/config.toml` y `.mcp.json` |

Lo que se decide en MCP se pasa a un script de `art/scripts/` antes de dar el activo por bueno: el MCP no es la fuente de verdad, el script sí.

## Instalación (una vez por equipo)

`pwsh tools/blender-mcp/install.ps1` clona `lab/blender_mcp` en la etiqueta fijada (v1.0.3, GPL-3.0), instala el complemento como extensión (`bl_ext.user_default.mcp`) con arranque automático en `localhost:9876` e instala el servidor como herramienta uv (`blender-mcp`). Requisitos: Blender ≥ 5.1 y `uv`. Se eligió frente a `ahujasid/mcp-for-blender` porque no envía telemetría y no trae herramientas de pago (generadores 3D, render en la nube).

## Uso diario

1. Abrir Blender con acceso a red local: `& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --online-mode`. Sin `--online-mode` (o *Preferences → System → Allow Online Access*) el complemento no arranca su servidor.
2. Reiniciar la sesión de Codex o Claude Code si el servidor no aparece; `codex mcp list` debe mostrar `blender`.
3. Comprobar la cadena completa: `& "$(uv tool dir)/blender-mcp/Scripts/python.exe" tools/blender-mcp/smoke.py`. Abre su propia instancia en el puerto 9877 (nunca la que usa una persona), crea un pilar, cambia su material PBR, lista objetos, captura el viewport, renderiza y exporta GLB a `test-results/blender-mcp/`.

## Herramientas (26) y equivalencias

Las skills de `cc-blender-skill` y `create-3d-model` nombran herramientas de `ahujasid`. Con el servidor oficial:

| Necesidad | Servidor oficial | Nombre ahujasid |
|---|---|---|
| Ejecutar Python | `execute_blender_code` (`_for_cli` abre un `.blend` sin interfaz) | `execute_blender_code` |
| Escena | `get_objects_summary`, `get_blendfile_summary_datablocks` | `get_scene_info` |
| Objeto | `get_object_detail_summary` | `get_object_info` |
| Captura | `get_screenshot_of_area_as_image` (`area_ui_type='VIEW_3D'`), `get_screenshot_of_window_as_image` | `get_viewport_screenshot` |
| Render | `render_viewport_to_path`, `render_thumbnail_to_path`: escriben en el temporal de Blender y devuelven `result.filepath`; copiar el archivo antes de cerrar Blender | — |
| Documentación | `search_api_docs`, `get_python_api_docs`, `search_manual_docs` | — |

## Reglas

- El código se ejecuta dentro de un temporizador: no hay `bpy.context.object` ni `context.screen`. Usar la API de datos (`bpy.data`) y `bpy.context.window_manager.windows[0].screen`.
- Un error de Python vuelve como resultado normal con `"status": "error"`; comprobar `status` en cada respuesta.
- No leer la escena de otra persona con `read_homefile`, ni borrar, ni guardar encima de su `.blend`. Para pruebas, instancia propia en otro puerto (`BLENDER_MCP_PORT`).
- Nada de servicios de generación de pago sin autorización expresa para ese trabajo.
- El puerto solo escucha en `localhost`; no exponerlo.
