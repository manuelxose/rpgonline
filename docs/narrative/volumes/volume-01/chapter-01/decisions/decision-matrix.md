# Matriz de decisiones y consecuencias

Qué se elige, qué se ve al momento, qué vuelve después y qué no se cuenta. Las banderas y sus lectores están en [campaign-graph.json](../campaign-graph.json); `tools/check-narrative.mjs` comprueba que cada una se escribe y se lee donde dice.

**Oculta** significa que el libro no avisa al elegir; siempre hay una pista en el texto.

## Camino y noche

| Decisión | Opción | Inmediata | Más adelante | Oculta | Lo que cuesta |
|---|---|---|---|---|---|
| `c1_lead` | `table` | Hablan claro | `c1_supper`: enseñar el plomo | Bastián queda avisado si se enseña | El secreto |
| | `keep` | Cada cual calla | `c1_eve`: reproche a Kael | — | La confianza, y una opción en la cena |
| `c1_coffin` | `open` | 25 de oro; el entierro era falso | `c1_supper`: acorralar a Bastián | — | Profanar |
| | `carry` | Herida a Kael | `c1_morning`: Lope lee la placa | `c1_anselmo`: el ataúd recibe a su dueño | Cansancio |
| | `leave` | Nada | — | — | No saber |
| `c1_fork` | `ridge` | Perros | `c1_ridge` | Se puede aprender qué son | Riesgo |
| | `wheel` | Oda; llegar tarde | Tienda, regalo o mentira | Sin `hound_truth`, la plaza solo se defiende | La luz del día |
| `c1_oda` | `help` | Poción | Oda, amiga: confesará antes | — | Quedarse sin preguntar |
| | `ask` | Una mentira mala | Interludio: se le puede recordar | — | El regalo |
| `c1_ridge` | `run` | `c1_e1` | Primera oleada de `c1_e2` más corta | Si se pierde, Garrán enseña `hound_truth` | Heridas |
| | `still` | Herida a Maelis; tarde | `c1_square`: «Abridles» | — | Piel |
| `c1_supper` | `truth` | Se delata | Interludio: supo desde la primera noche | — | Enseñar las cartas |
| | `coffin` | Noa lo oye | Interludio: humillado ante su hija | — | Enemistad |
| | `work` | Se relaja | — | — | No se averigua nada |
| `c1_offer` | `take` | 100 de oro | `c1_morning`, `c1_gate_formal`, Interludio: se lo recuerda | — | La palabra, en dos horas |
| | `refuse` | Camas y un aviso | El reproche de la mañana es una súplica | — | 100 de oro |
| `c1_square` | `market` | `c1_e2` | Garrán con más género | Las tres calles tardarán en abrir (`c1_streets`) | Calles chamuscadas |
| | `streets` | `c1_e2` | `c1_e4` con dos rondas más | Solo importa si se pierde la cripta | Un puesto en vez de tres |
| | `open` | Herida; sin combate y sin riesgo de perder a Tiso | Garrán, con un solo puesto | Nadie queda en deuda: ni mercado ni calles | Los soportales arden; siete suelos quemados |
| `c1_migas` | `call` | La perra entra | Compañía; `c1_noa_lamp`, I-3 | — | Un hueco en casa |
| | `rest` | Antídoto | — | — | Migas |
| | `free` | Nada | — | En I-3 se la ve de lejos | No saber |

## El día

Tres sitios, dos visitas. Ninguna pareja es la buena.

| Pareja | Se gana | Se pierde |
|---|---|---|
| Mina y torre | Noa, si sale bien, y la verdad de la ficha: se puede hablar con ella. Planes `seal` y `truth` | Fórmula y amuleto |
| Mina y cerería | Noa y la fórmula. Planes `seal` y `relief` | La ficha: nadie sabrá que a Noa le tocaba |
| Torre y cerería | La historia entera. Planes `truth` y `relief` | Noa y Elías; el favor del Siete |
| Solo cerería (`read`) | Cuarenta y tres nombres dichos | Las otras dos |

