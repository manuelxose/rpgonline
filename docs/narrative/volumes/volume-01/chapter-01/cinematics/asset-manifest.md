# Manifiesto de producción

La ficha completa de cada recurso (encargo en inglés para las láminas, capas, variantes, expresiones y duración) está en [assets.json](assets.json). Esta página es el resumen para planificar.

**No se ha generado ninguna imagen ni sonido.** Las láminas se piden con `campaign-art.mjs` o por otra vía solo cuando el usuario las autorice una a una; el formato de cada encargo es el de `art/campaign/prompts.json`, con el mismo estilo común.

## Continuidad visual

- Los dieciocho héroes, Garrán y Oda **ya tienen retrato aprobado**: se reutilizan y no se vuelven a pintar.
- Varkhul se pinta a partir de su modelo aprobado y de la lámina `throne`.
- Cada lámina nueva con un lugar o un personaje repetido lleva `refs`: primero se aprueba la de referencia. Orden: `who-*` → `c1-valley` → `c1-square` → `c1-threshold` y `c1-tower` → el resto.
- Lope es un niño: retrato vestido, neutro y digno. Nunca en peligro ni herido.
- Ninguna lámina lleva letras. El cuaderno, las chapas y el mapa son ilegibles a propósito.
- Los héroes no aparecen en las láminas nuevas, porque cambian según la partida. `camp` y `won` muestran a los cuatro canónicos, como hoy.

## Láminas nuevas

