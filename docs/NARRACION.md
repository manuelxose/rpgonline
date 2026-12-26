# Narración del libro de campaña

Las páginas del libro se pueden leer en voz alta. Las grabaciones se preparan antes, se guardan en caché y el juego solo las reproduce: durante la partida no se genera nada ni se llama a ningún servicio externo. Sin grabación, o con la narración apagada, la página avanza sola como antes.

## 1. Capas

| Capa | Dónde | Qué hace |
|---|---|---|
| **Texto** | `content/ashes-book.ts` | Lo que se cuenta (`beats`). No cambia por la narración. |
| **Dirección** | `content/ashes-narration.ts` | Cómo se cuenta: tipo de escena, ánimo, velocidad, pausas, música y disparador. |
| **Modelo** | `game-core/src/narration.ts` | Tipos, guion (`narrationScript`), hash del texto, `cueFor` (descarta grabaciones con texto desfasado) y `beatsAt` (subtítulos). |
| **Generación** | `art/scripts/narration_build.py` + `art/narration/profiles.json` | Voz por párrafo → tiempos → proceso → Opus + manifiesto. |
| **Reproducción** | `apps/web/src/app/core/narration.ts` | Un único reproductor para toda la aplicación: nunca hay dos voces a la vez. Volumen propio y atenuación de música y ambiente. |
| **Libro** | `ui/book/scene-page.ts`, `book.ts`, `desk.ts` | El texto aparece cuando la voz empieza cada párrafo. Controles y seguimiento de otros lectores. |

Tipos de escena admitidos: `campaign-intro`, `chapter-opening`, `narrative-scene`, `character-intro`, `encounter`, `campsite`, `merchant`, `incident`, `discovery`, `decision`, `dungeon-entrance`, `boss-intro`, `victory`, `defeat`, `chapter-ending`, `epilogue` y `cinematic`. Las escenas sin dirección propia la derivan de su composición. El resultado de una decisión se graba aparte (`escena#decisión`) y suena al elegir.

## 2. Una grabación (`NarrationCue`)

`id`, idioma, `hash` del texto grabado, perfil de narrador, `status` (`temporary` o `final`), `version`, archivo, duración, inicio y fin de cada párrafo, dirección, motor, variante, clave de caché y fecha. Está en `apps/web/public/assets/narration/<libro>/<idioma>/manifest.json`.

Las líneas del Capítulo I de Las Cenizas tienen `id` y una grabación cada una, porque no todos los grupos las leen todas. La página las encadena; la que no tiene grabación se lee a su ritmo.

Si alguien cambia el texto de una escena, su hash deja de coincidir: el juego ignora la grabación vieja y el test `narration.spec.ts` lo señala hasta que se regenere.

## 3. Generar

```powershell
pnpm --filter @aoth/game-core exec tsx src/tools/narration-script.ts > art/narration/ashes.es.script.json
python art/scripts/narration_build.py --ids prologue,prologue_bells          # juego
python art/scripts/narration_build.py --ids prologue,prologue_bells --demo   # + variantes A/B/C limpias y mezcladas
python art/scripts/narration_build.py --all                                  # el libro entero
```

- Solo se vuelve a grabar lo que ha cambiado (texto, dirección, perfil, variante o masterización). `--force` lo rehace.
- Cada versión nueva sube `version`, cambia el nombre del archivo (sin cachés de navegador viejas) y borra la anterior.
- `--profile owner` usa el narrador definitivo, con la variante `N`: mismo proceso, pero sin cambiar el tono de la voz. `--variant A|B|C|N` elige otra (por defecto, la del perfil o C).
- Si cambia la grabación de referencia, se regraban las escenas.
- El ánimo de la escena (`mood`) ajusta la expresividad de la voz con la tabla `moods` de `profiles.json`.

