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
4. Montaje: `pnpm blender art/scripts/hero_rig.py -- silvia --tris 45000`, sobre el esqueleto común de los héroes, con las manos abiertas y sin arma. La malla de partida (`silvia-hd.glb`) se recuperó de su propio modelo ya publicado, porque el original no se guardó.
5. Tatuajes: su magia sale de la tinta. `hero-figure.ts` (`inked`) enciende el turquesa pintado en los brazos mientras lanza.

## Dorrin (2026-12-21)

Enano sanador y primer héroe no humano, hecho a partir de una foto que no está en el repositorio.

1. Vistas: `node art/scripts/photo-hero-views.mjs dorrin front <foto>` y luego `sides` (frente, espalda y un perfil). `photo-hero-finish.py` saca el otro perfil en espejo y recorta los retratos.
2. Malla: `tripo-multi.mjs`. Con las vistas, costó alrededor de 1,15 $ a precio de tarifa.
3. Textura: `hero_texture.py` y `hero_texture_align.py`, como en Silvia. Quitan los ojos que Tripo pintó tras las gafas y rehacen el sol del peto.
4. Montaje: `pnpm blender art/scripts/hero_rig.py -- dorrin --tris 45000`. En cuerpos anchos, `gap` separa el brazo del tronco por el hueco que hay entre ellos y `grip` ajusta el puño al tamaño de la mano.

## Íñigo (2026-12-22)

Guerrero humano, hecho a partir de una foto que no está en el repositorio. Su seña es el sombrero de paja con la cinta de España.

1. Vistas: `photo-hero-views.mjs inigo front <foto>` y luego `sides`. El fondo del frente salió degradado y se dejó plano a mano antes de pedir las otras dos. Sin perfil izquierdo, porque el fajín solo cae por un lado.
2. Malla: `tripo-multi.mjs`, con `-` en el lugar del perfil izquierdo. Con las vistas, unos 0,85 $ a precio de tarifa.
3. Cinta: Tripo la emborrona. `photo-hero-finish.py inigo` dibuja la tira y `hero_texture.py` la enrolla cuatro veces en la copa, más ancha que en la pintura para que se lea desde la cámara del tablero. También oscurece la paja, que con la luz del juego se quemaba.
4. Montaje: `hero_rig.py -- inigo --tris 45000`. `hat` deja el sombrero rígido con la cabeza y `hem` evita que las botas se traten como tela o como peana.

## Los ocho héroes con su raza (2026-12-22)

Torvald, Runa, Aldous, Ingrith, Nilo, Vesna, Kerra y Sabeth se pintaron primero como humanos, aunque su ficha era de otra raza. Conservan ropa, colores y carácter sobre un cuerpo nuevo.

1. Vistas: `photo-hero-views.mjs <héroe> race` repinta `docs/art/<héroe>/<héroe>-front.webp` con la raza de `RACES`; luego `sides`. Conviene revisar el frente antes de pagar el resto: hubo que repetir a Torvald (parecía un forzudo humano), a los gnomos (cabeza de muñeco) y a Kerra.
2. Malla: `tripo-multi.mjs`. Quien no es simétrico (piel de oso, hombrera, cuerda, pelo, trenza) va sin perfil izquierdo: `-` en su lugar.
3. Textura y montaje como Dorrin: `hero_texture.py` y `hero_rig.py -- <héroe> --tris 45000`.
4. Retratos: `photo-hero-finish.py <héroe>`, recortados del frente, sin coste.

Las vistas y las mallas costaron unos 7,70 $ a precio de tarifa. Las vistas humanas siguen en `docs/art/<héroe>/`.

## Los seis héroes anteriores, a la misma calidad (2026-12-22)

Kael, Sylra, Eldric, Maelis, Jarek e Ismere se habían exportado con 30.000 triángulos y textura de 2048. Ahora llevan 45.000 triángulos,
textura de 3072 y la ilustración frontal proyectada, como los demás: `hero_texture.py` y `hero_rig.py -- <héroe> --tris 45000` sobre las
mismas mallas de Tripo, sin pedidos nuevos. La ilustración frontal, de 1152×1536, se amplía antes a 1792×2400, que es lo que espera el proceso.
Cada modelo pasa de 0,7–0,95 MB a 1,6–2,4 MB. Mientras carga un héroe se ve la peana vacía, ya no la figura de juguete.

## Orsen y Liss (2026-12-22)

Humanos, como en su ficha. Vistas de `hero-views`/`figure-views` en `docs/art/<héroe>/`, malla con `tripo-multi.mjs` (unos 0,35 $ cada una a precio de tarifa), textura con `hero_texture.py` y montaje con `hero_rig.py`. En Liss, el ajuste automático perdía la cara: `HEADS` la coloca a mano y sus mechones sueltos se oscurecen, porque Tripo los pintó de color piel.

`hero_rig.py` monta ya a 45.000 triángulos sin pasar `--tris`.

## Manveth (2026-12-22)

Explorador humano, hecho a partir de una foto que no está en el repositorio. A fal.ai se envió solo un recorte de la persona, con el resto tapado.

1. Vistas: `photo-hero-views.mjs manveth front <foto>` y luego `sides`. El primer frente se descartó por soso; el bueno lleva emblema (las llaves de las tabernas que ha cerrado), silueta propia (abrigo largo y media capa) y capas de equipo. Para igualar el nivel de detalle se pasa como referencia el frente de Sylra.
2. Malla: `tripo-multi.mjs` sin perfil izquierdo (`-`), porque la capa y la hombrera no son simétricas. Con las cuatro imágenes, unos 0,95 $ a precio de tarifa.
3. Textura: `hero_texture.py`. Tripo dejó escamas finas en la sien y el cuello; `flakes` las pinta también.
4. Retratos: `photo-hero-finish.py`. `pockets` quita el fondo gris encerrado entre los brazos y el abrigo.

## Martiño (2026-12-22)

Guerrero humano de espada y escudo, hecho a partir de una foto que no está en el repositorio. A fal.ai se envió solo un recorte de la persona. El usuario aprobó el frente antes de seguir.

1. Vistas: `photo-hero-views.mjs martino front <foto>` y luego `sides`, con el frente de Kael como referencia de detalle (`PEER`). Emblema: las placas de su compañía colgadas al pecho y un círculo roto en la capa.
2. Malla: `tripo-multi.mjs` sin perfil izquierdo. Con las tres imágenes, unos 0,85 $ a precio de tarifa.
3. Alineación: el flujo óptico aplastaba el pie derecho; `STILL` lo apaga en la parte baja de la lámina.
4. Textura: la capa y el espaldar compartían sitio en las UV y la capa salía con dibujo de armadura. `hero_texture.py` separa las caras que se ven por detrás antes de desplegar y las vuelve a soldar. Tripo perdió el círculo roto: se recorta de la lámina (`martino-sigil.png`, lo saca `photo-hero-finish.py`) y se estampa en la capa.
5. Montaje: la capa cuelga a un palmo de la espalda, así que `cape` la decide por profundidad y no por cercanía a los huesos. El faldón del tabardo va con los muslos, y de rodilla para abajo solo es tela lo que hay entre las piernas. `belly` y `calf` cuentan el grosor de las placas y las grebas.
