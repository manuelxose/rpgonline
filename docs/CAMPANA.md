# El libro de campaña

La campaña se juega dentro de un libro de cuero que está sobre la mesa. Se abre, se leen sus páginas, se elige camino en el mapa, se baja a la mazmorra y se vuelve al libro con lo que haya pasado.

Las reglas están en [REGLAMENTO.md](REGLAMENTO.md) §20 y las misiones en [MISIONES.md](MISIONES.md) §4. Los textos de la historia son borradores.

## 1. Las cuatro capas

| Capa | Dónde | Qué hace |
|---|---|---|
| **Datos** | `packages/game-core/src/content/ashes-book.ts` | Regiones, lugares, rutas, escenas, decisiones, incidentes, eventos. Solo datos. |
| **Capítulo I** | `packages/game-core/src/content/ashes-chapter-1.ts` | Escenas del Capítulo I. **Generado** desde [`docs/narrative`](narrative/README.md) con `node tools/check-narrative.mjs --write`; el texto se cambia allí. |
| **Reglas** | `packages/game-core/src/campaign-book.ts` | `bookStep(book, progress, action, rev)`: función pura que devuelve el estado siguiente o lanza un error. |
| **Servicio** | `apps/web/src/app/core/campaign.ts` | El único sitio que llama a `bookStep`, guarda y convierte una mazmorra terminada en un resultado. |
| **Presentación** | `apps/web/src/app/ui/book/` | El objeto, las páginas, el mapa, la narración y el sonido. No decide nada. |

Dentro de `ui/book/`:

| Archivo | Contenido |
|---|---|
| `book.ts` | El libro físico: tapa, lomo, cantos, hoja que gira, cintas, esquinas y teclado. |
| `desk.ts` | Qué página está abierta. Estado de este lector; nunca cambia la campaña. |
| `spread.ts` | La doble página: elige la composición según el tipo. |
| `scene-page.ts` | Narración, diálogos y decisiones, con cinco composiciones: `plate`, `panorama`, `chapter`, `encounter`, `dialogue`. |
| `map-page.ts`, `world.ts`, `inspector.ts` | Mapa con sus capas, ficha de rutas y mapa a pantalla completa. |
| `rest-page.ts` | Campamento y mercado. |
| `chronicle-page.ts` | Crónica y relectura. |
| `geometry.ts` | Trazado de caminos y posición de la expedición. |

## 2. Estado compartido y estado del lector

- **Compartido** (`BookProgress`, JSON plano): fase, ruta, resultados, decisiones, grupo, bolsa, lugares conocidos, diario. Solo cambia con `bookStep`.
- **Del lector** (`Desk`): página abierta, zoom del mapa, párrafo por el que va, volumen. No se guarda y no pasa por las reglas.

Por eso consultar el diario, el mapa o una página antigua no puede deshacer nada.

**Revisión.** Cada paso aumenta `rev`. El cliente envía la revisión de la página que estaba mirando; si ya no es la actual, el paso se rechaza: así una segunda pestaña o un mensaje repetido no avanzan la campaña dos veces. Además, una página recién pasada ignora las órdenes durante 350 ms y una tecla mantenida cuenta una sola vez, para que un doble clic no se salte una página sin leer.

**Guardado.** `localStorage`, clave `aoth.book.v2`. `restoreBook` también lee los libros de la versión anterior (`aoth.book.v1`), que se conservan sin tocar.

- Un libro dañado, o que nombra algo que ya no existe, no se abre a medias: se copia a `aoth.book.damaged`, la mesa lo dice y al abrirlo empieza una campaña nueva. Al cambiar un id de `ashes-book.ts` hay que convertir los libros guardados, o se perderán de vista.
- La mazmorra del libro tiene su propio hueco (`aoth.bookRun.v1`). Jugarla no toca la partida local del menú, ni al revés.
- «Regresar a Brasal» con una mazmorra a medias pide confirmación, porque la abandona.

## 3. De la página a la mazmorra y vuelta

