# Manifiesto de assets

El juego no carga **ningún recurso remoto**: no usa CDN ni hotlinking, y no hay llamadas a servicios externos. Todo el arte visual y sonoro es **original y se genera por código** al iniciar el juego. Los únicos recursos de terceros son dos tipografías con licencia libre, empaquetadas con el build.

| Recurso | Origen | Licencia | Autor | Modificaciones | Ubicación en tiempo de ejecución |
|---|---|---|---|---|---|
| Texturas de piedra, losas, ladrillo, madera, metal, agua, fieltro, runas | Procedurales (canvas 2D) | Original del proyecto | Equipo del proyecto (generado con Claude Code) | — | `apps/web/src/app/render/art/textures.ts` → `CanvasTexture` en memoria |
| Materiales PBR (piedra, acero, latón, cuero, tela, obsidiana con brasas) | Procedurales | Original | Equipo del proyecto | — | `render/art/materials.ts` |
| 9 miniaturas: 4 héroes, 4 enemigos, Varkhul | Geometría procedural con esqueleto y animación procedural (idle, caminar, correr, ataques, lanzar, impacto, bloquear, esquivar, curar, interactuar, muerte, revivir, victoria, rugido) | Original | Equipo del proyecto | — | `render/art/miniatures.ts` |
| Props: puertas, reja, cofres, barriles, santuario, palanca, sellos, pilares, estatuas, trono, braseros, antorchas, huesos, velas, escombros | Geometría procedural | Original | Equipo del proyecto | — | `render/art/props.ts` |
| Atmósfera: polvo, brasas, niebla baja, motas mágicas | Partículas procedurales | Original | Equipo del proyecto | — | `render/art/atmosphere.ts` |
| VFX: impactos, críticos, bloqueos, fuego, escarcha, curación, sagrado, veneno, invocación, muerte, proyectiles, textos flotantes | Procedurales | Original | Equipo del proyecto | — | `render/effects.ts` |
| Caras de los 5 dados y símbolos | Dibujados en canvas | Original | Equipo del proyecto | — | `render/dice-tray.ts` |
| Iconos de interfaz (habilidades, objetos, acciones) | Trazados SVG escritos a mano, 24×24 | Original | Equipo del proyecto | — | `ui/icon.ts` |
| Retratos de héroes y enemigos | Renderizados en vivo de las propias miniaturas | Original | Equipo del proyecto | — | `core/portraits.ts` (data URLs) |
| Música (exploración y jefe), ambiente (viento, zumbido, goteo), 29 efectos de sonido | Síntesis WebAudio en tiempo real | Original | Equipo del proyecto | — | `core/audio.ts` |
| Llegada de los héroes: siete capas de sonido por perfil y reverberación de sala | Síntesis WebAudio en tiempo real | Original | Equipo del proyecto | — | `core/arrival-sound.ts` |
| Llegada de los héroes: grieta, tejido del cuerpo, bruma, partículas y distorsión del aire | Shaders y ruido procedurales, sin texturas en disco | Original | Equipo del proyecto | — | `render/arrival/` |
| Favicon | SVG escrito a mano | Original | Equipo del proyecto | — | `apps/web/public/favicon.svg` |
| Tipografía **Cinzel** (500, 700) | `@fontsource/cinzel` 5.3.1 (npm) | SIL OFL 1.1 | The Cinzel Project Authors (Natanael Gama) | Ninguna, solo subconjuntos por peso | Empaquetada en `dist/browser/media` |
| Tipografía **Alegreya Sans** (400, 500, 700, 400 itálica) | `@fontsource/alegreya-sans` 5.3.1 (npm) | SIL OFL 1.1 | The Alegreya Sans Project Authors (Huerta Tipográfica) | Ninguna | Empaquetada en `dist/browser/media` |

## Bibliotecas de ejecución (no son assets, se listan por transparencia)

- Three.js 0.187 (MIT)
- @dimforge/rapier3d-compat 0.21 (Apache-2.0, con su WASM; se carga aparte, no en la descarga inicial)
- Colyseus 0.18 (MIT)
- Angular 22 (MIT)
- Express 5 (MIT)

## Comprobación

Para comprobar que no hay URLs remotas en el cliente, ejecuta `grep -rn "http" apps/web/src` y descarta `localhost`, `location` y el namespace SVG de w3.org: no queda ninguna.

## Actualización del Hito 03

Los archivos locales de `apps/web/public/art/` son ilustraciones originales generadas con OpenAI para este juego y convertidas a WebP. La portada es `citadel.webp`. Los archivos `hero-0.webp` a `hero-3.webp` representan en orden a Kael, Sylra, Eldric y Maelis. Los archivos `chapter-0.webp` a `chapter-2.webp` ilustran la Cripta, las Forjas y el Santuario. `limestone.webp` reúne 16 losas. Las banderas y las alfombras se dibujan en tiempo de ejecución en `heraldry.ts`. Esta lista actualiza la descripción previa de recursos exclusivamente procedurales.

## Actualización: héroes animados (22/12/2026)

| Recurso | Origen | Licencia | Ubicación |
|---|---|---|---|
| 12 retratos nuevos y vistas de referencia | Generados con OpenAI para este juego, descritos desde cero. Las fotos de las fichas no se enviaron como imagen ni se copian sus ilustraciones | Original del proyecto | `public/art/hero-*.webp`, `public/assets/campaign/who-*.webp`, `docs/art/<héroe>/` |
| Mallas de los doce héroes nuevos | Tripo a través de fal.ai, a partir de esas vistas | Contenido generado por encargo del proyecto | `public/assets/models/characters/` |
| Esqueleto, pesos, dedos, 395 clips, armas de clase y las 82 piezas del mercado | Escritos en Blender con los guiones del proyecto; sin captura de movimiento ni bibliotecas de terceros. Maza y escudo solares, de Tripo | Original del proyecto | `art/scripts/hero_*.py`, `art/scripts/item_gear.py`, `art/blender/heroes/`, `characters/hero-clips.glb`, `gear/class-gear.glb` |
