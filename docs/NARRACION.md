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

Tipos de escena admitidos: `campaign-intro`, `chapter-opening`, `narrative-scene`, `character-intro`, `encounter`, `campsite`, `merchant`, `incident`, `discovery`, `decision`, `dungeon-entrance`, `boss-intro`, `victory`, `defeat`, `chapter-ending` y `epilogue`. Las escenas sin dirección propia la derivan de su composición. El resultado de una decisión se graba aparte (`escena#decisión`) y suena al elegir.

## 2. Una grabación (`NarrationCue`)

`id`, idioma, `hash` del texto grabado, perfil de narrador, `status` (`temporary` o `final`), `version`, archivo, duración, inicio y fin de cada párrafo, dirección, motor, variante, clave de caché y fecha. Está en `apps/web/public/assets/narration/<libro>/<idioma>/manifest.json`.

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
- `--profile owner` usa el narrador definitivo; `--variant A|B|C` elige la interpretación que se usa en el juego (por defecto C).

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
| **Temporal (en uso)** | `temp-pablo`: voz «Microsoft Pablo» (es-ES) de Windows, local, procesada. Marcada `temporary`. |
| **Definitiva (pendiente)** | `owner`: clonación local con Chatterbox Multilingual a partir de una grabación del propietario. |

Sustituirla no requiere cambios de código: se instala el modelo, se apunta `AOTH_VOICE_REF` a la grabación (fuera del repositorio) y se ejecuta `narration_build.py --profile owner --force`. El manifiesto pasa a `final` y la etiqueta desaparece.

### Evaluación de modelos locales (diciembre de 2026)

Equipo: RTX 3070 Laptop 8 GB, i7-12700H, 15,7 GB RAM, 104 GB libres en C:. PyTorch instalado solo para CPU.

| Modelo | Licencia | Español | Clonación | Encaje |
|---|---|---|---|---|
| **Chatterbox Multilingual** (Resemble AI) | MIT | 23 idiomas; ajuste específico de español de España | Pocos segundos de referencia; control de expresividad (`exaggeration`, `cfg`) | **Elegido.** ~3,5 GB VRAM, cabe en la 3070. Marca de agua inaudible (Perth). |
| Qwen3-TTS | Apache 2.0 | Sí (10 idiomas) | ~3 s | Alternativa sólida; menos control de interpretación documentado. |
| F5-TTS (+ ajustes al español de la comunidad) | Código MIT, pesos CC-BY-NC | Mediante ajuste comunitario | Buena similitud | Solo uso no comercial. |
| XTTS v2 (fork de idiap) | Coqui Public Model License (no comercial) | Sí, acento a menudo neutro/latino | 6 s | Sin mantenimiento original. |
| Fish Speech / OpenAudio S1-mini | CC-BY-NC-SA | Sí | Sí | Licencia restrictiva. |
| CosyVoice 2/3 | Apache 2.0 | Limitado | Sí | Centrado en chino/inglés. |

Instalar Chatterbox requiere PyTorch con CUDA (~2,5 GB) y los pesos (~3 GB): pendiente de aprobación.

### Requisitos de la grabación de referencia

Una grabación del propietario, hecha para esto: 30–90 s de voz sola, sin música ni efectos, micrófono cercano, habitación seca, sin recortes de pico, WAV o FLAC a 44,1/48 kHz. Se guarda en `~/rpgonline-voice-private/reference/` y nunca entra en git ni sale del equipo.
