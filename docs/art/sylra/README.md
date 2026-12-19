# Sylra desde fal Trellis (varias vistas)

> Sustituido por [heroes-titulo.md](../heroes-titulo.md) (2026-12-19).

Hecha con la API de imágenes de OpenAI y la de fal, no con la cuenta web de Tripo como Kael.

1. `sylra-front.png`: cuerpo entero generado a partir del recorte aprobado del libro (`art/campaign/crops/who-sylra.png`).
2. `sylra-side.png` y `sylra-back.png`: perfil y espalda generados desde la vista frontal. Hoja: `sylra-views-sheet.jpg`.
3. `sylra-multi.glb` (4,8 MB): `node art/scripts/trellis-multi.mjs docs/art/sylra/sylra-multi.glb docs/art/sylra/sylra-front.png docs/art/sylra/sylra-side.png docs/art/sylra/sylra-back.png --texture 2048`. Es la única fuente del modelo. Hoja de giro: `sylra-multi-sheet.jpg`.
4. Montaje: `pnpm blender art/scripts/sylra_tripo.py -- docs/art/sylra/sylra-multi.glb [--render]`. Sale `apps/web/public/assets/models/characters/sylra.glb` (1,5 MB, meshopt, 12.833 triángulos) con el esqueleto antiguo y sus 26 animaciones. La figura procedural anterior queda en `art/legacy/sylra-procedural.glb`. Con `--render` deja en `rig/` las vistas de reposo y cinco poses (`rig/sheet.jpg`).

Cómo se calcula el montaje (adaptado de `kael_tripo.py`): las articulaciones de Kael se escalan a 1,31 m y los hombros se suben 3 cm. La capa se detecta por geometría (lo que cuelga lejos del cuerpo y de los brazos), no por color, porque la textura es muy apagada; sigue solo a `Cape` y `Hem`. El carcaj y la capucha no los mueven los brazos. Los triángulos que unen brazo y tela se borran para que no se estiren.

## Limitaciones conocidas
- **Capa:** rígida, sin simulación. En ataques y marcha quedan picos de tela junto a los pies y rasgones junto al brazo del arco.
- **Arco:** forma parte de la malla y sigue a la mano izquierda. No usa los huesos `WeaponL`, `Nock` ni `Arrow` de las animaciones de disparo.
- **Cara y pelo:** blandos y sin detalle; el pelo no se mueve (el hueso `Hair` no tiene pesos).
- **Textura:** apagada respecto a la ilustración. El material va con metálico 0 y rugosidad 0,85 porque Trellis no los fija y glTF los lee como metal total: en el juego salía negra.
- **Sin revisión independiente por puertas:** es una malla reducida de Trellis, no una retopología. No se ha probado dentro del juego, solo en Blender.
