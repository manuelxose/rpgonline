# Dados de ASHES

Hito ASHES-DICE-01, 2026-12-23. Un solo catálogo de dados para el motor, la IA, el servidor y el cliente, con los siete dados de referencia como **perfil experimental** que la campaña no usa.

| Documento | Contenido |
|---|---|
| [DECISIONES](DECISIONES.md) | Qué significa cada dado, diferencias con la referencia, lo decidido y lo que falta aprobar |
| [CONSUMIDORES](CONSUMIDORES.md) | Cada sitio que lee, tira o muestra un dado |
| [BALANCE](BALANCE.md) | Probabilidades exactas y partidas automáticas |
| [ENTREGA](ENTREGA.md) | Evidencias, limitaciones, marcha atrás y veredicto |

## Cómo está hecho

- **Catálogo y reglas**: [dice.ts](../../packages/game-core/src/dice.ts). `DICE` son los seis dados de la campaña; `REFERENCE_DICE`, los siete de referencia. Cada cara tiene un `id` propio aunque repita símbolos. `validateDice()` se ejecuta al cargar el módulo y en las pruebas.
- **Perfiles**: `DICE_PROFILES`. El contenido sigue nombrando dados de ASHES y `diceOf(estado, reserva)` los cambia por los del perfil. Una partida sin `GameState.dice` usa las reglas de la campaña.
- **Azar**: el generador con semilla de la partida (mulberry32), solo en el servidor o en la partida local. `randomInt` escala un número de 32 bits sin usar el resto de la división; el sesgo que queda para un dado es menor de una parte en mil millones.
- **Dibujo**: la bandeja recibe caras ya decididas y gira cada dado para que acaben arriba. Con más de 12 dados, sin WebGL o si se pierde a mitad de tirada, dibuja lo mismo en 2D.
- **Modelos**: [dice.py](../../art/scripts/dice.py) lee la muestra [dados-referencia.json](../../packages/game-core/fixtures/dados-referencia.json) y genera los siete GLB, el `manifest.json` y `art/blender/dice/ashes_dice.blend`. Si falta un modelo se ve el dado pintado.

## Comprobarlo en 4200

```powershell
pnpm dev
```

1. Abre `http://localhost:4200/dev/dice-lab`. Solo existe en desarrollo.
2. Arriba, las 42 caras en 3D con tres luces y al lado las mismas en 2D. Un clic en una cara de la tabla la fuerza en la bandeja.
3. Abajo, compón una reserva y pulsa **Tirar**. **Repetir el primer dado** vuelve a lanzar solo ese. **Vista 2D** y **Perder WebGL** enseñan la alternativa.
4. **Simular 60.000 tiradas** se compara con la probabilidad exacta de encima.
5. **Jugar una partida con estas reglas** abre el juego real con el perfil elegido, en una ranura propia (`aoth.diceLab.v1`).

En multijugador, el perfil solo se activa en un servidor de desarrollo:

```powershell
$env:AOTH_DICE='reference-2026-12-22'; pnpm dev
```

## Capturas

- Estudio de Blender: [las 42 caras](../art/dados/hoja-42-caras.jpg), [con antorcha](../art/dados/familia-antorcha.jpg), [en sombra fría](../art/dados/familia-sombra-fria.jpg).
- En el navegador: [las 42 caras con tres luces](../art/dados/juego-hoja-tres-luces.jpg), [las seis caras forzadas en la bandeja](../art/dados/juego-bandeja-6-caras.jpg), [tirada en partida](../art/dados/juego-tirada.jpg), [desglose](../art/dados/juego-desglose.jpg), [prueba de atributo](../art/dados/juego-prueba.jpg), [vista 2D con 13 dados](../art/dados/juego-vista-2d.jpg).

## Rehacer los modelos

```powershell
pnpm blender art/scripts/dice.py
```

Con `--only azul,gris` hace un borrador de esos dados y deja los renders en `test-results/dice`.