**Cadena de proceso** (FFmpeg, no altera los tiempos): paso alto, eliminación de clics, reducción de ruido, puerta suave para respiraciones, ecualización, de-esser, compresión, saturación opcional, reverberación ligera y normalización a −18 LUFS / −2 dBTP. Tono y tempo se ajustan por párrafo antes de medir los tiempos.

**Capas separadas.** Voz limpia (`clean.flac`), voz procesada (la del juego), ambiente/música de demostración (`bed.wav`) y mezcla cinematográfica (`mixed.ogg`, con *ducking* por cadena lateral). En el juego la voz suena sola: el ambiente y la música son en directo (`core/audio.ts`), con volúmenes propios, y bajan mientras habla el narrador. El ambiente funde al cambiar de página.

Las demos de voz temporal van a `art/narration/demo/` (fuera de git). Las de la voz definitiva van a `~/rpgonline-voice-private/demo/` (`AOTH_PRIVATE_DIR`), nunca al repositorio.

## 4. En el libro

- Al entrar en una escena con grabación, empieza sola (`trigger: 'enter'`). El texto aparece al ritmo de la voz.
- **Pausa / Seguir**, **Repetir** (o **Escuchar** si se saltó), **Leer la página entera** (salta la voz) y **Ocultar texto**.
- Panel *Sonido*: ambiente, efectos, música, narrador y «Leer las páginas en voz alta».
- La etiqueta **Voz provisional** aparece mientras la grabación sea `temporary`.
- Si el navegador bloquea el audio, la página sigue sin voz.

**Varios lectores.** Cada lector oye la página en la que está; la campaña compartida solo decide cuál es. Si otro lector pasa la página, este libro la sigue (`Desk`), su narrador cambia de escena y la voz anterior se corta. Quien está releyendo el diario no es arrastrado. Probado hoy con dos pestañas del mismo navegador (`e2e/narration.spec.ts`); el libro en línea todavía no existe (CAMPANA.md §4) y usará el mismo mecanismo cuando llegue.

## 5. Voz del narrador

| Estado | Detalle |
|---|---|
| **Definitiva (pendiente de una grabación válida)** | `owner`: clonación local con Chatterbox Multilingual. La voz es del propietario, que autorizó su uso para las narraciones de esta campaña el 17-12-2026. El prólogo está grabado con este perfil (v5), pero el propietario no se reconoce en el resultado: está en revisión. |
| **Temporal** | `cbx-default`: voz genérica integrada en Chatterbox, marcada `temporary`. Ya no se usa en el libro. |

Para cambiar la referencia o grabar más escenas:

```powershell
$py = "$HOME\.venvs\aoth-tts\Scripts\python.exe"
& $py art/scripts/voice_ref.py RUTA_DE_LA_GRABACION
& $py art/scripts/narration_build.py --profile owner --ids prologue,prologue_bells   # o --all para el libro entero
```

`voice_ref.py` acepta cualquier formato (también las notas de voz de WhatsApp), la comprueba, la limpia y la guarda en `~/rpgonline-voice-private/reference/owner.wav`. Rechaza las que son cortas, ruidosas, saturadas o llevan música bajo la voz.

**Estado (18-12-2026).** La referencia sale de dos notas de voz de WhatsApp (16 kbps): una era corta y la otra saturaba en cuatro frases, así que se montaron solo las frases limpias (`reference/owner-phrases.wav`). El prólogo v5 grabado con ella no le suena al propietario. Ninguna medida automática ha explicado la diferencia: el tono de las notas no se deja medir con fiabilidad y el parecido que da el codificador del propio motor no es una prueba. El criterio de aceptación es el oído del propietario; las candidatas para comparar se generan sin tratamiento en `~/rpgonline-voice-private/candidates/`.

**Libro entero.** `--profile owner --all` graba los 103 textos (132 párrafos). Guarda el manifiesto tras cada escena: si se interrumpe, el mismo comando continúa donde estaba. Cada párrafo se repite hasta 4 veces y se queda la toma que Whisper entiende mejor; avisa si la mejor baja de 0,85. Conviene cerrar el navegador antes: con poca memoria libre va mucho más lento.