| Id | Tamaño | Prioridad | Referencias | Variantes por luz o capa | Escenas |
|---|---|---|---|---|---|
| `c1-posthouse` | landscape 3:2 | 1 · imprescindible | `prologue-ember` | — | `c1_lead` |
| `c1-lead` | square 1:1 | 1 · imprescindible | `compass` | — | `c1_lead` |
| `c1-coffin` | landscape 3:2 | 1 · imprescindible | `road-mountain` | — | `c1_coffin` |
| `c1-valley` | landscape 3:2 | 1 · imprescindible | `region-brasal`, `valley` | — | `c1_fork` |
| `c1-ridge` | landscape 3:2 | 1 · imprescindible | — | noche: misma lámina con la luz a un cuarto y las brasas en primer término | `c1_ridge`, `c1_ridge_still` |
| `c1-gate` | landscape 3:2 | 2 · mejora | `c1-valley` | — | `c1_ridge_won` |
| `c1-square` | landscape 3:2 | 1 · imprescindible | `region-brasal`, `market` | anochecer: azul, persianas cerradas y cubos en las puertas; mañana: luz clara, puestos a medio montar | `c1_gate`, `c1_dusk`, `c1_dusk_mine`, `c1_dawn` |
| `c1-supper` | landscape 3:2 | 2 · mejora | — | — | `c1_supper`, `c1_offer` |
| `c1-hounds` | landscape 3:2 | 1 · imprescindible | `c1-square` | alba: montones de ceniza con un collar encima | `c1_square`, `c1_hounds_open`, `c1_hounds_won` |
| `c1-tiso-leaves` | landscape 3:2 | 2 · mejora | `who-tiso` | — | `c1_hounds_lost` |
| `c1-migas` | portrait 2:3 | 1 · imprescindible | `c1-ridge` | — | `c1_migas` |
| `c1-niches` | landscape 3:2 | 1 · imprescindible | `crypt` | noche: luz de un solo farol, verja con cadena | `c1_morning`, `c1_gate_father`, `c1_gate_formal` |
| `c1-town-map` | landscape 3:2 | 2 · mejora | `world-map` | — | `c1_hub`, `c1_hub_late` |
| `c1-mine` | portrait 2:3 | 1 · imprescindible | `mines` | — | `c1_mine`, `c1_mine_lost` |
| `c1-mine-out` | landscape 3:2 | 2 · mejora | `who-noa`, `who-jimena` | — | `c1_mine_full` |
| `c1-mine-gap` | portrait 2:3 | 2 · mejora | — | — | `c1_mine_partial` |
| `c1-tower` | portrait 2:3 | 1 · imprescindible | `prologue-bells` | grieta: una raja recorre la campana y baja por el muro | `c1_tower`, `c1_won_costly` |
| `c1-lot` | square 1:1 | 2 · mejora | `c1-lead` | — | `c1_lot` |
| `c1-vigil` | landscape 3:2 | 1 · imprescindible | — | — | `c1_vigil` |
| `c1-lanterns` | landscape 3:2 | 2 · mejora | `c1-niches` | alba: sentados, faroles casi consumidos, vecinos de la mano | `c1_gate_truth`, `c1_won_truth` |
| `c1-threshold` | landscape 3:2 | 1 · imprescindible | `crypt` | interior: banco de piedra para dos, un lado gastado y el otro intacto | `c1_voice_promise`, `c1_voice_mine`, `c1_voice_noa`, `c1_voice_plain`, `c1_won_steel`, `c1_retreat` |
| `c1-relief` | landscape 3:2 | 2 · mejora | `throne`, `c1-threshold` | — | `c1_won_relief` |
| `c1-sealed` | landscape 3:2 | 2 · mejora | `c1-niches` | humo: sin color, humo en las primeras casas | `c1_won_seal`, `c1_lost_seal` |
| `c1-anselmo` | portrait 2:3 | 1 · imprescindible | `c1-tower` | — | `c1_anselmo` |
| `c1-burial` | landscape 3:2 | 2 · mejora | `c1-coffin`, `who-lope` | — | `c1_anselmo` |
| `c1-lamp` | portrait 2:3 | 2 · mejora | `c1-mine-gap` | — | `c1_noa_lamp` |
| `c1-candela-descends` | portrait 2:3 | 2 · mejora | `who-candela` | — | `c1_lost_relief` |
| `c1-streets` | landscape 3:2 | 1 · imprescindible | `c1-town-map`, `market` | alba: calle Mayor, mantas, gente sentada en el bordillo | `c1_streets`, `c1_streets_won`, `c1_streets_partial` |
| `c1-queue` | landscape 3:2 | 2 · mejora | `c1-streets` | — | `c1_streets_lost` |
| `c1-barricade` | landscape 3:2 | 2 · mejora | `c1-square` | — | `c1_smoke` |
| `who-bastian` | portrait 3:4 | 1 · imprescindible | — | cortés; hielo; roto; sin cadena | `c1_gate`, `c1_supper`, `c1_morning`, `c1_dusk_mine`, `c1_gate_truth`, `c1_gate_father`, `c1_gate_formal`, `c1_won_seal`, `c1_won_truth`, `c1_noa_lamp`, `c1_smoke` |
| `who-noa` | portrait 3:4 | 1 · imprescindible | — | trabajo; risa; miedo sin decirlo; enfado | `c1_supper`, `c1_mine`, `c1_noa`, `c1_gate_truth`, `c1_won_truth`, `c1_smoke` |
| `who-lope` | portrait 3:4 | 1 · imprescindible | — | oficio; orgullo; no llora | `c1_gate`, `c1_morning`, `c1_tower`, `c1_won_seal`, `c1_anselmo`, `c1_lost_seal` |
| `who-tiso` | portrait 3:4 | 1 · imprescindible | — | cansado; reconoce a sus perros; despedida | `c1_square`, `c1_hounds_lost`, `c1_migas` |
| `who-jimena` | portrait 3:4 | 1 · imprescindible | — | cuenta; furia contenida; alivio | `c1_morning`, `c1_mine`, `c1_dusk_mine`, `c1_won_seal`, `c1_lost_seal` |
| `who-candela` | portrait 3:4 | 1 · imprescindible | — | serena; cerrada; fe; baja sin miedo | `c1_morning`, `c1_vigil`, `c1_gate_truth`, `c1_won_relief`, `c1_won_truth`, `c1_lost_relief` |
| `who-anselmo` | portrait 3:4 | 2 · mejora | — | trabaja; reconoce | `c1_anselmo` |
| `who-varkhul` | portrait 3:4 | 1 · imprescindible | `throne` | yelmo puesto; sin yelmo; alivio | `c1_won_full`, `c1_won_relief`, `c1_retreat` |

Mientras falte una lámina, su escena usa la existente más cercana: `prologue-bells` (noche), `region-brasal` (pueblo), `crypt` (camposanto y cripta), `mines` (galería), `camp`, `market`, `lost`.

## Láminas existentes

