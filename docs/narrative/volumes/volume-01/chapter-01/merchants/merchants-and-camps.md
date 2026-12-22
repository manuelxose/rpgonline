# Mercaderes y campamentos del Capítulo I

Precios, objetos y reventa son los de `items.ts` y `REGLAMENTO §20`. Aquí no se inventa ningún objeto.

## Reglas de género

- Solo objetos `market: 1`. Nada del Acto II ni reliquias.
- El oro es del grupo. Lo comprado va a un héroe.
- Reventa: la mitad del precio, redondeada hacia abajo a múltiplos de 25.
- **Dónde se compra.** En la página de cada mercader, cuando ya se ha decidido lo que se decide en ella, y en el `market` que sigue a cada campamento **[hay]**. También se vende, se equipa y se cambia de manos.
- **Lo vendido no vuelve.** Cada mercader tiene lo que dice su ficha y se acaba; el libro guardado lo recuerda. Lo que le revende el grupo no lo saca al puesto.
- **Antes de elegir clase** no se vende el equipo de clase: al elegirla se entrega otra vez y sería oro de la nada. Lo comprado y puesto sigue puesto al elegir clase.
- Las existencias, la condición y la frase de cada mercader están en `shops` del [grafo](../campaign-graph.json).

| Objeto (`id`) | Precio |
|---|---|
| Poción curativa `healing_potion` | 50 |
| Antídoto `antidote` | 50 |
| Amuleto de guarda `ward_charm` | 125 |
| Cuentas de oración `prayer_beads` | 125 |
| Espada de hierro `iron_sword` | 150 |
| Escudo reforzado `reinforced_shield` | 150 |
| Arco encantado `enchanted_bow` | 200 |
| Anillo arcano `arcane_ring` | 200 |

## Mercaderes

### `shop_oda` — La carreta de Oda

| | |
|---|---|
| **Dónde** | `c1_oda`, solo por el camino de la rueda |
| **Quién** | Oda y su burro Alcalde. Pícara; miente mal cuando importa |
| **Facción** | Ninguna. Trabaja para quien paga |
| **Se presenta** | Peleándose con una rueda |
| **Género** | 1 poción, 1 antídoto, 1 amuleto de guarda |
| **Condición** | Si se elige `help`, la poción es gratis y no hay otra |
| **Reputación** | `oda_friend`: en el Acto I ofrece primero. `oda_lied`: sube nada, pero no regala |
| **Consecuencia** | En el Interludio confiesa quién le encargó los plomos; antes, si es amiga |
| **Vende con** | «Precio de camino: el que pone el que tiene la rueda entera.» |

### `shop_garran` — El mercado de noche

| | |
|---|---|
| **Dónde** | `c1_market`; luego `market` |
| **Quién** | Garrán, Maestra del mercado |
| **Facción** | Mercado |
| **Se presenta** | En la tapia (`c1_ridge_lost`), en la plaza (`c1_square`) o en el puesto |
| **Género base** | 2 pociones, 1 antídoto, 1 escudo reforzado |
| **Con `market_saved`** | Además: espada de hierro, cuentas de oración |
| **Tras `streets_lost`** | En `market`, 3 cartas en vez de 5 |
| **Reputación** | No hay descuentos. La confianza de Garrán es abrir |
| **Vende con** | «Eso corta. Eso no. Eso es para enseñarlo.» |

### `shop_candela` — La cerería

| | |
|---|---|
| **Dónde** | `c1_vigil` |
| **Quién** | Candela Urz |
| **Facción** | La Vela |
| **Género** | 2 antídotos («para la fiebre de abajo») |
| **Condición** | Cerrada con `vela_refused` y con `candela_gone` |
| **Intercambio** | Con `promise` entrega un amuleto de guarda. No lo cobra; lo apunta |
| **Tras la cripta** **[falta]** | Si se empezó por Cereros (`saved_cereros`), su botica surte el campamento: un antídoto en el Acto I. Con `candela_gone`, la regenta Lope, muy mal |

## Oro del capítulo

| Fuente | Oro | Cuándo |
|---|---|---|
| Monedas del ataúd | 25 | `c1_coffin › open` |
| Bolsa del Fuero | 100 | `c1_offer › take` |
| La galería | 75 / 50 / 0 | completa y costosa / parcial / derrota |
| **Máximo antes de la cripta** | **200** | |
| **Habitual antes de la cripta** | **25–100** | |
| Cripta ganada | 100 (25 × 4) + botín | `crypt` |
| Colecta de las tres calles | 50 | `c1_e4` completa |

- Además se puede revender lo que se lleva: 25 por una poción o un antídoto, 50 por el amuleto de Candela.
- 200 compran, como mucho, un arma de 150 y una poción, a cambio de haber cobrado del Fuero. Por debajo, consumibles.
- Quien pierde la cripta entra en el Acto I con unos 100 de oro menos y, como mucho, 50 de la colecta: nota la derrota y no queda fuera de juego.
- Objetos gratis en una sola partida: como mucho, cuatro pociones o tres antídotos, y un amuleto; nunca todo a la vez. La tabla por ruta está en [progresión](../progression/progression.md).

## Campamentos

### `camp_posta` — La Posta Vieja (`c1_lead`)
- **Conversación:** presentaciones; el plomo.
- **Recuperación:** ninguna; nadie está herido.
- **Información:** los cuatro plomos son iguales.
- **Decisión:** enseñar o guardar.
- **Imprevisto:** por la mañana las fichas están tibias.

### `camp_vispera` — La olla (`c1_eve`)
- **Conversación:** roces pendientes (`lead_hidden`), la cuenta de Eldric, la broma de la silla.
- **Recuperación:** no cura las heridas de las escenas. `rest` da una poción para abajo **[hay]**.
- **Recursos:** gastar la noche en hablar, dormir o mirar. Solo una.
- **Escenas personales:** `hv_eve`, dieciocho. Con cuatro en la mesa se oyen cuatro.
- **Imprevisto:** visita de Noa, si procede.
- **Decisión:** el plan.

### `camp_guardia` — La primera guardia (`night_watch`)
- La existente. Curación completa, intercambio de objetos y clase **[hay]**.
- **Imprevisto:** los leones o el carro.

## Quién está en cada campamento

| | `c1_lead` | `c1_eve` | `night_watch` |
|---|---|---|---|
| Héroes | 4 | 4 | 4 |
| Tiso y Migas | — | con `migas_alive` | — |
| Noa | — | con `noa_safe` y `lot_known` | — |
