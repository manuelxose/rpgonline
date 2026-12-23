# Dados: equilibrio medido

ASHES-DICE-01, 2026-12-23. Compara las reglas de la campaña (`ashes-1`) con el perfil experimental (`reference-2026-12-22`). Todo sale de [dice-report.ts](../../packages/game-core/src/tools/dice-report.ts):

```powershell
pnpm --filter @aoth/game-core dice odds
```

```powershell
pnpm --filter @aoth/game-core dice play crypt_of_ashes 1 20
```

## Qué se ve

- **El perfil de referencia pega más fuerte en los dos sentidos.** El daño medio sube un 5 % en el acto I y un 10 % en el II para los héroes, y un 10 % y un 13 % para los monstruos. Los monstruos ganan algo más que los héroes.
- **Los fallos no cambian**: 16,7 % en ambos, porque el marfil y el azul tienen una sola cara con ✕.
- **Las pruebas de atributo sí cambian mucho.** Con atributo 2 se pasa del 44 % al 22 %; con 4, del 94 % al 72 %. Es la diferencia mayor y la razón de P5 en [DECISIONES](DECISIONES.md).
- **En partidas completas, el acto II se vuelve más difícil** con los dados de referencia; el acto I no cambia ([partidas](#partidas-automáticas)).
- **La defensa ligera es idéntica** (ceniza y marrón); la media sube de 1,00 a 1,33 ▲ y la pesada de 1,67 a 2,17.

Nada de esto demuestra que el perfil esté equilibrado. Los ataques básicos no incluyen cartas, objetos, reliquias ni alcance, y las partidas las juega un programa.

## Tablas exactas

### Media por dado

| Función | Dado de ASHES | ♥ | alcance | ✦ | ▲ | ✕ | Dado de referencia | ♥ | alcance | ✦ | ▲ | ✕ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| attack | ivory | 1.33 | 2.83 | 0.33 | · | 0.17 | azul | 1.33 | 3.33 | 0.33 | · | 0.17 |
| power | crimson | 1.50 | · | 0.17 | · | · | rojo | 1.83 | · | 0.17 | · | · |
| power | amber | 1.00 | 0.50 | 0.33 | · | · | amarillo | 1.17 | 0.67 | 0.50 | · | · |
| defense | ash | · | · | · | 0.67 | · | marron | · | · | · | 0.67 | · |
| defense | steel | · | · | · | 1.00 | · | gris | · | · | · | 1.33 | · |
| defense | obsidian | · | · | · | 1.67 | · | negro | · | · | · | 2.17 | · |

### Prueba de atributo (acero + obsidiana y sus sustitutos)

| Atributo | ashes-1 | reference-2026-12-22 |
| --- | --- | --- |
| 1 | 16.7 % | 11.1 % |
| 2 | 44.4 % | 22.2 % |
| 3 | 72.2 % | 52.8 % |
| 4 | 94.4 % | 72.2 % |
| 5 | 100.0 % | 91.7 % |

Dados: steel + obsidian · gris + negro

### Héroes contra monstruos, acto 1 (media de 4 × 20 ataques básicos, cálculo exacto)

| Reglas | Falla (✕) | Daño medio | Ataques sin daño | Remata de un golpe |
| --- | --- | --- | --- | --- |
| ashes-1 | 16.7 % | 2.73 | 22.0 % | 20.0 % |
| reference-2026-12-22 | 16.7 % | 2.88 | 22.1 % | 21.8 % |

### Héroes contra monstruos, acto 2 (media de 4 × 20 ataques básicos, cálculo exacto)

| Reglas | Falla (✕) | Daño medio | Ataques sin daño | Remata de un golpe |
| --- | --- | --- | --- | --- |
| ashes-1 | 16.7 % | 3.88 | 18.2 % | 15.7 % |
| reference-2026-12-22 | 16.7 % | 4.26 | 17.6 % | 19.1 % |

### Monstruos contra héroes, acto 1 (media de 20 × 4 ataques básicos, cálculo exacto)

| Reglas | Falla (✕) | Daño medio | Ataques sin daño | Remata de un golpe |
| --- | --- | --- | --- | --- |
| ashes-1 | 16.7 % | 2.60 | 22.4 % | 0.8 % |
| reference-2026-12-22 | 16.7 % | 2.85 | 21.6 % | 1.5 % |

### Monstruos contra héroes, acto 2 (media de 20 × 4 ataques básicos, cálculo exacto)

| Reglas | Falla (✕) | Daño medio | Ataques sin daño | Remata de un golpe |
| --- | --- | --- | --- | --- |
| ashes-1 | 16.7 % | 3.69 | 18.7 % | 0.7 % |
| reference-2026-12-22 | 16.7 % | 4.18 | 18.0 % | 1.6 % |

## Partidas automáticas

480 partidas: Cripta, Forjas y Santuario, semillas 1 a 20, con los cuatro héroes de serie. Todas acabaron. «IA exacta» se aplica a la vez a los monstruos y al jugador automático.

| Acto | IA | Dados | Victorias | Rondas | Daño de héroes por ronda | Daño parado por ronda |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | de campaña | ashes-1 | 55 de 60 | 13.6 | 11.5 | 2.8 |
| 1 | de campaña | reference-2026-12-22 | 56 de 60 | 12.9 | 12.0 | 3.3 |
| 1 | exacta | ashes-1 | 51 de 60 | 14.2 | 10.9 | 1.5 |
| 1 | exacta | reference-2026-12-22 | 47 de 60 | 14.6 | 11.1 | 1.7 |
| 2 | de campaña | ashes-1 | 44 de 60 | 14.4 | 12.3 | 2.9 |
| 2 | de campaña | reference-2026-12-22 | 30 de 60 | 14.2 | 11.5 | 3.6 |
| 2 | exacta | ashes-1 | 25 de 60 | 15.0 | 10.8 | 1.8 |
| 2 | exacta | reference-2026-12-22 | 20 de 60 | 15.3 | 10.1 | 2.3 |

- **Acto I: sin diferencia apreciable** entre los dos juegos de dados (55 y 56 victorias de 60).
- **Acto II: los dados de referencia lo hacen más difícil.** Con la misma IA, de 44 victorias de 60 a 30. La diferencia es de 23 puntos con un error típico de 9.
- **La IA exacta pesa más que los dados.** Con los dados de la campaña baja las victorias del acto II de 44 a 25 de 60. Por eso está unida al perfil experimental y no se ha activado en la campaña (P8).
- Los porcentajes absolutos no predicen a jugadores reales: el acto II se juega aquí con el equipo inicial, sin las mejoras que da la campaña. Solo vale la comparación entre filas.

### Por mapa

| Mapa | Acto | Dados | IA | Partidas | Victorias | Derrotas | Sin acabar | Rondas | Daño de héroes por ronda | Daño parado por ronda |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| crypt_of_ashes | 1 | ashes-1 | de campaña | 20 | 20 | 0 | 0 | 12.3 | 11.70 | 2.54 |
| crypt_of_ashes | 1 | ashes-1 | exacta | 20 | 19 | 1 | 0 | 13.1 | 10.83 | 1.48 |
| crypt_of_ashes | 1 | reference-2026-12-22 | de campaña | 20 | 20 | 0 | 0 | 12.6 | 11.59 | 3.17 |
| crypt_of_ashes | 1 | reference-2026-12-22 | exacta | 20 | 18 | 2 | 0 | 13.8 | 11.18 | 1.72 |
| crypt_of_ashes | 2 | ashes-1 | de campaña | 20 | 18 | 2 | 0 | 14.1 | 12.47 | 2.96 |
| crypt_of_ashes | 2 | ashes-1 | exacta | 20 | 10 | 10 | 0 | 14.8 | 10.81 | 2.04 |
| crypt_of_ashes | 2 | reference-2026-12-22 | de campaña | 20 | 15 | 5 | 0 | 13.8 | 12.21 | 3.76 |
| crypt_of_ashes | 2 | reference-2026-12-22 | exacta | 20 | 10 | 10 | 0 | 14.8 | 11.05 | 2.18 |
| drowned_forges | 1 | ashes-1 | de campaña | 20 | 16 | 4 | 0 | 13.3 | 11.28 | 2.52 |
| drowned_forges | 1 | ashes-1 | exacta | 20 | 15 | 5 | 0 | 13.7 | 11.18 | 1.66 |
| drowned_forges | 1 | reference-2026-12-22 | de campaña | 20 | 18 | 2 | 0 | 12.8 | 12.36 | 2.89 |
| drowned_forges | 1 | reference-2026-12-22 | exacta | 20 | 13 | 7 | 0 | 13.7 | 11.31 | 1.56 |
| drowned_forges | 2 | ashes-1 | de campaña | 20 | 17 | 3 | 0 | 14.8 | 12.36 | 2.55 |
| drowned_forges | 2 | ashes-1 | exacta | 20 | 9 | 11 | 0 | 15.3 | 11.59 | 1.69 |
| drowned_forges | 2 | reference-2026-12-22 | de campaña | 20 | 9 | 11 | 0 | 14.5 | 11.24 | 3.43 |
| drowned_forges | 2 | reference-2026-12-22 | exacta | 20 | 6 | 14 | 0 | 17.3 | 9.45 | 2.27 |
| hollow_sanctum | 1 | ashes-1 | de campaña | 20 | 19 | 1 | 0 | 15.1 | 11.46 | 3.23 |
| hollow_sanctum | 1 | ashes-1 | exacta | 20 | 17 | 3 | 0 | 15.8 | 10.84 | 1.35 |
| hollow_sanctum | 1 | reference-2026-12-22 | de campaña | 20 | 18 | 2 | 0 | 13.4 | 12.00 | 3.80 |
| hollow_sanctum | 1 | reference-2026-12-22 | exacta | 20 | 16 | 4 | 0 | 16.4 | 10.76 | 1.74 |
| hollow_sanctum | 2 | ashes-1 | de campaña | 20 | 9 | 11 | 0 | 14.3 | 11.93 | 3.06 |
| hollow_sanctum | 2 | ashes-1 | exacta | 20 | 6 | 14 | 0 | 14.8 | 10.04 | 1.77 |
| hollow_sanctum | 2 | reference-2026-12-22 | de campaña | 20 | 6 | 14 | 0 | 14.3 | 11.04 | 3.49 |
| hollow_sanctum | 2 | reference-2026-12-22 | exacta | 20 | 4 | 16 | 0 | 13.9 | 9.74 | 2.50 |