| Id | Escenas |
|---|---|
| `prologue-ember` | `prologue` |
| `prologue-bells` | `prologue_bells` |
| `crypt` | `crypt` |
| `won` | `crypt_won`, `c1_won_full`, `c1_won_costly` |
| `lost` | `crypt_lost` |
| `camp` | `c1_eve`, `c1_noa`, `c1_plan`, `night_watch` |
| `market` | `c1_ridge_lost`, `c1_market`, `market` |
| `chapter-1` | `act1` |
| `world-map` | `act1` |
| `inc-peddler` | `c1_oda` |
| `who-oda` | `c1_oda` |
| `who-garran` | `c1_ridge_lost`, `c1_market`, `c1_won_truth`, `c1_streets`, `c1_streets_won`, `c1_streets_partial`, `c1_streets_lost` |

## Ambientes (bucle)

| Id | s | Encargo | Escenas |
|---|---|---|---|
| `amb-rain` | 60 | Lluvia sobre tejado roto y barro; goteras cercanas | `c1_lead`, `c1_mine_lost` |
| `amb-hearth` | 60 | Hogar pequeño; madera húmeda que sisea | `c1_lead`, `c1_supper`, `c1_eve`, `c1_plan`, `night_watch` |
| `amb-wind` | 60 | Viento de puerto entre pinos, sin silbidos | `c1_coffin`, `c1_fork`, `c1_ridge`, `c1_e1`, `prologue_bells`, `act1` |
| `amb-road-night` | 60 | Camino nevado de noche; un farol que cruje | `c1_oda` |
| `amb-street-night` | 60 | Calle vacía; una persiana lejos; el vapor de la fuente | `c1_ridge_lost`, `c1_dusk`, `c1_dusk_mine` |
| `amb-square` | 60 | Plaza con gente que habla bajo; niños descalzos; agua. Con pista aparte sin voces para el corte | `c1_gate`, `c1_hub`, `c1_hub_late`, `c1_dawn` |
| `amb-fire-doors` | 45 | Madera que arde despacio en varios puntos; cubos de agua | `c1_square`, `c1_e2`, `c1_hounds_lost` |
| `amb-dawn` | 60 | Alba fría, un gallo, goteo de deshielo | `c1_hounds_won`, `c1_mine_full` |
| `amb-graveyard` | 60 | Nieve que se funde; viento bajo que sube de la escalera, no baja | `c1_morning`, `c1_gate_father`, `c1_gate_formal`, `c1_anselmo` |
| `amb-mine` | 60 | Galería: crujido de vigas, agua tibia, respiración | `c1_mine`, `c1_e3`, `c1_mine_partial` |
| `amb-tower` | 60 | Torre hueca: aire caliente que sube; soga que roza piedra | `c1_tower` |
| `amb-candles` | 60 | Cuarenta y tres llamas: casi silencio, chisporroteo muy fino | `c1_vigil` |
| `amb-market-night` | 60 | Puestos cerrando, hierro que se descuelga | `c1_market` |
| `amb-market` | 60 | Mercado de día, sin gritos | `market` |
| `amb-snow` | 60 | Nieve que cae; sordera suave | `c1_noa`, `c1_won_seal` |
| `amb-crowd-low` | 60 | Cien personas sin hablar: telas, sillas, toses | `c1_gate_truth`, `c1_won_truth`, `c1_streets_won`, `c1_streets_partial` |
| `amb-cavern` | 60 | Piedra enorme; una brasa que respira cada nueve segundos | `prologue`, `c1_voice_promise`, `c1_voice_mine`, `c1_voice_noa`, `c1_voice_plain`, `crypt`, `c1_won_full`, `c1_won_steel`, `c1_noa_lamp`, `c1_retreat` |
| `amb-smoke-street` | 60 | Calle llena de humo: todo sin agudos; nudillos en puertas | `c1_streets`, `c1_e4` |
| `amb-hammering` | 45 | Clavos en tablas, a destiempo | `c1_smoke` |

## Efectos

