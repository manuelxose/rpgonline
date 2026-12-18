# Ashes of the Hollow — Hito 01: La Cripta de las Cenizas

Dungeon crawler táctico cooperativo (de 1 a 4 jugadores) en el navegador. Se juega sobre un tablero isométrico de fantasía oscura y usa dados físicos animados.

- **Servidor:** autoritativo, con Node y Colyseus.
- **Cliente:** Angular y Three.js (WebGL2).
- **Física de dados:** Rapier, solo como animación; los resultados los decide el servidor.

Funciona en local, sin servicios de pago, claves de API ni recursos remotos.

## Requisitos

- Windows, macOS o Linux con **Node.js 22 o superior**. Probado con Node 24.18.
- **pnpm 10.** `START-GAME.bat` lo instala si falta.
- Un navegador con WebGL2: Chrome, Edge o Firefox recientes.

## Jugar (forma rápida, Windows)

Doble clic en **`START-GAME.bat`**. La primera vez instala las dependencias y compila el cliente. Después arranca el servidor y abre **http://localhost:2567**.

## Comandos

```powershell
pnpm install          # dependencias del monorepo
pnpm dev              # desarrollo: servidor de juego (2567, depuración activa) + cliente Angular (4200)
pnpm test             # pruebas unitarias e integración (game-core, servidor, dados)
pnpm test:e2e         # Playwright: 4 navegadores contra el servidor real + partida completa
pnpm build            # compila todo (cliente de producción en apps/web/dist)
pnpm start            # servidor de producción: sirve el cliente compilado y las salas en el puerto 2567
pnpm simulate         # juega partidas completas con el bot heurístico (balance)
```

- **Desarrollo:** abre http://localhost:4200. El cliente se conecta solo al servidor de juego en el puerto 2567 del mismo equipo.
- **Producción** (`pnpm build` y después `pnpm start`): todo se sirve en http://localhost:2567.

`pnpm test:e2e` usa el Chrome instalado en el equipo. Para usar Edge, pon `PW_CHANNEL=msedge`.

## Multijugador

1. El anfitrión pulsa **Crear sala** y escribe su apodo. Aparece un **código de 5 letras** y un botón para **copiar el enlace de invitación** (`http://…/?sala=CÓDIGO`).
2. Los demás pulsan **Unirse a sala** y escriben el código, o abren directamente el enlace.
3. Cada jugador elige su héroe. El anfitrión puede asignar héroes, y los que nadie elija los controla el anfitrión.
4. Todos pulsan **Listo** y el anfitrión pulsa **Comenzar**.
5. **Reconexión.** Si se cierra o recarga la pestaña, **Continuar partida** devuelve al jugador a la sala durante 2 minutos, con su héroe y el estado completo.

### Jugar en red local (LAN)

1. Arranca el juego en un equipo con `START-GAME.bat` o `pnpm start`. La consola muestra las IP de la red local, por ejemplo `LAN: 192.168.1.55:2567`.
2. En los demás equipos de la misma red, abre `http://192.168.1.55:2567` (la IP que se haya mostrado) y únete con el código.
3. Si no conecta, permite Node.js en el **Firewall de Windows** para redes privadas, o abre el puerto TCP 2567.
4. En desarrollo (`pnpm dev`), los demás equipos usan `http://IP:4200`, y el puerto 2567 también debe estar accesible.

No hay despliegue público: el servidor solo escucha en tu equipo y en tu red local.

## Modo local

**Nueva partida** juega en solitario, controlando a los cuatro héroes. Usa exactamente la misma simulación que el servidor (`packages/game-core`). La partida se guarda en el navegador, y **Continuar partida** la retoma.

## Campaña

**Nueva campaña** (local) o **Campaña** en el lobby (en línea, lo elige el anfitrión): tres mazmorras seguidas, con campamento entre ellas, subida de nivel y una mejora de habilidad por héroe. Reglas en [docs/GDD.md](docs/GDD.md) §10.