1. «Bajar a la mazmorra» ejecuta `start` con una semilla nueva. La misión queda identificada por `run: { mission, seed }`.
2. `bookGame` crea la partida con el grupo, su equipo y sus heridas.
3. La partida se juega con las reglas normales. Salir a medias no decide nada: el libro ofrece «Volver a la mazmorra».
4. Al terminar, `missionReport` lee el `GameState` final. `resolve` solo lo acepta si coinciden la semilla, el mapa y los héroes, y entonces borra `run`. El mismo informe no puede entrar dos veces.

No hay botones de ganar o perder. Una misión sin `mapId` se muestra como **pendiente** y no se puede resolver. `window.__aothBook.simulate('heroes' | 'hollow')` existe solo en desarrollo: no está en el paquete de producción.

## 4. Multijugador: estrategia, sin conectar todavía

Hoy la autoridad es el navegador. El libro **no se comparte en línea**. Está preparado para ello así:

- el servidor guardará `BookProgress` y ejecutará el mismo `bookStep`;
- el cliente enviará `{ action, rev }` y recibirá el estado nuevo;
- `rev` ya rechaza los pasos que llegan tarde;
- la partida en línea ya la resuelve el servidor, que puede llamar a `missionReport` sin fiarse del cliente.

Falta: la sala de campaña en Colyseus, quién puede decidir (anfitrión o votación), la persistencia en el servidor y el aviso de «otro jugador ha pasado la página».

## Biblioteca de Saradyn

En la cubierta se elige entre Las Cenizas, el preludio y el Acto I. Cada volumen conserva su propia crónica, grupo y partida táctica local. Las Cenizas mantiene las claves de guardado originales. Los otros dos volúmenes añaden su identificador a cada clave. Se pueden abrir en cualquier orden.

El guion de `packages/game-core/src/content/blood-books.ts` adapta las páginas aportadas. Arrizon, la pluma que recupera recuerdos y las pruebas del heredero enlazan la historia de los Farrow y los Cathori con el grupo de ASHES.

- **La decimotercera vigilia** empieza con la llegada de los héroes a la barrera de poniente. La primera misión es el Paso del Cuervo. Al regreso, Arrizon les enseña a entrar en el recuerdo de Yitharn. La casa Cathori y Tamilir pueden investigarse en cualquier orden. El cáliz reúne las dos historias. Salvar al escriba da acceso a un testimonio adicional.
- **Herederos de Sangre** empieza con la caravana. Rellegar y el acólito preceden a «De entre los restos». «De entre los restos» (`wreckage`) es una emboscada con un carruaje vacío de cebo y la persecución de Lady Eliza bajo la colina; reglas y arte en [RESTOS.md](art/RESTOS.md). El retrato de Ketyana abre Kethiri, y la torre y el archivo abren Saradyn. Tocar la campana permite viajar en barca al embarcadero del acólito. El desenlace en la capital queda para otro libro.

La carta `valley.webp` comparte posiciones entre los dos tomos. Al terminar el preludio, el botón de continuación abre el Acto I. Una campaña nueva hereda las clases elegidas y empieza con el equipo inicial. Si hay una partida del Acto I, se conserva. Las Cenizas sigue siendo independiente.

En el Acto I se recorre primero Rellegar y luego la isleta del acólito. Rellegar son dos misiones seguidas: el valle (`rellegar_ford`) y los archivos que hay debajo (`rellegar_archives`). Los desenlaces `key`, `splig`, `canal` y `forced` del valle deciden cómo empiezan los archivos; estos terminan en `preserved`, `ruined` o `buried`, y las derrotas también tienen página. Lord Merick Farrow escribe después una carta (`merick_letter`) y puede aparecer en el campamento. Guía de los mapas y de su estilo: [RELLEGAR.md](art/RELLEGAR.md). `content/raven-islets.ts` proporciona los mismos trazados y suelos al Paso del Cuervo y a las misiones de `content/saradyn.ts`. El acólito usa la isleta del agua colgante; Rellegar tiene mapas propios. Los cambios tácticos se limitan a señales, accesos, piedras de paso y rejas. El renderizador usa `MapDef.environment` para el exterior y `MapDef.underground` para los subterráneos. Un combate guardado en un tablero provisional empieza de nuevo en el exterior al entrar en esa misión. Se conserva la crónica.

