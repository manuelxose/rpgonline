# Decisiones con varios jugadores

## Qué hay y qué falta

| Regla | Estado |
|---|---|
| Cuatro héroes por campaña; un jugador puede llevar varios | **[hay]** |
| El libro avanza con `bookStep`; `rev` rechaza un paso atrasado | **[hay]** |
| El libro lo lleva un navegador; los demás no votan en él | **[hay]**, y es la limitación principal |
| El servidor ejecuta `bookStep` y reparte el resultado | **[falta]**, ya previsto en `CAMPANA.md` |
| Votación, recuento, desempate y plazo | **[falta]** |
| Líneas según la composición del grupo | **[falta]** |
| Registro de quién votó qué | **[falta]** |

**Mientras tanto:** la mesa decide de viva voz y pulsa quien lleva el libro. Todas las elecciones del capítulo funcionan así.

## Tipos de decisión

| Tipo | Quién vota | Ejemplo | Regla |
|---|---|---|---|
| **Individual** | El dueño del héroe | Qué cuenta en `hv_eve` | Solo afecta a su héroe |
| **De grupo** | Un voto por jugador | `c1_fork`, `c1_migas` | Mayoría simple |
| **Mayor** | Un voto por jugador | `c1_plan` | Mayoría cualificada: más de la mitad de los jugadores presentes |
| **Sobre un héroe** | Grupo + dueño | Sentar a un héroe en el Final | Mayoría **y** consentimiento del dueño |
| **Irreversible** | Grupo | `c1_tower › cut` | Como la de grupo, con una confirmación que dice qué se pierde |

Se vota por jugador, no por héroe: quien lleva dos héroes no vale el doble. En solitario no hay votación.

## Cómo se vota

1. La página muestra las opciones y, debajo, el retrato de quien se inclina por cada una. Se puede cambiar hasta el cierre.
2. Plazo de 45 segundos desde el primer voto. Se puede desactivar; con amigos por voz, estorba.
3. Quien no vota se abstiene. No bloquea.
4. Al cerrar, todas las pantallas pasan página a la vez.

## Empates y bloqueos

1. **Empate simple:** segunda vuelta de 20 segundos solo entre las empatadas.
2. **Si persiste:** decide el **portavoz**, que rota en cada escena con decisión, por orden de asiento. Se sabe de antemano a quién le toca.
3. **Decisión mayor sin mayoría cualificada:** segunda vuelta entre las dos más votadas. Si aún no la hay, se aplica la opción neutra de la escena: en `c1_plan`, `steel`.
4. **Desconexión:** su voto no cuenta y no se espera. Su héroe sigue; lo lleva quien quede o la IA **[falta]**.

## Conflictos de interés

- **Voto en contra:** su héroe dice su línea de `hv_choice`. Se le oye y se sigue adelante. No recibe castigo ni premio.
- **Quién pronuncia una promesa.** En `c1_vigil › promise`, `c1_noa › lie`, `c1_mine_* › promise` y `c1_plan › relief` alguien debe poner la voz. Se ofrece voluntario un jugador; si nadie quiere, habla el portavoz. Se guarda como `speaker` **[falta]**. La deuda es **del grupo**; la voz que devuelva el Hueco, de esa persona.
- **Gastos:** compra cualquiera; por encima de 100 de oro pide el visto bueno de otro jugador **[falta]**.
- **Información individual.** Lo que un héroe sabe por su pasado (Nilo, Kael, Ismere) sale en su línea. Su jugador puede silenciarla antes **[falta]**; el grupo no la pierde, porque ninguna es imprescindible.

## Lo que un jugador solo no puede hacer

- Sentar a un héroe, suyo o ajeno.
- Terminar la campaña ni cambiar de volumen.
- Repetir una misión.
- Expulsar a un personaje no jugador de forma permanente sin votación. Toda opción que retire a alguien es *de grupo* o *mayor*.

Si alguien abandona la partida, la campaña sigue con sus decisiones pasadas intactas.

## Consecuencias compartidas e individuales

| Compartidas | Individuales |
|---|---|
| Banderas, oro, mundo, crónica | Heridas, objetos, XP, clase |
| Deudas (`watch_owed`, `oath_broken`) | La voz que imita el Hueco |
| Relaciones con Brasal | Escenas personales vistas |

## Pruebas de aceptación para la implementación

1. Dos clientes con la misma `rev`: solo entra un paso.
2. Empate 2–2, segunda vuelta 2–2: decide el portavoz correcto, y el siguiente empate le toca al siguiente.
3. Tres opciones con 2–1–1 en decisión mayor de cuatro: hay segunda vuelta.
4. Un jugador se desconecta con el voto puesto: la escena cierra.
5. Una bandera se escribe una sola vez aunque lleguen dos confirmaciones.
