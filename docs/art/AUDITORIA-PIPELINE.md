# Auditoría del entorno de producción de arte 3D (2026-12-18)

Comprobado por ejecución, no por documentación: `pnpm blender art/scripts/art_doctor.py` repite esta tabla en cualquier momento y sale con código 1 si falta algo obligatorio. `python -B art/scripts/library.py check|sync` repone las texturas de la biblioteca.

## Hardware

| Componente | Valor |
|---|---|
| CPU | Intel Core i7-12700H (12.ª gen) |
| GPU | NVIDIA GeForce RTX 3070 Laptop, 8 GB VRAM; CUDA y OptiX disponibles en Cycles |
| Disco | 95 GB libres en C: (90 % ocupado) |

## Herramientas

| Componente | Estado | Detalle |
|---|---|---|
| Blender 5.3.1 (`C:/Program Files/Blender Foundation/Blender 5.3`) | INSTALLED_AND_WORKING | lanzado sin interfaz por `tools/blender.mjs` (`pnpm blender`) |
| Python 3.11 de Blender + NumPy 2.3 | INSTALLED_AND_WORKING | sin Pillow (no hace falta: las hojas se montan con el Python del sistema) |
| Python 3.12 del sistema + NumPy 2.0 + Pillow 10.4 | INSTALLED_AND_WORKING | `environment.py`, `validate_assets.py`, `contact_sheet.py` |
| MPFB 2.0.18 (extensions.blender.org) | INSTALLED_AND_WORKING | base anatómica de Kael (puerta B). Código GPL; malla, targets y rigs CC0 |
| Paquetes de activos de MakeHuman (CC0) | INSTALLED_AND_WORKING | 23 pieles, 3 ojos, 10 pelos, 20 prendas en los datos de usuario de MPFB, fuera del repositorio |
| Exportador glTF 2.0 (5.3.43) | INSTALLED_AND_WORKING | ruta de salida al juego (`three.js` `GLTFLoader`) |
| Rigify 0.6.10 | INSTALLED_AND_WORKING | no usado: Kael lleva el rig `game_engine` de MPFB (53 huesos) |
| Node Wrangler 4.1 | INSTALLED_AND_WORKING | solo útil con interfaz; los materiales se montan por código (`library.pbr_material`) |
| Blender MCP 1.0.3 (Blender Lab) | INSTALLED_BUT_NOT_CONFIGURED | extensión instalada en `user_default`, sin cliente MCP configurado. El pipeline va por scripts deterministas sin interfaz; no se configura |
| LoopTools, Auto Mirror, BlenderKit | OPTIONAL / MISSING | herramientas de modelado interactivo; nada en el flujo actual las necesita |
| Cycles | INSTALLED_AND_WORKING | las revisiones usan EEVEE (segundos por vista); Cycles queda para el render final de la puerta F |
| Git LFS | INSTALLED_AND_WORKING | `*.blend` por LFS; los maestros de Kael son regenerables y no se suben |
| Node 22, pnpm, FFmpeg | INSTALLED_AND_WORKING | |
| Generación 3D por IA (Meshy, Tripo, Hunyuan3D) | MISSING | no instalado ni autorizado; ver «IA» abajo |

## Activos existentes

- 11 figuras procedurales legado (`art/scripts/characters.py` → `apps/web/public/assets/models/characters/*.glb`, color por vértice, sin texturas, 26 clips). Son lo que carga el juego hoy. No se retocan.
- Maestros de Kael realista: `art/blender/kael/kael_base.blend` (B), `kael_head.blend` (C), `kael_gear.blend` (D), `kael_pbr.blend` (E). Regenerables con `kael_base.py`, `kael_head.py`, `kael_armour.py`, `kael_materials.py`.
- Texturas de entorno propias (`art/scripts/environment.py`), ilustraciones de campaña, música propia.
- Referencias: `art/campaign/source/who-*.png` (no se suben), hojas de Kael en `docs/art/kael/gate-a/`.
- Biblioteca de materiales PBR CC0: `art/library/` (nuevo, abajo).

## Biblioteca de materiales (`art/library/`)

13 conjuntos PBR CC0 de ambientCG a 1K (74 MB, texturas ignoradas por Git y recuperables con `library.py sync`, SHA-256 verificado): acero rayado, hierro oxidado y golpeado, hierro rayado, bronce erosionado, latón abollado, cota de malla con opacidad, tres cueros (cosido, viejo con rozaduras, oscuro), lana gris, lana roja, tela basta y tablas clavadas. Manifiesto con id, nombre, categoría, URL, autor, licencia, fecha, ruta, formato, resolución, mapas, espacio de color, compatibilidad y validación: `art/library/manifest.json`. Consulta: `python -B art/scripts/library.py list --category materials/metals`.

Los mapas se enchufan en Blender con `library.pbr_material(nombre, id, tint, scale, rough, metal, normal)` (Color en sRGB, el resto Non-Color, normal OpenGL) sobre UV a escala real (`library.unwrap_world`: 1 unidad UV = 1 m). El exportador glTF los lleva al juego tal cual, con `KHR_texture_transform`; no hace falta hornear hasta la optimización de la puerta G.

Fuentes evaluadas y no usadas aún: Poly Haven (CC0, sin API de descarga directa estable para 1K JPG; añadir a mano al manifiesto cuando haga falta), Poliigon (gratuitos limitados, cuenta), BlenderKit (cuenta y extensión; mezcla licencias). Rechazado todo lo que no sea CC0 o propio.

## IA

- Blender MCP está instalado pero no configurado; no aporta nada al pipeline sin interfaz.
- Generación imagen-a-3D (Meshy, Tripo, Hunyuan3D en la nube) y modelos locales (Hunyuan3D-2, TripoSR): no instalados. Con 8 GB de VRAM, Hunyuan3D-2 mini cabe en local pero produce mallas sin topología ni UV útiles para un personaje rigado; la revisión de la puerta C ya concluyó que una cabeza generada solo serviría de referencia. No se usan sin autorización expresa.