Tras Kethiri viene **La liturgia carmesí** (`crimson_liturgy`), bajo la ermita de la ribera; la torre y el archivo se abren al resolverla. El libro cuenta cada desenlace: Ivenna callada a tiempo, el cáliz rebosado (un pozo turbio y un punto menos de vida), el rito cumplido (los muertos vuelven y ella visita el campamento) o la compañía caída. Las alianzas devueltas dan 60 de oro. El Cáliz de Ivenna se entrega una sola vez, a quien gane. Reglas, arte y pruebas en [LITURGIA-CARMESI.md](art/LITURGIA-CARMESI.md).

**El cruce de Caladen** se abre también tras la Liturgia y hay que resolverlo antes de Saradyn. Son dos misiones seguidas: la aldea en llamas (`cruce_1`) y el puente (`cruce_2`). A quien se saca del fuego defiende luego el puente. El libro cuenta si salieron todos y, si se pierde, quién pasó: el barón Zachareth le da 1 PX más al Hueco. Reglas, arte y pruebas en [PLAN.md](art/cruce/PLAN.md).

**Saradyn en llamas** (`saradyn_monastery`) cierra *Herederos de Sangre*: los monjes esconden a Tyrus y a Helena bajo capuchas iguales, Alric hunde las salas a su paso y la puerta roja pide una llave y a Eliza vencida. El libro cuenta quién salió, quién se llevó al niño y si descubrieron a Helena. Un párrafo puede depender de cómo acabó una misión, y al releer la página dice lo mismo. Reglas, arte y premios en [PLANO.md](art/saradyn/PLANO.md).

Las cubiertas y las aperturas de Arrizon y Anochecer tienen ilustraciones propias. Otros encuentros reutilizan parte del arte y los tableros existentes. Las voces grabadas de Las Cenizas corresponden solo a su guion.

## 5. Añadir contenido

Las Cenizas se define en `ashes-book.ts` y los dos volúmenes de Saradyn en `blood-books.ts`. Las pruebas recorren los libros desde el prólogo hasta el cierre.

- **Escena:** entrada en `scenes` con `title`, `layout`, `art` y `beats`. Con `next` sigue en otra escena.
- **Decisión:** `choices`. Cada una puede tener `when` (si no se cumple, se ve cerrada), `outcome`, `effects` y `next`.
- **Atajo:** quita encuentros al azar, nunca una escena escrita para esa ruta.
- **Consecuencias:** objeto, herida, oro, experiencia, marca, persona conocida, lugar descubierto, desvío, atajo o cambio en el mundo.
- **Voz:** la narración se dirige en `ashes-narration.ts` y se graba con `art/scripts/narration_build.py`; ver [NARRACION.md](NARRACION.md). El texto sigue a la voz y se puede ocultar.
- **Ambiente:** `ambience`, sintetizado en `core/audio.ts`.
- **Ruta:** `routes`, con puntos de paso en coordenadas 0–1 sobre el mapa. Con `when` queda oculta hasta que se descubre.
- **Mazmorra nueva:** crear el mapa, registrarlo y poner su `mapId` en el lugar. Deja de estar pendiente.
- **Misión por tramos:** cada mapa nombra el siguiente en `mission.next`, con su arrastre. Solo el primer mapa va en el lugar, como el Bosque (`cart_road` → `hollow_tree`).

