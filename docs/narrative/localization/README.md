# Localización

`es/chapter-01.json` se genera con `node tools/check-narrative.mjs --write` a partir del guion. No se edita a mano.

- `titles`: título de cada escena.
- `labels`: texto de cada botón, `escena.eleccion.label`.
- `lines`: cada línea con su voz. La clave es también el nombre del archivo de audio.

Otro idioma es otra carpeta con las mismas claves. Los nombres propios no se traducen. «Fiel del Fuero», «relevo» y «ficha» necesitan glosario antes de traducir: el doble sentido de *relevo* (de guardia y de generación) sostiene el capítulo.
