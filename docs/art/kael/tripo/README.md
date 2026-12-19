# Kael desde Tripo 3D

> Sustituido por [heroes-titulo.md](../../heroes-titulo.md) (2026-12-19).

El dueño del proyecto generó el modelo con su propia cuenta de Tripo, a partir de la hoja de giro aprobada de la puerta A (`gate-a/ref-turnaround.jpg`). Las vistas recortadas que se subieron son `kael-front.png`, `kael-left.png` y `kael-back.png`.

- **Archivo fuente:** `902a7e9d6df8c6d249098977cf8cd24a.glb`, de 71 MB y SHA-256 `de45f51add3c79512e2d108ed447dadf5f09e6452d3a41719dc7ed0c275d610e`. No se sube al repositorio por su tamaño. Hay que guardarlo fuera, porque es la única fuente.
- **Contenido:** Tripo recibió la hoja entera y devolvió cuatro figuras sueltas. Se usa la de frente, que está completa y lleva el escudo a la espalda.
- **Licencia:** la propiedad del resultado depende del plan de Tripo del usuario. Hay que revisarla antes de publicar el juego.

## Construcción

```
pnpm blender art/scripts/kael_tripo.py -- <tripo.glb> [--tris 30000] [--render]
```

El script hace lo siguiente:
1. Recorta la figura de frente, la escala a 1,5 m (la altura de la figura antigua) y la reduce a 30.000 triángulos.
2. Mueve el esqueleto antiguo, de 39 huesos, a las articulaciones medidas en la figura. Las 26 animaciones se conservan.
3. Calcula los pesos con segmentos entre articulaciones:
   - la capa, que se detecta por el rojo de la textura, solo sigue a los huesos del torso y de la capa;
   - la espada envainada se recorta de la malla;
   - la malla se corta donde Tripo fundió el forro de la capa con el brazo.
4. Exporta un GLB con texturas WebP (2048 px el color, 1024 px el resto) y lo comprime con meshopt.

El GLB resultante pesa 1,3 MB. La figura procedural anterior queda guardada en `art/legacy/kael-procedural.glb`.

La hoja de contacto `sheet.jpg` muestra la figura en reposo de frente, de perfil y de espaldas, y cinco poses de las animaciones: marcha, golpe, bloqueo, lanzamiento y victoria.

## Limitaciones conocidas

- **Espada:** el script la recorta de la malla (es equipo y la monta el juego); quedan restos pequeños en la cadera. El escudo a la espalda no se ve en la figura: queda bajo la capa, si existe.
- **Capa:** se mueve rígida con los huesos `Cape` y `Hem` y no tiene simulación de tela. En la pose de victoria se ve de canto junto al brazo derecho.
- **Pelo y barba:** forman parte de la malla y no se mueven. El hueso `Hair` no tiene pesos.
- **Malla:** es la de Tripo reducida, no una retopología. Las proporciones y los materiales son los que interpretó Tripo, sin la revisión independiente por puertas de la skill de arte.
