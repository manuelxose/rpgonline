# Narrativa de ASHES — Volumen I, «La Campaña de las Cenizas»

Base narrativa del Volumen I y guion de producción completo del Capítulo I, **«El toque de relevo»**.
Continúa el canon de [`ashes-book.ts`](../../packages/game-core/src/content/ashes-book.ts) y no lo sustituye: aquí se escribe la historia. El Capítulo I ya se juega en el libro, generado desde estos archivos; la [hoja de ruta](integration-roadmap.md) dice qué falta.

## Por dónde empezar

| Si trabajas en… | Lee |
|---|---|
| Historia y mundo | [Verdad y cronología](worldbuilding/truth-and-timeline.md) · [Mundo](worldbuilding/world.md) · [Magia](worldbuilding/magic.md) · [Facciones](factions/factions.md) · [Bestiario](bestiary/bestiary.md) · [Nombres de enemigos para las campañas](bestiary/nombres-descent2e.md) |
| Qué es canon y qué choca | [Auditoría del canon](canon/canon-audit.md) |
| Personajes y voces | [Héroes](characters/heroes.md) · [Secundarios](characters/npcs.md) · [Antagonistas](characters/antagonists.md) |
| Arco largo | [Volumen I](volumes/volume-01/overview.md) |
| Capítulo I | [Guion: índice y convenciones](volumes/volume-01/chapter-01/screenplay.md) |
| Diálogo grabable | [Voces de los héroes](volumes/volume-01/chapter-01/dialogues/hero-voices.md) · [Voces de combate](volumes/volume-01/chapter-01/dialogues/barks.md) · [Hoja de grabación por voz](volumes/volume-01/chapter-01/dialogues/recording-script.md) (generada) |
| Encuentros y mapas | [Encuentros](volumes/volume-01/chapter-01/encounters/encounters.md) |
| Economía, mercaderes y campamentos | [Mercaderes y campamentos](volumes/volume-01/chapter-01/merchants/merchants-and-camps.md) · [Progresión](volumes/volume-01/chapter-01/progression/progression.md) |
| Decisiones | [Matriz](volumes/volume-01/chapter-01/decisions/decision-matrix.md) · [Reglas multijugador](volumes/volume-01/chapter-01/decisions/multiplayer.md) · [Finales del capítulo](volumes/volume-01/chapter-01/outcomes/outcomes.md) |
| Libro, imagen y sonido | [Dirección del libro](volumes/volume-01/chapter-01/cinematics/book-direction.md) · [Storyboard](volumes/volume-01/chapter-01/cinematics/storyboard.md) · [Manifiesto](volumes/volume-01/chapter-01/cinematics/asset-manifest.md) |
| Integración | [Grafo](volumes/volume-01/chapter-01/campaign-graph.json) · [Esquema](schemas/campaign-graph.schema.json) · [Hoja de ruta](integration-roadmap.md) |
| Control de calidad | [Continuidad y QA](qa/continuity-and-qa-report.md) |

## Una sola fuente para cada cosa

| Dato | Vive en | Se genera |
|---|---|---|
| Texto que oye o lee el jugador | tablas de `scenes/*.md` y `dialogues/{hero-voices,barks}.md` | `localization/es/chapter-01.json` y `dialogues/recording-script.md` |
| Condiciones, transiciones y estado | `campaign-graph.json` | — |
| Ilustraciones y sonido | `cinematics/assets.json` | — |

```powershell
node tools/check-narrative.mjs --write
```

Regenera los dos archivos derivados y comprueba el grafo entero (sin `--write` solo comprueba, y falla si lo generado está anticuado). Con `--measured` apunta que las láminas de hoy son las que se han medido en el storyboard: úsalo solo después de revisarlas. Los mapas se comprueban con:

```powershell
node tools/check-mission-maps.mjs docs/narrative/volumes/volume-01/chapter-01/encounters/encounters.md
```

## Identificadores

- **Escena y nodo:** `c1_*`. Las escenas que ya existen en el libro conservan su id (`prologue`, `prologue_bells`, `crypt`, `crypt_won`, `crypt_lost`, `night_watch`, `market`, `act1`): cambiarlo rompería partidas guardadas y grabaciones.
- **Línea:** `escena.NN`; dentro del desenlace de una elección, `escena.eleccion.N`. Es la clave de localización y el nombre del archivo de audio.
- **Encuentro:** `c1_e1` … `c1_e4`; el de la cripta es la misión existente `crypt`.
- **Estado:** banderas en minúsculas, declaradas en `campaign-graph.json › state`. No hay contadores de moral ni de afinidad.
- **Personaje:** el id del libro o de `units.ts` cuando existe.

## Estado de cada mecánica

| Marca | Significa |
|---|---|
| **[hay]** | El motor lo hace hoy |
| **[hay·mapa]** | La mecánica existe; falta construir el mapa o el dato |
| **[falta]** | Requiere implementación; está en la [hoja de ruta](integration-roadmap.md) con su alternativa provisional |

Nada marcado **[falta]** se presenta en el guion como si ya funcionase.
