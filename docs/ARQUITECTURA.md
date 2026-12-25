# Arquitectura

## Monorepo (pnpm, `node-linker=hoisted`)

| Paquete | Responsabilidad | Depende de |
|---|---|---|
| `packages/game-core` | Simulación pura en TypeScript: reglas, mapa, A\*, línea de visión, dados, estados, IA de utilidad, bot, censura de información y protocolo. No usa DOM ni red. | nada |
| `apps/game-server` | Sala Colyseus autoritativa: lobby, propiedad de héroes, comandos, reconexión. En producción también sirve el cliente compilado (Express estático). | game-core, Colyseus 0.18 |
| `apps/web` | Cliente Angular 22 standalone, sin zone.js (signals y OnPush). Tablero en Three.js, bandeja de dados con Rapier, audio sintetizado en WebAudio. | game-core (código fuente vía `paths`), Three, Rapier, Colyseus SDK |
| `e2e` | Playwright contra el servidor real. | game-core (bot) |

## Simulación determinista

- La función central es pura: `applyCommand(state, playerId, command, { debug })`. Devuelve `{ state, events }` y nunca modifica el estado de entrada.
- El azar sale de un RNG inyectable con estado: `rngState` vive dentro de `GameState`. Con la misma semilla y los mismos comandos, la partida es idéntica.
- El contenido son datos: héroes, enemigos, habilidades, objetos, dados y el mapa están en `content/*.ts`. Al cargar el mapa se comprueba que todas las áreas son alcanzables.
- `pnpm simulate` y las pruebas ejecutan partidas enteras sin navegador.

## Autoridad y protocolo

```
cliente ──'cmd' {id, command}──▶ servidor ── applyCommand() ── estado canónico
        ◀─'update' {revision, events, snapshot, cmdId, by}──  (redactado por cliente)
        ◀─'rejected' {cmdId, error} | 'duplicate' | 'notice'
        ◀─'welcome' {you, lobby, snapshot} (al unirse o reconectar)
        ◀─'lobby' (estado de sala)            'ping' / 'pong' (latencia)
```

- **Validación en el servidor:**
  - **Propiedad.** Cada comando se comprueba contra `lobby.claims`: solo el dueño mueve su héroe.
  - **Escenario.** El anfitrión lo elige en la sala (`lobby` `{action:'map', mapId}`). El servidor solo acepta mapas registrados y solo antes de empezar.
  - **Duplicados.** Los ids de comando ya vistos se ignoran (`duplicate`).
  - **Revisiones.** Cada update lleva una `revision` monótona.
  - **Fase.** Los comandos fuera de fase o inválidos se rechazan con el motivo en español.
- **Censura (`redactState`).** Al cliente no llegan:
  - la semilla ni el estado del RNG;
  - las trampas no detectadas;
  - el contenido de los contenedores cerrados;
  - los enemigos fuera de visión;
  - la traza de la IA, salvo con depuración activada.
- **Dados.** El servidor tira con el RNG y envía las caras resultantes en el evento `attack`. El cliente simula en Rapier un lanzamiento creíble y rota cada dado con la simetría del cubo que pone la cara recibida hacia arriba (`dice-orient.ts`). Un fallo de la física nunca cambia el resultado. Pruebas: `dice-orient.spec.ts` y `dice-physics.spec.ts`.
- **Reconexión.** Ventana de 120 s (`AOTH_RECONNECT_SECONDS`). El cliente guarda el `reconnectionToken` en `sessionStorage`; tras recargar, *Continuar partida* recupera el asiento y recibe una instantánea completa.
- **Modo local.** `SessionService` aplica `applyCommand` en el navegador, con la misma censura y el mismo formato de eventos. La interfaz no distingue entre modos. Guardado en `localStorage`.
- **Campaña.** La única campaña es el libro (`game-core/campaign-book.ts`, local). Cada misión crea la mazmorra con `createGame({ party })`: clase, cartas y equipo de cada héroe. El juego épico usa la misma vía. La campaña lineal del Hito 02 (`campaign.ts`, fase `camp`, comando `upgrade`, almacén SQLite y `LobbyState.mode`/`campaignId`) se retiró (REGLAMENTO §20.7). Las salas en línea juegan la mazmorra suelta.
- **Idiomas (Hito 02).** El motor y el servidor no eligen idioma: cada línea de la crónica (`LogEntry.msg`), cada rechazo (`CommandResult.errorMsg`, mensaje `rejected`) y cada aviso (`notice`) viaja como `{key, args}`, con referencias a contenido (`{ref: 'unit:kael'}`) en lugar de nombres. Cada cliente lo traduce con `renderMsg`/`contentText` de `game-core/src/i18n.ts`, y el inglés del contenido está en `content/en.ts`. El texto en español (`text`, `error`) se conserva para guardados antiguos y registros.

