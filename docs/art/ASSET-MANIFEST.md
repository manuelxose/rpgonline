# Manifiesto de activos de arte

Todos los activos son originales y se generan en el repositorio. No hay activos comprados ni de terceros.

| Ruta | Origen | Licencia |
|---|---|---|
| `apps/web/public/assets/textures/floors/{limestone,basalt,marble,moss}-{color,normal,roughness}.webp` | `art/scripts/environment.py` | Propia |
| `apps/web/public/assets/textures/walls/{limestone,basalt,marble}-{color,normal}.webp` | `art/scripts/environment.py` | Propia |
| `apps/web/public/assets/illustrations/*.webp` | Sesión anterior (M03-B, 36 archivos) | Propia. Pendiente de documentar la herramienta de origen |
| Miniaturas | Código: `render/art/miniatures.ts` | Propia |
| Arquitectura | Código: `render/art/environment.ts` | Propia |
| Props | Código: `render/art/props.ts` | Propia |

Dependencias de render usadas: Three.js 0.187 (`RoomEnvironment`, `BufferGeometryUtils.mergeGeometries`), con licencia MIT.