En línea, el servidor guarda cada campaña en `apps/game-server/data/aoth.sqlite` (la ruta se cambia con `AOTH_DB`). Tras reiniciarlo, el anfitrión crea una sala, elige **Campaña** y pulsa **Continuar** con el código de campaña (aparece en el menú de pausa y el navegador lo recuerda).

## Editor de mazmorras (solo desarrollo)

Con `pnpm dev`, el menú principal muestra **Editor de mazmorras**:
- Carga una mazmorra o una vacía.
- Pinta el terreno y los objetos, y coloca las salidas, los enemigos y los refuerzos.
- Edita las áreas.
- Valida en vivo con las mismas reglas que las pruebas.
- **Probar en el tablero** juega el borrador.

Para añadir la mazmorra exportada al juego:
1. Crea `packages/game-core/src/content/<nombre>.ts` con `export const X_MAP: MapDef = <JSON>`.
2. Regístrala en `MAPS` (`map.ts`) y, si es de campaña, en `CAMPAIGN_MAPS` (`campaign.ts`).
3. Tradúcela en `content/en.ts`.
4. Ejecuta `pnpm test`: `i18n.spec.ts` avisa si falta la traducción y `validate-map.spec.ts` comprueba la mazmorra.

## Idioma y accesibilidad

Español o inglés: por defecto, el del navegador; se cambia en **Opciones**. Allí también está el **modo daltónico** (paleta Okabe–Ito en el tablero).

El tablero se juega solo con teclado:
- `Tab` enfoca el tablero.
- Las flechas mueven el cursor de casilla.
- `Intro` actúa sobre la casilla.
- `Esc` cancela.
- `1`–`6` eligen habilidad.
- `N` cambia de héroe.
- `Espacio` termina la activación.

## Estructura

```
packages/game-core   reglas, contenido, dados, IA, bot, protocolo (TypeScript puro, sin navegador)
apps/game-server     sala Colyseus autoritativa, lobby, reconexión, servidor estático de producción
apps/web             cliente Angular: menú, lobby, HUD, tablero Three.js, bandeja de dados Rapier, audio WebAudio
e2e                  pruebas Playwright (4 contextos de navegador + partida completa)
docs                 documentación (español) y evidencias
tools                lanzador de desarrollo
```

## Documentación

- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md): capas, protocolo, determinismo, autoridad del servidor.
- [docs/GDD.md](docs/GDD.md): reglas, héroes, enemigos, probabilidades de los dados.
- [docs/REGLAMENTO.md](docs/REGLAMENTO.md): reglamento objetivo (todavía no implementado) y plan de los Hitos 03 a 05.
- [docs/MISIONES.md](docs/MISIONES.md): campaña completa: misiones, mapas por celdas, personajes, arte por región y modelado 3D. Los mapas se comprueban con `node tools/check-mission-maps.mjs`.
- [docs/CAMPANA.md](docs/CAMPANA.md): el libro de campaña: arquitectura, estado, dirección de arte, cómo añadir escenas y qué falta.
- [docs/DIRECCION-VISUAL.md](docs/DIRECCION-VISUAL.md): estética, paleta, iluminación, audio.
- [docs/MANIFIESTO-DE-ASSETS.md](docs/MANIFIESTO-DE-ASSETS.md): origen y licencia de cada recurso.
- [docs/PRUEBAS.md](docs/PRUEBAS.md): qué se prueba y resultados reales.
- [docs/RENDIMIENTO.md](docs/RENDIMIENTO.md): mediciones por preset de calidad.
- [docs/LIMITACIONES-Y-HITO-02.md](docs/LIMITACIONES-Y-HITO-02.md): límites conocidos y siguiente hito.
- [docs/INFORME-HITO-01.md](docs/INFORME-HITO-01.md): informe final con la tabla PASS/PARTIAL/BLOCKED.
- [docs/INFORME-HITO-02.md](docs/INFORME-HITO-02.md): informe del Hito 02 (campaña y persistencia).
