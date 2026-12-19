# Héroes desde la pintura del título (2026-12-19)

Los cuatro héroes se rehicieron para parecerse a `apps/web/public/art/citadel.webp`.

1. Vistas: `node art/scripts/hero-views.mjs <héroe>`. Usa el retrato `art/hero-<n>.webp` y el recorte de la pintura `docs/art/<héroe>/title/painting-crop.png (en el repositorio, las vistas van en WebP; los PNG y las mallas de Tripo se guardan sin seguimiento en la carpeta principal)`. Produce frente, izquierda, espalda y derecha, con las manos vacías: las armas son equipo aparte.
2. Malla: `node art/scripts/tripo-multi.mjs <salida.glb> <frente> <izq> <espalda> <der>`. Usa Tripo v2.5 multiview con textura HD y cuesta unos 0,3-0,4 $ por figura. Si Tripo rechaza la subida (403), conviene pasar las vistas a JPEG.
3. Montaje: `pnpm blender art/scripts/hero_tripo.py -- <héroe> docs/art/<héroe>/title/<héroe>-tripo.glb --render`. Las articulaciones se midieron sobre una rejilla de 10 cm. El equipo de clase es el antiguo (`legacy_gear.py`), salvo el de Maelis.
4. Maelis: su maza y su escudo solar se generaron con `gear-views.mjs` y Tripo a partir de una sola imagen. Ocupan los huecos del Cetro del Alba y de la Reliquia solar, renombrados «Maza del Alba» y «Escudo solar», así que sus reglas (golpe sagrado y luz sanadora) no cambian.

Sustituye a los montajes anteriores con Trellis y Tripo (`docs/art/kael/tripo`, `docs/art/sylra`, `docs/art/eldric`, `docs/art/maelis`). Sus scripts se borraron y quedan en el historial de git.
