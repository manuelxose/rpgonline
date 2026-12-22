# Finales del Capítulo I

Todos llevan a `night_watch`, `market` y `act1`: el Acto I se abre siempre, con `i1`, `i2` e `i3`.

## Los nueve finales

| Final | Se llega con | Escenas | Cómo amanece Brasal | Qué queda pendiente |
|---|---|---|---|---|
| **V1 · Relevo** | Victoria + `plan_relief` | `c1_won_relief` | En calma. Los guardias duermen | `watch_owed`: alguien dijo que se quedaba |
| **V2 · Sellado** | Victoria + `plan_seal` | `c1_won_seal` | Fría y a salvo | `crypt_sealed`: nadie sabrá qué fue de los de abajo; el calor sale por las Forjas |
| **V3 · Con luces** | Victoria + `plan_truth` | `c1_won_truth` | Despierto y peleándose | `town_knows`, `fuero_fallen`: nadie gobierna |
| **V4 · Hierro** | Victoria + `plan_steel` | `c1_won_steel` | Igual que ayer | `post_empty`: un sitio libre |
| **D1 · Palabra rota** | Derrota o retirada + `plan_relief` | `c1_lost_relief`, `c1_e4` | Sin Candela | `oath_broken`: pesa hasta el Final |
| **D2 · Mecha corta** | Derrota o retirada + `plan_seal` | `c1_lost_seal` | Con las tres calles cerradas, vacías a tiempo, y sin mina | `seven_lost` |
| **D3 · Sesenta y uno** | Derrota, `c1_e4` completa | `c1_streets_won` | Apretado, entero | Tres calles perdidas, nadie muerto |
| **D4 · Cuarenta y ocho** | Derrota, `c1_e4` parcial | `c1_streets_partial` | Con dos abrigos de más | `streets_partial`: trece en la procesión |
| **D5 · La fila** | Derrota, `c1_e4` perdida | `c1_streets_lost` | En silencio | `streets_lost` |

Los finales D1 y D3–D5 se combinan: quien rompe la palabra juega también las tres calles.

## Modificadores de la victoria

| Modificador | Condición | Añade |
|---|---|---|
| Completa | Nadie derribado y ≤ 13 rondas | El nombre de Ilvar (`ilvar_name`) |
| Costosa | Cualquier otra victoria | La campana se raja (`bell_cracked`) |
| Anselmo | Se subió a la torre y no se selló | Su entierro (`anselmo_buried`) |
| El candil | Noa falta y no se selló | Una pista (`noa_trail`) |

## Quién llega al Acto II del libro

| Personaje | Sigue | Falta si |
|---|---|---|
| Noa | `noa_safe` | `noa_missing`: vive; reaparece en I-3 o en el Final |
| Elías | En los demás casos | `elias_dead` o `noa_missing` |
| Tiso | En los demás casos | `tiso_gone`: vive en el bosque |
| Migas | `migas_alive` | `migas_rest`, `migas_free`, `tiso_gone` |
| Candela | En los demás casos | `candela_gone` |
| Bastián, Jimena, Lope, Garrán, Oda | Siempre | — |

Ninguna misión posterior exige a un personaje de la segunda tabla: su papel tiene suplente en el [Volumen I](../../overview.md).

## Qué exporta el capítulo

El guardado del libro completo: banderas, conocidos, lugares, oro, objetos, heridas, crónica e informe de misión. No hay un formato nuevo. Los lectores de cada bandera están en `campaign-graph.json › state`.