## Superficies y alturas

Una casilla puede tener varias superficies, y `Cell.z` dice en cuál se está: 0 es el suelo, 1 el tablero de un puente o el techo de una gruta, y desde 2 las plantas de `MapDef.upper`. Sin `z` se entiende 0, así que los mapas y las partidas anteriores no cambian. Rutas, alcance, visión, cobertura, IA y ocupación usan `reachKey(cell)`, que distingue las superficies. El modelo completo y los sucesos que lo modifican están en [ASEDIO-TORRE-CELESTIAL.md](ASEDIO-TORRE-CELESTIAL.md).

## Cliente

- **`core/`**
  - `session.ts`: conexión, comandos y modo local.
  - `settings.ts`: opciones persistentes.
  - `audio.ts`: síntesis WebAudio con tres buses.
  - `i18n.ts`: textos de interfaz en español e inglés (`t`), contenido (`tc`) y mensajes del motor (`tm`), todos según la señal `lang`.
  - `portraits.ts`: retratos renderizados de las miniaturas reales.
  - `env.ts`: constante `DEV` definida en la compilación.
- **`render/`**
  - `board.ts`: escena, niebla por instancia, recorte de muros según la cámara, overlays, cámara isométrica con rotación de 90°, picking.
  - `art/`: texturas procedurales, materiales, miniaturas con esqueleto y animaciones procedurales, props, atmósfera.
  - `effects.ts`: partículas, proyectiles y textos flotantes, con un **pool fijo de luces** para no recompilar shaders.
  - `dice-*.ts`: la bandeja de dados.
- **`game/presenter.ts`.** Cola secuencial de updates: cada evento se traduce en animación, VFX, sonido y log. La lógica de reglas nunca vive aquí.
- **`ui/`.** Menú, lobby, HUD (`game.html`), paneles de opciones y ayuda, iconos SVG originales.

## Controles de desarrollo

- **Cliente.** El panel de depuración y el gancho `window.__aoth` solo existen si `DEV` es verdadero. `DEV` lo define `angular.json`: `false` en producción, `true` en desarrollo.
- **Servidor.** Los comandos `debug` se rechazan salvo que el proceso tenga `AOTH_DEBUG=1`, que solo activan `pnpm dev` y las pruebas. El cliente **no puede** activarlos.
- **Editor de mazmorras.** `ui/editor.ts` se carga bajo demanda desde `app.ts` con un `import()` protegido por la constante de compilación `AOTH_DEV`. Va directamente ahí y no a través de `DEV`, porque esbuild no pliega constantes entre módulos. En producción esbuild elimina la rama, así que no se genera el chunk. El borrador se juega con el id `editor_draft` (`registerMap`), y la sesión no lo guarda.
- **Bundle de producción.** El gancho `__aoth` no aparece. Sí quedan como código muerto las cadenas de la plantilla del panel, que no se renderizan nunca.

## Puntos de extensión

- **Nueva mazmorra:** un `MapDef` nuevo en `content/` y su registro en `getMap`. El validador de conectividad la comprueba sola.
- **Nombre propio de un enemigo en una misión:** `MapDef.names`, por tipo de figura ([nombres disponibles](narrative/bestiary/nombres-descent2e.md)). En un capítulo de un libro, `CHAPTERS` en `content/chapters.ts`: manda sobre el mapa y cambia también los textos del tablero.
- **Nuevos héroes, enemigos o habilidades:** entradas en `units.ts` y `abilities.ts`. La IA puntúa cualquier habilidad con dados y alcance.
- **Nuevos dados:** `DICE` en `dice.ts`, y `DICE_PROFILES` para probar otro juego de dados sin tocar la campaña ([docs/dados](dados/README.md)). La bandeja dibuja las caras a partir de los símbolos, o usa su modelo si lo tiene.
- **Persistencia:** el servidor guarda en memoria. Para guardar en una base de datos (PostgreSQL, previsto para el hito 02) bastaría con serializar `GameState`, que es JSON puro.
