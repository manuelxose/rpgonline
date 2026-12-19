# Cinemática: llegada a la Torre del Cuervo

Intro de unos 15 s antes de la primera planta de la torre (`raven_tower_1`). Misma estética que las ilustraciones de referencia: óleo de fantasía oscura, pincelada visible, claroscuro y luz de brasa. Se genera con Kling, previa aprobación del coste. El juego solo reproduce el WebM final.

## Referencias

| Papel | Archivo |
|---|---|
| Kael: guerrero barbudo, pelo oscuro, armadura de placas rayada, capa granate hecha jirones, broche con cabeza de león | `art/campaign/source/who-kael.png` |
| Sylra: arquera pelirroja con pecas, trenza, capucha verde musgo raída, cuero marrón, carcaj | `art/campaign/source/who-sylra.png` |
| Eldric: anciano de barba blanca larga, túnica índigo bordada en oro, bastón con farol de cristal | `art/campaign/source/who-eldric.png` |
| Maelis: sacerdotisa rubia con corona de laurel dorada, velo y túnica marfil, sol bordado de ocho rayos, vendas en las manos | `art/campaign/source/who-maelis.png` |
| Torre sobre el peñón, escalinata en ruinas, niebla | `art/campaign/source/watchtower.png` |

Las referencias son óleos y la cinemática también: se usan como identidad **y** como estilo (decisión del 2026-12-19; se descarta el anime).

## Flujo

1. **Fotograma clave**: cerrado con la v5 (ver Estado).
2. **Vídeo** (Kling 3.0 Omni, `enable_audio=false`, 720p, 15 s, 16:9, multiplano; 图片1 = fotograma v5, 图片2–5 = Kael, Sylra, Eldric, Maelis). Sin sonido: la música la pone el juego. Se elige 720p por presupuesto: 1080p costaría unos 120 créditos.
3. **Web**: `ffmpeg -i in.mp4 -c:v libvpx-vp9 -crf 34 -b:v 0 -an apps/web/public/assets/intros/raven_tower_1.webm`.
4. **Juego**: registrada en `MISSION_INTROS` (`apps/web/src/app/ui/mission-intro.ts`). Suena como transición al subir del Paso del Cuervo a la torre y al empezar la torre desde el atlas, con la cartela de misión encima (antetítulo, nombre del nivel, frase de entrada y objetivo). Se salta con clic, Esc o «Saltar». No sale con movimiento reducido. Los originales (fotogramas y MP4) están en `art/campaign/source/cinematic/`, que no se versiona.

## Prompt del fotograma clave

```
Dark fantasy oil painting in the same style as the reference images: thick visible impasto brushstrokes, deep chiaroscuro, near-black shadows, warm ember rim light, burnt umber, rust and dried-blood crimson palette, realistic weathered faces. Extreme wide low-angle shot at stormy dusk, seen from behind the heroes: a long sagging rope bridge of weathered planks spans a misty abyss toward the ruined watchtower from 图片5, perched on its jagged crag at the far end with its broken stone stairway; a collapsed barbican stands at the near bridge mouth. Four small figures walk away from the camera toward the tower in single file, tiny against the scale: the bearded warrior from 图片1 leads in scratched plate armour, tattered crimson cloak and round shield; the red-haired archer from 图片2 follows in her frayed moss-green hood with a quiver; the old white-bearded mage from 图片3 in his indigo gold-embroidered robe raises his staff with its glowing crystal lantern; the priestess from 图片4 in ivory veil and laurel crown closes the line. Wind-driven rain, distant lightning behind the tower, a faint ember glow in its windows. Keep each hero's face, hair and wardrobe faithful to 图片1–4 and the tower faithful to 图片5. Only the archer carries a quiver. No text, no watermark.
```

## Prompt del vídeo (15 s, cuatro planos; 图片1 = fotograma v5, 图片2–5 = héroes)

