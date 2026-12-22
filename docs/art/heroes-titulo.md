# Héroes desde la pintura del título (2026-12-19)

Los cuatro héroes se rehicieron para parecerse a `apps/web/public/art/citadel.webp`.

1. Vistas: `node art/scripts/hero-views.mjs <héroe>`. Usa el retrato `art/hero-<n>.webp` y el recorte de la pintura `docs/art/<héroe>/title/painting-crop.png (en el repositorio, las vistas van en WebP; los PNG y las mallas de Tripo se guardan sin seguimiento en la carpeta principal)`. Produce frente, izquierda, espalda y derecha, con las manos vacías: las armas son equipo aparte.
2. Malla: `node art/scripts/tripo-multi.mjs <salida.glb> <frente> <izq> <espalda> <der>`. Usa Tripo v2.5 multiview con textura HD y cuesta unos 0,3-0,4 $ por figura. Si Tripo rechaza la subida (403), conviene pasar las vistas a JPEG.
3. Montaje: `pnpm blender art/scripts/hero_tripo.py -- <héroe> docs/art/<héroe>/title/<héroe>-tripo.glb --render`. Las articulaciones se midieron sobre una rejilla de 10 cm. El equipo de clase es el antiguo (`legacy_gear.py`), salvo el de Maelis.
4. Maelis: su maza y su escudo solar se generaron con `gear-views.mjs` y Tripo a partir de una sola imagen. Ocupan los huecos del Cetro del Alba y de la Reliquia solar, renombrados «Maza del Alba» y «Escudo solar», así que sus reglas (golpe sagrado y luz sanadora) no cambian.

Sustituye a los montajes anteriores con Trellis y Tripo (`docs/art/kael/tripo`, `docs/art/sylra`, `docs/art/eldric`, `docs/art/maelis`). Sus scripts se borraron y quedan en el historial de git.

## Silvia (2026-12-21)

Quinta heroína, hecha a partir de una foto que no está en el repositorio.

1. Vistas: `node art/scripts/silvia-views.mjs front <foto>` y luego `sides`. `silvia_views_fix.py` corrige el perfil izquierdo y pinta la capa en la espalda. `silvia_portrait.py` recorta los retratos.
2. Malla: `tripo-multi.mjs`, como los demás. Con las vistas, costó alrededor de 1 $.
3. Textura: `hero_texture.py` y `hero_texture_align.py` ajustan la malla a la ilustración frontal, la proyectan encima y hornean una textura de 3072 px con más espacio para la cara. Los comandos están en la cabecera del primero.
4. Montaje: `pnpm blender art/scripts/hero_tripo.py -- silvia docs/art/silvia/title/silvia-hd.glb --tris 45000 --render`. Usa el esqueleto y las animaciones de Maelis y no lleva arma.
5. Tatuajes: su magia sale de la tinta. `character.ts` (`inked`) enciende el turquesa pintado en los brazos mientras lanza.
