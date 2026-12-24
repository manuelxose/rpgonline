# Dados: entrega de ASHES-DICE-01

2026-12-23, fusionado en `main` y sin subir.

**Veredicto: `PARTIAL`.** El combate completo con los siete dados funciona y está demostrado en el navegador, con sus 42 caras en 3D y en 2D. Faltan las piezas de [Lo que falta](#lo-que-falta), y por eso no es `PASS_INTERNAL_SCOPE`. La activación del perfil de referencia en la campaña sigue siendo **NO-GO**: los datos no están verificados y el acto II sale más difícil.

## Qué hay

| Pieza | Dónde |
|---|---|
| Fuente conservada sin tocar | `packages/game-core/fixtures/dados-referencia.json` |
| Catálogo, perfiles, validador, tiradas y probabilidad exacta | `packages/game-core/src/dice.ts` |
| Reglas, presagios, IA y jugador automático | `engine.ts`, `omens.ts`, `ai.ts`, `bot.ts` |
| Servidor | `apps/game-server/src/crypt-room.ts` (`AOTH_DICE`, solo en depuración) |
| Bandeja, modelos, vista 2D y desglose | `apps/web/src/app/render/dice-*.ts`, `ui/die.ts`, `ui/game.*`, `game/presenter.ts` |
| Laboratorio | `ui/dice-lab.ts`, en `/dev/dice-lab`, solo en desarrollo |
| Modelos | `art/scripts/dice.py` → `apps/web/public/assets/models/dice/`, `art/blender/dice/ashes_dice.blend` |
| Capturas | [docs/art/dados](../art/dados) |

## Comprobado

| Comprobación | Resultado |
|---|---|
| Reglas (`packages/game-core`) | 406 de 406. Cinco pruebas largas ajenas a los dados necesitaron 60 s de margen en vez de 5 con el equipo cargado; `main` tarda lo mismo |
| Dados contra la fuente, símbolo a símbolo | 7 dados, 42 caras, 42 `faceId` distintos (`dice.spec`) |
| Probabilidad exacta contra simulación con semilla | Coinciden (`dice.spec` y laboratorio) |
| Ocho partidas de campaña antes y después | Huellas idénticas |
| Cliente (`apps/web`) | 96 de 96, y 0 errores de tipos |
| Servidor (`apps/game-server`) | 10 de 10: una sola tirada para todos, sin aceptar dados del cliente, y una orden repetida no tira otra vez |
| Navegador, dados (`e2e/dice.spec.ts`) | 8 de 8: las 42 caras forzadas, tirada animada, repetición, cancelación, dos dados iguales, modelo ausente, 13 dados, WebGL perdido y sin WebGL, movimiento reducido, partida con recarga y campaña intacta |
| Navegador, pruebas que ya había | `effects`, `hollow`, `accessibility`, `demo` y `playthrough` (partida completa, victoria en 12 rondas) pasan. `multiplayer` (cuatro jugadores, reconexión, victoria y revancha) pasa entera con 90 s de margen; con los 20 s de serie falló dos veces al recargar el jugador 4, porque su tablero tardaba 22 s en montarse con cuatro navegadores 3D y otras sesiones en el mismo equipo. No se ha medido lo mismo en `main` |
| Compilación de producción | Correcta, y sin rastro del laboratorio en el paquete. Los siete GLB sí se copian (8,4 MB), pero una partida de campaña no los pide |
| Equilibrio | [BALANCE](BALANCE.md): tablas exactas de los actos I y II y 480 partidas automáticas |

Para repetirlo:

```powershell
pnpm test
```

```powershell
pnpm exec playwright test e2e/dice.spec.ts
```

```powershell
pnpm --filter @aoth/game-core dice odds
```

## Cambios que también nota la campaña

Solo de presentación. Las reglas, la IA y las partidas guardadas quedan igual: las huellas de ocho partidas coinciden con las de antes.

- La Crónica ya no cuenta el daño mientras los dados ruedan.
- Un dado que cae encima de otro vuelve a rodar.
- El dibujo de la cara ganadora queda derecho.
- El desglose enseña las caras dibujadas y distingue un ✕, la falta de alcance, una defensa que aguanta y un ataque sin ♥.
- Las reservas de ataque y defensa se ven antes de tirar.
- Con más de 12 dados, o sin WebGL, la tirada se dibuja en 2D.

## Revisión artística independiente

La hizo otro agente, solo con las imágenes y los datos: **aprobado con reservas**, 42 de 42 caras correctas.

| Hallazgo | Estado |
|---|---|
| Un dado apilado tapaba la cara de otro | Corregido, con prueba |
| Un reflejo quemaba la estrella del azul-05 | Corregido: barniz más mate en la bandeja |
| Costado rosado del rojo | Mejora con el mismo cambio |
| Escudos del gris poco visibles en sombra fría | Corregido en el modelo: el contraste en la hoja del laboratorio sube de 1,4:1 a 2,7:1 en sombra, y es de 5,1:1 con antorcha |
| El dibujo 2D y el 3D no son idénticos (sí los valores) | Pendiente |
| Esquinas iguales en rojo y verde, que solo distinguen color y veta | Pendiente; el verde no sale en partida |
| Manchas de desgaste en los biseles vistas de cerca | Pendiente; no se nota a tamaño de juego |
| Los dados pueden caer fuera del círculo de runas | Pendiente; ya ocurría |

Los arreglos los he comprobado yo sobre capturas nuevas; el revisor no ha vuelto a mirarlas.

## Después de la entrega: pruebas y levantarse, en la bandeja

Las pruebas de atributo, Levantarse y Reanimar enseñan sus dados en la bandeja, también en la campaña, y un panel dice el resultado: «Superada · 2 ▲ (máximo 2)» o «Vuelve con 3 de vida» ([captura](../art/dados/juego-prueba.jpg)). Se tiran los mismos dados en el mismo orden: las ocho partidas de antes dan la misma huella.

- **Ritmo**: cada prueba añade una tirada. Un aullido puede hacer tirar a los cuatro héroes, uno detrás de otro.
- **Comprobado**: reglas 408 de 408, cliente 97 de 97, servidor 10 de 10, dados en el navegador 9 de 9; `accessibility`, `effects`, `hollow`, `demo`, `playthrough` y `multiplayer` (este con 90 s de margen) pasan.

## Lo que falta

- **Reflujo del Scriptorium**: su dado se narra, pero no se ve en la bandeja. Además, el rojo no tiene cara vacía, así que con el perfil experimental nunca se vuelve a inundar (P6).
- **Textos de cartas y objetos**: siguen diciendo «dado carmesí» en el perfil experimental.
- **Gasto de ✦ automático**, en orden fijo; el jugador no elige (P7).
- **El verde** solo existe en el laboratorio (P4).
- **Geometría**: la posición de cada cara es provisional (`original_provisional_layout`) y no describe ningún dado físico.
- **Sin ejecutar**: el resto de E2E (`book`, `table`, `raven-pass`, `floors`, `editor`, `intro`, `menu`, `narration` y otros), que no comprueban dados ni la Crónica. Tampoco se ha probado en móvil.
- **Manifiesto general de recursos** (`art/manifests/assets.json`): sin regenerar. `validate_assets.py --check` ya falla en `main` por `campaign/who-aldous.sm.webp`, ajeno a este hito. Los dados tienen su propio manifiesto y su prueba.

## Marcha atrás

- El perfil está apagado si nadie lo pide: basta con no usar `AOTH_DICE` ni el laboratorio.
- Para quitarlo todo, revertir los commits de la rama. Ninguna partida de campaña guarda nada nuevo; las del laboratorio viven en `aoth.diceLab.v1`.

## Aprobaciones necesarias

1. Confirmar las 42 caras con los dados físicos y, si importa que coincidan, la posición de cada una (P2).
2. Decidir si el perfil puede llegar a la campaña, porque el REGLAMENTO §0 lo descarta hoy (P1).
3. Revisar el equilibrio del acto II y las pruebas de atributo antes de activarlo (P5, [BALANCE](BALANCE.md)).
4. Decidir el resto de la tabla de [DECISIONES](DECISIONES.md).