El botín encontrado en la mazmorra se convierte en oro al terminar la misión, salvo las cartas de mercado que dé un cofre, que son del grupo (catálogo, bolsas y reliquias en [OBJETOS.md](OBJETOS.md)). En el mercado, Garrán saca una carta por héroe más una del mazo del acto; se compra con el oro común, se revende a mitad de precio (el equipo de clase por 25) y se equipa en el campamento o en el mercado. Si se perdieron las tres calles, en el Acto I saca tres cartas.
Una escena puede tener además su mercader (`Scene.shop`, con las existencias de `CampaignBook.shops`): se abre desde su página cuando ya se ha decidido, vende hasta agotar y no repone.
Cada misión da 1 XP a todos los héroes y al Hueco, más el premio del ganador que fija MISIONES §6: oro por héroe, XP extra o una reliquia. La reliquia de los héroes va a la mochila más ligera y no se vende; la del Hueco la lleva un heraldo en las misiones siguientes (más Vida, un dado de ataque o de defensa, o Velocidad). Con su XP el Hueco compra Presagios de campaña (nivel = coste; el nivel 2 pide dos del 1 de su tipo, el 3 tres de su tipo; los universales no piden nada) y los baraja en su mazo en lugar de básicos del mismo tipo, que sigue en 15 cartas. Ahorra para la mejor carta que puede comprar. El campamento muestra su XP, sus Presagios y sus reliquias.
Al resolver el Interludio empieza el Acto II: los monstruos de las misiones siguientes usan sus segundos valores (REGLAMENTO §15), y la primera visita al mercado saca todo lo que queda del Acto I. Desde la siguiente, Garrán solo vende el mazo del Acto II. El guardado del libro (`aoth.book.v2`) ya contiene todo lo que pide §20.7: XP, oro, clases, cartas, equipo, reliquias, el mazo del Hueco, los ganadores y la misión actual.

## 6. Dirección de arte

**Idea.** Un libro que alguien ha llevado encima años. Todo lo que se ve es papel, tinta, cuero, latón o pintura.

| Elemento | Regla |
|---|---|
| **Pintura** | Óleo oscuro, luz de brasa contra gris frío. Nada de vectores ni de degradados haciendo de ilustración. |
| **Mapa** | Lo no explorado es grabado a tinta; lo explorado es pintura. La niebla se levanta al descubrir. Sin texto en la imagen: los nombres son tiras de papel. |
| **Papel** | Crema tostado, `#42200d` para el texto, `#8a3218` para rótulos, `#7a1f14` para lo que se decide. |
| **Letra** | Cinzel en títulos y órdenes; Palatino en la lectura. |
| **Órdenes** | Tiras de papel o sellos de lacre. Enlaces en cursiva subrayada para lo secundario. Sin iconos de aplicación ni emojis. |
| **Movimiento** | La tapa gira sobre el lomo, la hoja sobre el centro y la expedición camina. Con movimiento reducido, todo aparece directamente. |
| **Composición** | Cada tipo de página tiene la suya. La pintura llega al borde del papel; el texto no pisa las caras. |

### Recursos

1. `art/campaign/prompts.json`: estilo común y un texto por imagen.
2. `node art/scripts/campaign-art.mjs [ids]`: pinta los originales en `art/campaign/source/` con Codex, o con la API de imagen (de pago) si existe la variable `OPENAI_API_KEY`. La carpeta ocupa unos 180 MB y **no está en git**: conviene guardar copia.
3. `python art/scripts/campaign_assets.py`: recorta, calibra, reduce y escribe `apps/web/public/assets/campaign/` y `art/manifests/campaign.json` (uso, tamaño, procedencia, estado, variantes y derechos).
4. `python art/scripts/validate_assets.py`: comprueba todo y regenera `art/manifests/assets.json`.

Las imágenes sin pintar se declaran en `UNPAINTED` (`desk.ts`); la página usa entonces la ilustración de su escena. Hoy la lista está vacía: no falta ninguna.

## 7. Pruebas

| Orden | Qué prueba |
|---|---|
| `pnpm --filter @aoth/game-core test` | Reglas del libro. El bot juega las tres mazmorras reales desde el libro. Los actos posteriores usan resultados **simulados**. |
| `npx playwright test e2e/book.spec.ts` | Cripta **jugada entera** desde el libro, con salida a medias y recargas. Decisiones, diario, retirada ante el Bosque (cripta **simulada**), libro antiguo, libro dañado, partida local intacta, doble clic, teclado sin ratón. |
| `node art/scripts/campaign-capture.mjs <carpeta>` | 27 capturas del recorrido, con resultados **simulados**. `SIZE=1366x768` cambia el tamaño. |
