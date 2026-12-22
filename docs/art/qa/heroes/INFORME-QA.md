# Revisión independiente de los héroes animados

Hubo tres revisiones hechas por agentes distintos del que escribió el código: una del código y dos de la imagen y el juego. Las hicieron modelos, no personas.

| Revisión | Hallazgos | Estado |
|---|---|---|
| Código | 15 | Atendidos en `063cf9e` |
| Imagen y juego, primera | 20, uno de ellos bloqueante | Corregidos en `7149ff9`, salvo los menores de abajo |
| Imagen y juego, segunda | 11 puntos repasados: 5 corregidos, 4 a medias, 2 sin corregir | Tercera corrección, comprobada solo por el autor |

La primera revisión dio **no apto** a Eldric, Maelis, Torvald, Nilo y Runa. El bloqueante era de Nilo: al reaparecer, la cámara se iba al vacío.

## Segunda revisión

| Punto | Veredicto del revisor | Qué se hizo después |
|---|---|---|
| Golpe y reacción a la vez | Corregido: 0-3 ms en los cinco héroes medidos | — |
| Báculos desviados | A medias: el maleficio doble salía 23° alto y luego vertical | Los dos disparos apuntan ya a 4° y 9° |
| Origen del proyectil | Corregido: sale de la punta | — |
| Efectos con borde duro | A medias: quedan anillos de suelo marcados | Sin cambios |
| Maelis, costados del vestido | **No corregido** | **Pendiente**: es de la malla |
| Eldric, túnica | A medias: se abre por detrás al correr | **Pendiente**: es de la malla |
| Runa, restos de peana | Corregido | — |
| Torvald, pies hundidos | **No corregido**: 13 cm bajo el suelo | Corregido: los clips imponían la longitud de hueso de la biblioteca |
| Sylra y Liss, capa | A medias: quedan esquirlas al disparar | **Pendiente**: es de la malla |
| Arma del caído | Corregido | — |
| Efectos quemados | Corregido | — |

La corrección de Torvald alcanza a todos los héroes: cada uno conserva ahora sus proporciones. También arregló el calzado de Eldric e Ismere, que parecía roto.

## Tras unir `main`

Las figuras se montaron de nuevo con las mallas de `main`. Lo que sigue lo comprobó el autor, no un revisor independiente:

- Eldric corre con la túnica cerrada, y él, Torvald e Ismere tienen las manos limpias.
- Maelis tiene cerrados los costados del vestido. Los restos de dedos junto a la cadera desaparecieron después: el puño se cerraba antes de separar el brazo de la falda. La corrección vale para todos.
- Sylra conserva algo de capa abierta al disparar.

## Pendiente antes de unir `main`

- **Malla:** Maelis, Eldric, Sylra y Liss, como arriba. Jirones de piel junto a las manos de Eldric, Torvald e Ismere. Esquirlas en la capa de Kael e Ingrith y en el abrigo de Aldous y Orsen. La rama `feature/heroe-enano` trae modelos rehechos y otro reparto entre brazo y tronco. Conviene montar esas figuras después de unir las ramas.
- **Movimiento:** la espada roza el escudo en el tajo, el hacha toca el suelo en dos golpes, Nilo conserva las dos dagas al lanzar una y la falda de Vesna se abre mucho en el latigazo.
- **Caídos:** parte de la ropa queda bajo el suelo.

## Sin revisar

- Los caídos de diez héroes y el andar de todos menos Eldric.
- Las calidades alta y baja en la segunda revisión, que se hizo entera en el laboratorio.
- La tercera corrección no ha pasado por un revisor independiente.