| Id | s | Encargo | Escenas |
|---|---|---|---|
| `sfx-ember-breath` | 4 | La brasa toma aire | `prologue` |
| `sfx-lead-roll` | 3 | Ficha de plomo que rueda y se tumba | `c1_lead`, `c1_won_steel` |
| `sfx-coffin-lid` | 2 | Tapa de pino barato | `c1_coffin` |
| `sfx-stones` | 3 | Piedras que se mueven en una caja | `c1_coffin` |
| `sfx-ink` | 1 | Trazo de tinta que corre | `c1_fork`, `c1_hub`, `c1_hub_late` |
| `sfx-keys` | 2 | Llaves y amuletos | `c1_oda` |
| `sfx-donkey` | 2 | Burro que resopla, preocupado | `c1_oda` |
| `sfx-hounds-pass` | 6 | Muchas patas blandas; brasas; ningún ladrido | `c1_ridge`, `c1_ridge_still` |
| `sfx-singe` | 1 | Lana que se chamusca | `c1_ridge_still` |
| `sfx-gate-close` | 3 | Puerta grande, lejos | `c1_ridge_still` |
| `sfx-portcullis` | 3 | Rastrillo que cae | `c1_ridge_won` |
| `sfx-postern` | 2 | Portillo bien engrasado | `c1_ridge_lost` |
| `sfx-fountain` | 4 | La fuente sola cuando callan todos | `c1_gate` |
| `sfx-cutlery` | 3 | Cubiertos que se detienen | `c1_supper` |
| `sfx-coin-bag` | 1 | Bolsa sobre mantel | `c1_offer` |
| `sfx-candle-out` | 1 | Soplo y mecha | `c1_offer` |
| `sfx-bell-nine` | 40 | Nueve toques de campana, tocados desde abajo: antes de cada uno, la soga | `prologue_bells` |
| `sfx-scratch` | 4 | Uñas en madera; versión suave | `c1_square`, `c1_migas` |
| `sfx-latch` | 1 | Pestillo que alguien no se atreve a abrir | `c1_hounds_open` |
| `sfx-embers-settle` | 5 | Brasa que se apaga satisfecha | `c1_hounds_open` |
| `sfx-collar` | 2 | Collar con chapa que cae sobre ceniza | `c1_hounds_won` |
| `sfx-whistle-bone` | 3 | Silbato de hueso: dos notas | `c1_hounds_lost` |
| `sfx-rumble` | 5 | Temblor corto bajo los pies | `c1_morning` |
| `sfx-knock-three` | 4 | Tres golpes, pausa, tres, a través de roca | `c1_mine` |
| `sfx-tag-turn` | 1 | Chapa que gira en su clavo; versión seca | `c1_mine_full`, `c1_mine_lost` |
| `sfx-rock-settle` | 4 | Roca que termina de asentarse | `c1_mine_partial` |
| `sfx-rope-two` | 3 | Dos tirones que llegan de muy abajo | `c1_tower` |
| `sfx-rope-fall` | 7 | Soga cortada que cae y no se oye llegar | `c1_tower` |
| `sfx-plank` | 1 | Tabla suelta | `c1_lot` |
| `sfx-page` | 1 | Hoja de cuaderno viejo | `c1_lot` |
| `sfx-match` | 1 | Cerilla | `c1_vigil`, `c1_lost_relief` |
| `sfx-shutters` | 3 | Persianas, una detrás de otra | `c1_dusk` |
| `sfx-scale` | 2 | Balanza | `c1_market` |
| `sfx-chain` | 2 | Cadena nueva en una verja | `c1_gate_formal` |
| `sfx-iron-gate` | 3 | Verja del camposanto | `c1_gate_father` |
| `sfx-drip` | 2 | Gota | `c1_voice_mine` |
| `sfx-rope-slack` | 2 | Soga que se afloja | `c1_anselmo` |
| `sfx-bell-crack` | 4 | Campana que se raja: el toque que se rompe a medias | `c1_won_costly` |
| `sfx-knuckles` | 2 | Nudillos corteses | `c1_streets` |
| `sfx-fuse` | 6 | Mecha | `c1_won_seal`, `c1_lost_seal` |
| `sfx-collapse` | 6 | Derrumbe oído desde lejos | `c1_won_seal`, `c1_lost_seal` |
| `sfx-tinnitus` | 5 | Pitido tras la explosión | `c1_lost_seal` |
| `sfx-lamp` | 2 | Candil que se levanta por el asa | `c1_noa`, `c1_noa_lamp` |
| `sfx-smoke` | 5 | Humo: roce sin aire | `crypt_lost`, `c1_retreat` |
| `sfx-slippers` | 8 | Muchas zapatillas en fila | `c1_streets_lost` |
| `sfx-hammer-seven` | 9 | Siete golpes de martillo, muy hondos | `c1_dawn`, `c1_smoke`, `act1` |
| `sfx-names-walla` | 20 | Vecinos diciendo nombres a la vez, bajo; cada actor, tres | `c1_gate_truth` |
| `sfx-ash-fall` | 5 | Ceniza que cae | `crypt_won` |
| `sfx-broom` | 4 | Escoba de ramas | `c1_voice_promise` |
| `sfx-slab-close` | 4 | Losa que se cierra con cuidado | `c1_won_relief` |
| `sfx-pot` | 2 | Cucharón y olla | `c1_eve` |