### Evaluación de modelos locales (diciembre de 2026)

Equipo: RTX 3070 Laptop 8 GB, i7-12700H, 15,7 GB RAM, 104 GB libres en C:. 

| Modelo | Licencia | Español | Clonación | Encaje |
|---|---|---|---|---|
| **Chatterbox Multilingual** (Resemble AI) | MIT | 23 idiomas; ajuste específico de español de España | Pocos segundos de referencia; control de expresividad (`exaggeration`, `cfg`) | **Elegido.** ~3,5 GB VRAM, cabe en la 3070. Marca de agua inaudible (Perth). |
| Qwen3-TTS | Apache 2.0 | Sí (10 idiomas) | ~3 s | Alternativa sólida; menos control de interpretación documentado. |
| F5-TTS (+ ajustes al español de la comunidad) | Código MIT, pesos CC-BY-NC | Mediante ajuste comunitario | Buena similitud | Solo uso no comercial. |
| XTTS v2 (fork de idiap) | Coqui Public Model License (no comercial) | Sí, acento a menudo neutro/latino | 6 s | Sin mantenimiento original. |
| Fish Speech / OpenAudio S1-mini | CC-BY-NC-SA | Sí | Sí | Licencia restrictiva. |
| CosyVoice 2/3 | Apache 2.0 | Limitado | Sí | Centrado en chino/inglés. |

Instalado en `~/.venvs/aoth-tts` (Chatterbox 0.1.7, PyTorch 2.6 con CUDA, Whisper para comprobar las tomas).

### Requisitos de la grabación de referencia

Una grabación del propietario, hecha para esto: 30–90 s de voz sola, hablada a volumen normal, sin música ni efectos, micrófono cercano, habitación seca, sin recortes de pico. Mejor WAV o FLAC a 44,1/48 kHz; sirve una nota de voz de WhatsApp. Lo ideal es leer el propio prólogo. Se guarda en `~/rpgonline-voice-private/reference/` y nunca entra en git ni sale del equipo.

Las tomas con esa voz (`*.owner.v*.ogg`) tampoco entran en git: `.gitignore` las excluye y `narration_build.py` las genera en cada equipo. En una copia limpia faltan, y no es un error. El libro muestra el texto sin voz, `validate_assets.py` no las exige y el E2E salta `narration.spec.ts` y no cuenta como fallo el 404 de esas grabaciones.

## 6. Voces de los personajes en partida

Los personajes hablan según lo que pasa: al empezar su turno, atacar, usar su golpe final, rematar, fallar, recibir un golpe, quedar con poca vida, caer, ver caer a otro, levantarse, curarse, encontrar botín, pisar una trampa, ver a un jefe y ganar. Los enemigos con habla lo hacen al aparecer, atacar y morir; los jefes, también al cambiar de fase. Las bestias y los objetos no hablan.

- **Textos:** `apps/web/public/assets/voice/lines.json`, por personaje y situación, en español e inglés.
- **Cuándo:** `presenter.ts` avisa y `game/barks.ts` decide. Habla uno a la vez, con silencio entre frases; solo los momentos grandes interrumpen. Nunca frena la partida.
- **Sin grabación, o en inglés:** la frase sale solo escrita. El índice (`es/manifest.json`) puede nombrar grabaciones que ya no están; el juego las pide, no las encuentra y sigue con el texto. Si cambia el texto, la grabación vieja deja de sonar.
- **Volumen:** Opciones → Voces.

```powershell
cd art/scripts
& "$HOME\.venvs\aoth-tts\Scripts\python.exe" bark_build.py --who silvia   # sin --who, todos
```

**Silvia** habla con una voz clonada en local de una nota de voz de quien la prestó. La referencia está en `~/rpgonline-voice-private/reference/silvia.wav` y sus grabaciones (`silvia-*.ogg`) no entran en git. El resto usa la voz genérica de Chatterbox, con otro tono y otra velocidad para cada figura.