```
Dark fantasy oil painting brought to life, matching the painted look of 图片2–5: thick visible brushstrokes, deep chiaroscuro, warm ember rim light against storm-grey shadow, burnt umber and crimson palette, realistic weathered faces. The four heroes are the bearded warrior from 图片2, the red-haired archer from 图片3, the old mage from 图片4 (bareheaded, no hat) and the priestess from 图片5; keep their faces, hair and wardrobe identical in every shot. Wind and heavy rain throughout, no dialogue.

Shot 1: opens on the exact scene of 图片1, the ruined tower on its crag, the misty abyss, the rope bridge and the gatehouse ruin, with the four tiny heroes crossing toward the tower. Slow crane up toward the tower top as lightning flashes.

Shot 2: medium lateral tracking shot along the swaying bridge. The warrior leads, crimson cloak whipping, round shield raised against the wind; the archer behind him with an arrow nocked, scanning the cliffs; the mage's crystal lantern glows on his staff; the priestess walks last, her golden sun emblem catching the light. Planks creak and ropes strain.

Shot 3: extreme close-up of the warrior's eyes under the rain, then a lightning flash reveals the huge iron-banded tower door with a carved broken sun on its lintel. Locked-off camera.

Shot 4: from behind, the four heroes stand before the door at the end of the stone causeway; the warrior shoulders it open onto total darkness with a faint ember glow deep inside. Slow push-in through the doorway until the frame is lost in darkness.

No text, no subtitles, no watermark, no extra characters, no deformation of faces or hands.
```

## Estado

- **Fotograma v1** (2026-12-19, Kling Image 4.0, 2k 16:9, 2 créditos): `art/campaign/source/cinematic/raven-tower-keyframe-v1.png`. Las referencias se citan en el prompt como 图片1–4 (Kael, Sylra, Eldric, Maelis). Identidades y estilo correctos. Fallos: plano medio en vez de general, los héroes caminan alejándose de la torre, la torre es un castillo pegado al puente (sin peñón ni barbacana) y a Eldric le sobra un carcaj. Sirve para el plano 2, no para el 1. Queda descartado al pasar a óleo.
- **Fotograma v2** (2026-12-19, Image O1, 2k 16:9, 5 referencias, 1 crédito): `art/campaign/source/cinematic/raven-tower-keyframe-v2.png`. El óleo encaja con las ilustraciones, Kael y Sylra son fieles y la torre se acerca a la de 图片5. Fallos: plano medio de frente (caminan hacia la cámara y se alejan de la torre), falta Maelis, Eldric lleva su corona de laurel y el escudo de Kael, y el farol es una farola. Con las caras como referencia, el modelo pinta retratos grandes por mucho que el prompt pida figuras pequeñas de espaldas. El plano 1 se hará sin referencias de héroes.
- **Fotograma v3** (2026-12-19, Image O1, 2k 16:9, solo 图片1 = torre, 1 crédito): `art/campaign/source/cinematic/raven-tower-keyframe-v3.png`. El escenario ya funciona: torre fiel a la referencia (arcos en ruinas y escalinata), abismo con niebla y puente hacia el peñón, viajeros de espaldas caminando hacia la torre. Fallos: en el primer plano a la izquierda hay una figura gigante que junta los atributos de los cuatro (capucha verde, capa granate, escudo y farol); en el puente solo hay tres figuras; no hay barbacana; menos pincelada y menos brasa que en la v2.
- **Fotograma v4** (2026-12-19, retoque de la v3 con Image O1, 1 crédito): `art/campaign/source/cinematic/raven-tower-keyframe-v4.png`. Ya no está la figura gigante y hay una barbacana de piedra con escalinata en la boca del puente (algo entera para estar "derruida"). El resto se conserva. Fallo: los viajeros siguen siendo los mismos tres de la v3 (oscuro con farol, granate con farol, marfil), sin escudo ni capucha verde. El modelo respetó el «todo lo demás igual» también para ellos.
- **Decisión** (2026-12-19): se abandona Image O1 por fallos repetidos. Siguiente intento con Nano Banana Pro (`gemini-3-pro-image`), que solo admite dos referencias: la v4 como escena y `art/campaign/source/cinematic/heroes-sheet.jpg` (los cuatro héroes en cuadrícula 2×2: Kael arriba a la izquierda, Sylra arriba a la derecha, Eldric abajo a la izquierda, Maelis abajo a la derecha) como identidad y estilo.
- **Fotograma v5** (2026-12-19, Nano Banana Pro, 2k 16:9, **20 créditos**): `art/campaign/source/cinematic/raven-tower-keyframe-v5.png` (2752×1536). Primera imagen con los cuatro en orden y con sus atributos: Kael con capa granate y escudo, Sylra con capucha verde, carcaj y arco, Eldric de índigo con el bastón encendido, Maelis con velo marfil. Caminan por el puente hacia la torre, que se mantiene como en la v4. Fallos: a Eldric le ha puesto un sombrero puntiagudo de mago que no lleva en su ilustración, no ha repintado al óleo (sigue gris y digital) y las figuras quedan algo de ilustración genérica.
- **Vídeo v1** (2026-12-19, Kling 3.0 Omni, 720p, 15 s, sin audio, multiplano, **90 créditos**): `art/campaign/source/cinematic/raven-tower-intro-v1.mp4` (1280×720, 24 fps, sin pista de audio) y `apps/web/public/assets/intros/raven_tower_1.webm` (VP9, 1,9 MB). Salen los cuatro planos del guion: grúa desde la v5 con rayo, travelling lateral de los cuatro por el puente, primerísimo plano de los ojos de Kael y empujón de la puerta del sol roto hasta la oscuridad. Kael, Sylra y Maelis se reconocen. Fallos: Eldric conserva el sombrero puntiagudo de la v5 y lleva una antorcha en vez del farol; el acabado es realista y digital, no de óleo; el rayo no ilumina la puerta dentro del plano 3; los últimos ~1,5 s son negro.
- **Coste real por modelo en esta cuenta:** Image O1 1 crédito, Image 4.0 2, Nano Banana Pro 20.