## Música

| Id | s | Encargo | Escenas |
|---|---|---|---|
| `mus-watch` | 120 | Tema de la guardia: cuerda grave y una nota sostenida que nunca resuelve. Emparentado con el tema de portada | `prologue`, `c1_lead`, `c1_lot`, `c1_eve` |
| `mus-hunt` | 90 | Pulso de caza que no acelera; percusión de piel. Versión cola | `c1_ridge`, `c1_e1`, `c1_ridge_won`, `c1_square`, `c1_e2` |
| `mus-courtesy` | 90 | Clave o laúd muy correcto, con una nota fuera de sitio | `c1_supper` |
| `mus-home` | 90 | Tema de casa: melodía corta silbable; se usa con Migas | `c1_hounds_open`, `c1_migas`, `c1_anselmo`, `c1_streets_won` |
| `mus-count` | 90 | Ritmo de tres y pausa; se resuelve o se deja en el aire según el rescate | `c1_mine`, `c1_e3`, `c1_mine_full`, `c1_dusk_mine` |
| `mus-vigil` | 120 | Voces sin texto, muy pocas; se quita una por estrofa | `c1_vigil`, `c1_gate_truth`, `c1_won_full`, `c1_won_relief`, `c1_won_truth`, `c1_lost_relief` |
| `mus-decision` | 60 | Una sola cuerda pulsada, espacio | `c1_plan` |
| `mus-varkhul` | 150 | El tema de la guardia dicho por metal grave; al final, por fin resuelve | `crypt`, `crypt_won` |
| `mus-ash` | 120 | El tema de casa, tocado lejos y más lento | `crypt_lost`, `c1_streets`, `c1_e4`, `c1_streets_lost` |

## Voz suelta

| Id | s | Encargo | Escenas |
|---|---|---|---|
| `vo-first-watch` | 4 | La primera frase («¿Hay alguien?», `c1_voice_plain.04`), por una voz que no se oye en ningún otro sitio del capítulo. Mezclada casi bajo el umbral | `c1_voice_plain` |

El motor tiene hoy seis ambientes (`hearth`, `wind`, `forest`, `water`, `cavern`, `market`) sintetizados. Provisional: `amb-hearth`, `amb-candles` → `hearth`; `amb-mine`, `amb-rain` → `water`; `amb-cavern`, `amb-tower` → `cavern`; `amb-market*`, `amb-square` → `market`; el resto → `wind`. Los efectos (`sfx-*`) y los temas (`mus-*`) de esta hoja también suenan ya, sintetizados en [foley.ts](../../../../../../apps/web/src/app/core/foley.ts): son provisionales y las grabaciones los sustituirán con el mismo nombre. **Al llegar una lámina definitiva hay que volver a medir** sus recortes, zonas y descubrimientos en el [storyboard](storyboard.md). El comprobador lo exige: falla y dice qué escenas son mientras la lámina no sea la de [measured-plates.json](measured-plates.json). Una vez medidas, `node tools/check-narrative.mjs --measured`.

## Voces

Reparto, líneas y caracteres por voz en la [hoja de grabación](../dialogues/recording-script.md). El narrador usa la voz ya elegida para el juego. Las voces de personaje dependen de una decisión del usuario: no se clona ni se genera ninguna voz sin su permiso y el de la persona.