| Decisión | Opción | Inmediata | Más adelante | Oculta | Lo que cuesta |
|---|---|---|---|---|---|
| `c1_mine_*` | `promise` | Consuelo | I-3: hay que cumplirla | `c1_voice_mine`: la devuelve el Hueco | Una deuda |
| | `silent` | Reproche o silencio | — | — | Que se vayan sin una palabra |
| `c1_tower` | `answer` | La soga no para | La campana distrae a los guardias (`crypt`) | — | Una esperanza que hay que atender |
| | `cut` | Silencio esta noche | Interludio: nadie podrá avisar | `c1_anselmo`: ha enrollado la soga | La confianza de Lope |
| | `leave` | Nada | — | — | — |
| `c1_lot` | `take` | La prueba | Plan `truth` | — | Quitársela a un niño |
| | `leave` | La prueba se queda | — | — | El plan `truth` |
| `c1_vigil` | `promise` | Fórmula y amuleto | Plan `relief`; I-2 | `c1_voice_promise` | Alguien tendrá que quedarse |
| | `refuse` | Un antídoto; Candela se cierra | I-2: no ayuda | Nada que el Hueco pueda devolver | Fórmula y tienda |
| | `read` | La fórmula, gratis | I-2 y Final: los nombres sirven | Quien lo elige pierde medio día | Media jornada: mina o torre |

## La víspera y la cripta

| Decisión | Opción | Inmediata | Más adelante | Oculta | Lo que cuesta |
|---|---|---|---|---|---|
| `c1_eve` | `stories` | Cuatro historias | `c1_voice_*`: Eldric entiende que el Hueco solo repite | — | Poción o información |
| | `rest` | Poción | — | — | Conocerse |
| | `scout` | Antídoto, herida | La entrada de la cripta, revelada | — | Una quemadura |
| `c1_noa` | `tell` | Se enfada con razón | `c1_gate_truth` o `c1_gate_formal`; decide por sí misma en el Final | — | La paz de los Arce |
| | `lie` | Se tranquiliza | — | `c1_voice_noa`; Final B | Una mentira que el Hueco guarda |
| | `wait` | Se va | Interludio: se lo pregunta a su padre | — | Su confianza |
| `c1_plan` | `relief` | Acción contra Varkhul | Victoria: `watch_owed`. Derrota: Candela baja | — | Alguien queda en deuda |
| | `seal` | Poción | Victoria: Anselmo queda dentro. Derrota: el Siete, enterrado | El calor sale por las Forjas | No saber más |
| | `truth` | Dos pociones; cae Bastián | Derrota: la gente sale antes. Final: permite «Turnos» | — | La vida privada de Noa |
| | `steel` | Nada | — | Un puesto vacío, que favorece al Hueco en el Final | — |
| `c1_streets` | `cereros` | Los viejos primero | Botica abierta | En la parcial faltan los de Pozo Tibio | Críos |
| | `pozo` | Los críos primero | El Siete no lo olvida | En la parcial faltan los de Cereros | Viejos |
| `night_watch` | `sylra` | El Paso de los Leones | Viajes | — | La poción |
| | `kael` | Poción | — | — | El atajo |

## Resumen por clase de estado

| Clase | Dónde se guarda |
|---|---|
| Objetivos cumplidos y fallados | `went_*`, `plan_*`, informe de misión |
| Personajes que siguen | `noa_*`, `elias_dead`, `tiso_gone`, `migas_*`, `candela_gone` |
| Relaciones | `lead_*`, `oda_*`, `bastian_*`, `noa_knows`, `noa_wonders`, `bond_told` |
| Reputación | `siete_*`, `vela_refused`, `market_saved`, `streets_saved`, `fuero_fallen`, `saved_*` |
| Información | `hound_truth`, `lot_known`, `knows_formula`, `names_read`, `ilvar_name`, `noa_trail`, `town_knows` |
| Promesas | `vela_promise`, `said_return`, `said_never`, `watch_owed` |
| Acuerdos rotos | `fuero_paid`, `rope_cut`, `oath_broken` |
| Recursos gastados | Oro e inventario **[hay]** |
| Heridas y maldiciones | `wound` **[hay]**. El capítulo no usa maldiciones: el juego no las tiene fuera del tablero |
| Lugares | `lions`, `crypt_sealed`, `seven_lost`, `bell_cracked`, `post_empty` |
| Victorias y derrotas | `hounds_thinned`, `crypt_retreat`, `streets_*`, resultados **[hay]** |

No hay contador de moral. Dos comprobaciones se hicieron a mano: ninguna opción gana en todo a las demás de su página, y ninguna lleva en el botón una palabra que la recomiende. La excepción consciente es `leave` en `c1_coffin` y `c1_tower`: no tocar es una respuesta, y no da nada.