## Costes

Tarifa oficial de la API de Kling en unidades ([imagen](https://kling.ai/document-api/pricing/base/image), [vídeo](https://kling.ai/document-api/pricing/base/video), 2026-12-19). Los créditos de esta cuenta no son esas unidades. En imagen, Kling cobra mucho menos de lo que marcan (19,2 unidades → 2 créditos). En vídeo, cada unidad son unos **10 créditos**: la guía oficial de Kling da 30 créditos/s para el 4K de 3.0, que en la API son 3 unidades/s ([guía](https://kling.ai/blog/kling-video-3-0-credit-cost-guide)).

| Uso | Modelo | Unidades |
|---|---|---|
| Fotograma 2K | Image 4.0 (+0,8 por referencia) | 16 + 0,8 × ref. |
| Fotograma 2K | Image O1 / 3.0 / 3.0 Omni (referencias gratis) | 8 |
| Vídeo 15 s 1080p sin audio | 3.0 / 3.0 Omni | 12 (0,8/s) |
| Vídeo 15 s 1080p | 3.0 Turbo (siempre con audio) | 15 |
| Vídeo 15 s 1080p | 4.5 Preview (oferta; audio por prompt, se quita con FFmpeg) | 18,75 (1,25/s) |
| Vídeo 15 s 480p borrador | 4.5 Preview, luego subir a 1080p por 18,75 | 4,65 |
| Vídeo 15 s 1080p | 4.0 | 22,5 |
| Vídeo 15 s 720p | 4.0 Flash | 9 |

## Riesgos

- Mantener cuatro identidades en un solo vídeo es lo más frágil: si se pierden, generar cada plano por separado con su propio fotograma clave y montarlos con FFmpeg (requiere aprobar varias tareas).
- El estilo se describe con rasgos visuales, sin nombrar obras ni autores.
