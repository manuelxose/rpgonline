"""Campaign art: originals (art/campaign/source/*.png) -> optimised web files + art/manifests/campaign.json.

    python -B art/scripts/campaign_assets.py          build what changed and write the manifest
    python -B art/scripts/campaign_assets.py --force  rebuild everything
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'art/campaign/source'
OUT = ROOT / 'apps/web/public/assets/campaign'
MANIFEST = ROOT / 'art/manifests/campaign.json'
PROMPTS = json.loads((ROOT / 'art/campaign/prompts.json').read_text('utf-8'))['images']
FORCE = '--force' in sys.argv
# plates made without a service: photographs of the real board, painted over
OWN = dict.fromkeys(('liturgia-', 'crisol-', 'archivo-', 'llamas-', 'restos-'), 'Fotografía del propio tablero, repintada / art/scripts/liturgia/plates.mjs y plates.py')
METHOD = 'OpenAI (herramienta de imagen de Codex o API de imagen) / art/scripts/campaign-art.mjs'

# id -> where it is used. Everything not listed here falls in one of the prefixes below.
USE = {
    'cover-front': 'Portada del libro', 'cover-back': 'Contraportada', 'spine': 'Lomo', 'endpaper': 'Guarda interior de la cubierta',
    'page-left': 'Textura de página izquierda', 'page-right': 'Textura de página derecha', 'page-edge': 'Canto de las páginas', 'page-edge-v': 'Canto de las páginas, lado vertical',
    'table': 'Mesa de la pantalla del libro', 'world-map': 'Mapa del mundo, terreno pintado (zonas exploradas)',
    'world-ink': 'Mapa del mundo, boceto a tinta (zonas sin explorar)', 'fog': 'Niebla de guerra', 'map-frame': 'Marco cartográfico',
    'compass': 'Rosa de los vientos', 'party-token': 'Ficha de la expedición',
    'gameria-cover': 'Pantalla de carga: tapa con el logo de Gameria incrustado', 'gameria-glow': 'Pantalla de carga: energía del logo',
    'gameria-strap': 'Pantalla de carga: correa', 'gameria-lock': 'Pantalla de carga: candado lacrado',
    **{f'gameria-{part}-{map}': f'Pantalla de carga: {use}' for part in ('cover', 'strap', 'lock') for map, use in (('relief', 'relieve (normales)'), ('matter', 'dorado, rugosidad y metal'))},
}
PREFIX = {'region-': 'Mapa regional ampliado', 'mk-': 'Marcador o sello del mapa', 'st-': 'Icono de etapa de ruta', 'orn-': 'Ornamento editorial',
          'inc-': 'Encuentro de ruta', 'road-': 'Tramo de camino', 'who-': 'Retrato de personaje', 'chapter-': 'Grabado de portadilla de capítulo'}
REJECTED = {'cover-b': 'Propuesta de portada descartada: cuenta la historia, pero no lleva el sol hueco que fija la biblia de arte'}
MARKERS = ['mk-open', 'mk-target', 'mk-won', 'mk-lost', 'mk-closed', 'mk-tower', 'mk-cross', 'mk-star']
STOPS = ['st-road', 'st-mountain', 'st-water', 'st-forest']

entries = []


def load(name):
    return Image.open(SOURCE / f'{name}.png')


def save(image, name, source, quality=86, small=True):
    """Writes the full size and, for big pictures, a half-size variant for small screens."""
    variants = []
    sizes = [('', 1)] + ([('.sm', .5)] if small and image.width >= 1000 else [])
    for suffix, scale in sizes:
        path = OUT / f'{name}{suffix}.webp'
        size = (round(image.width * scale), round(image.height * scale))
        original = SOURCE / f'{source}.png'
        if FORCE or not path.exists() or path.stat().st_mtime < original.stat().st_mtime:
            (image if scale == 1 else image.resize(size, Image.LANCZOS)).save(path, 'WEBP', quality=quality, method=4)
        variants.append(dict(runtime=f'assets/campaign/{path.name}', dimensions=size, bytes=path.stat().st_size))
    use = USE.get(name) or next((v for k, v in PREFIX.items() if name.startswith(k)), 'Ilustración de escena o lugar')
    entries.append(dict(id=name, use=use, format='WebP', **variants[0], variants=variants[1:],
                        original=f'art/campaign/source/{source}.png', prompt=f'art/campaign/prompts.json#{source}', provenance=next((v for k, v in OWN.items() if name.startswith(k)), METHOD),
                        status='definitivo', rights='Original generado para Ashes of the Hollow. Sin licencia pública declarada.'))


def trim(image, box):
    """Cuts the scan margin (fractions of each side)."""
    w, h = image.size
    left, top, right, bottom = box
    return image.crop((round(w * left), round(h * top), round(w * (1 - right)), round(h * (1 - bottom))))


def tight(image, pad=.02):
    box = image.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()
    m = round(max(image.size) * pad)
    return image.crop((max(0, box[0] - m), max(0, box[1] - m), min(image.width, box[2] + m), min(image.height, box[3] + m)))


def square(image):
    side = max(image.size)
    out = Image.new('RGBA', (side, side))
    out.paste(image, ((side - image.width) // 2, (side - image.height) // 2))
    return out


def cells(name, cols, rows):
    sheet = load(name)
    w, h = sheet.width / cols, sheet.height / rows
    return [sheet.crop((round(x * w), round(y * h), round((x + 1) * w), round((y + 1) * h))) for y in range(rows) for x in range(cols)]


def ink(image):
    """The world before anyone painted it: pencil and sepia line on parchment, so explored land stands out in full colour."""
    grey = ImageOps.autocontrast(image.convert('L').filter(ImageFilter.GaussianBlur(.6)))
    dodge = np.asarray(ImageOps.invert(grey).filter(ImageFilter.GaussianBlur(7)), float)
    base = np.asarray(grey, float)
    line = np.clip(base * 255 / np.maximum(255 - dodge, 1), 0, 255) / 255
    tone = .72 + .28 * base / 255
    value = (line ** 1.5 * tone)[..., None]
    paper, sepia = np.array([222, 200, 158.]), np.array([74, 50, 30.])
    return Image.fromarray((sepia + (paper - sepia) * np.clip(value, 0, 1)).astype('uint8'))


def fog(size=768):
    """Tileable mist: octaves of wrapped noise."""
    rng = np.random.default_rng(7)
    total = np.zeros((size, size))
    for octave, weight in ((4, 1), (8, .55), (16, .3), (32, .16), (64, .08)):
        grid = Image.fromarray((np.pad(rng.random((octave, octave)), 2, mode='wrap') * 255).astype('uint8'))
        cell = size // octave
        big = np.asarray(grid.resize(((octave + 4) * cell,) * 2, Image.BICUBIC), float)
        total += weight * big[2 * cell:2 * cell + size, 2 * cell:2 * cell + size]
    total = (total - total.min()) / np.ptp(total)
    alpha = np.clip((total - .34) * 1.9, 0, 1) * 235
    return Image.fromarray(np.dstack([np.full_like(alpha, 214), np.full_like(alpha, 203), np.full_like(alpha, 182), alpha]).astype('uint8'), 'RGBA')


def mark_glow(size):
    """Energy filling the inlaid mark of Gameria: its outline, traced on gameria-cover.png, and the halo it casts."""
    letter = [(.8, .66), (0, 1.16), (-.9, .55), (-.9, -.55), (0, -1.16), (.9, -.55), (.9, .12), (.3, .12), (.48, -.1), (.64, -.14), (.64, -.4), (0, -.82), (-.64, -.4), (-.64, .4), (0, .82), (.52, .5)]
    die = [(-.105 + .345 * np.sin(i * np.pi / 3), .01 + .345 * np.cos(i * np.pi / 3)) for i in range(6)]
    place = lambda points: [(size[0] * (.4835 + x * .2375), size[1] * (.4095 - y * .1765)) for x, y in points]
    layers = []
    for points, colour in ((letter, (150, 255, 248)), (die, (255, 206, 120))):
        shape = Image.new('L', size)
        ImageDraw.Draw(shape).polygon(place(points), fill=255)
        core = np.asarray(shape.filter(ImageFilter.GaussianBlur(2)), float) / 255
        halo = np.asarray(shape.filter(ImageFilter.GaussianBlur(size[0] * .028)), float) / 255
        layers.append((np.maximum(core * .85, halo * .9)[..., None], np.array(colour, float)))
    alpha = np.maximum(layers[0][0], layers[1][0])
    rgb = sum(a * c for a, c in layers) / np.maximum(sum(a for a, _ in layers), 1e-6)
    return Image.fromarray(np.dstack([rgb, alpha * 255]).clip(0, 255).astype('uint8'))


def relief(image):
    """Normals of what the painting shows in relief: what is lighter than its surroundings stands out."""
    grey = image.convert('L')
    level = np.asarray(grey, float)
    blur = lambda radius: np.asarray(grey.filter(ImageFilter.GaussianBlur(radius)), float)
    soft = blur(1.2)
    height = (soft - blur(image.width / 40)) * .9 + (soft - blur(image.width / 200)) * 1.1 + (level - soft) * .25
    dy, dx = np.gradient(height / 255 * 9)
    normal = np.dstack([-dx, dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    return Image.fromarray(((normal * .5 + .5) * 255).round().astype('uint8'))


def matter(image):
    """Red: gilding and tooled lines, where the energy runs. Green: roughness. Blue: metal. Told apart by colour: iron and silver are grey, gold is yellow."""
    hue, saturation, value = (np.asarray(c, float) / 255 for c in image.convert('RGB').filter(ImageFilter.GaussianBlur(1.5)).convert('HSV').split())

    def step(a, b, x):
        k = np.clip((x - a) / (b - a), 0, 1)
        return k * k * (3 - 2 * k)
    grey = step(.52, .3, saturation) * step(.12, .3, value)
    gold = step(.055, .085, hue) * step(.2, .15, hue) * step(.38, .62, value) * step(.4, .6, saturation)
    wax = step(.93, .97, hue) * step(.55, .75, saturation)
    metal = np.maximum(grey, gold * .85)
    rough = .78 - .36 * metal - .4 * wax - .12 * value
    grey = image.convert('L')
    line = (np.asarray(grey.filter(ImageFilter.GaussianBlur(1.5)), float) - np.asarray(grey.filter(ImageFilter.GaussianBlur(image.width / 45)), float)) / 255
    vein = np.maximum(gold, step(.03, .13, line) * step(.4, .6, saturation))
    return Image.fromarray((np.dstack([vein, rough, metal]) * 255).clip(0, 255).astype('uint8'))


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    save(load('cover-a').convert('RGB'), 'cover-front', 'cover-a', 90)
    save(load('cover-back').convert('RGB'), 'cover-back', 'cover-back', 86)
    save(trim(load('spine').convert('RGB'), (.02, .005, .02, .005)).resize((256, 800), Image.LANCZOS), 'spine', 'spine')
    save(trim(load('endpaper').convert('RGB'), (.02, .015, .02, .015)), 'endpaper', 'endpaper', 80)
    save(trim(load('page-left').convert('RGB'), (.022, .018, .028, .018)), 'page-left', 'page-left', 84)
    save(trim(load('page-right').convert('RGB'), (.028, .018, .022, .018)), 'page-right', 'page-right', 84)
    save(load('page-edge').convert('RGB').resize((1024, 256), Image.LANCZOS), 'page-edge', 'page-edge', 80, small=False)
    save(load('page-edge').convert('RGB').resize((1024, 256), Image.LANCZOS).rotate(90, expand=True), 'page-edge-v', 'page-edge', 80, small=False)
    save(load('table-a').convert('RGB'), 'table', 'table-a', 84)
    world = load('world-map').convert('RGB')
    save(world, 'world-map', 'world-map', 92)
    save(ink(world), 'world-ink', 'world-map', 80)
    save(fog(), 'fog', 'world-map', 70, small=False)
    for name in ('map-frame',):
        save(load(name), name, name, 88)
    save(tight(load('compass')).resize((420, round(420 * 1.12)), Image.LANCZOS), 'compass', 'compass', 88)
    save(tight(load('party-token')).resize((420, 420), Image.LANCZOS), 'party-token', 'party-token', 90)
    for sheet, names, grid in (('markers', MARKERS, (4, 2)), ('stops', STOPS, (2, 2))):
        for name, cell in zip(names, cells(sheet, *grid)):
            save(square(tight(cell)).resize((224, 224), Image.LANCZOS), name, sheet, 90)
    for i, cell in enumerate(cells('ornaments', 1, 4), 1):
        cut = tight(cell)
        save(cut.resize((720, round(720 * cut.height / cut.width)), Image.LANCZOS), f'orn-{i}', 'ornaments', 88)
    save(mark_glow(load('gameria-cover').size).resize((724, 965), Image.LANCZOS), 'gameria-glow', 'gameria-cover', 84)
    strap = load('gameria-strap')
    parts = dict(cover=load('gameria-cover'), strap=strap.crop(strap.getchannel('A').point(lambda a: 255 if a > 24 else 0).getbbox()).resize((1200, 216), Image.LANCZOS),
                 lock=square(tight(load('gameria-lock'), 0)).resize((640, 640), Image.LANCZOS))
    save(parts['strap'], 'gameria-strap', 'gameria-strap', 88, small=False)
    save(parts['lock'], 'gameria-lock', 'gameria-lock', 90)
    for part, image in parts.items():
        save(relief(image), f'gameria-{part}-relief', f'gameria-{part}', 84, small=False)
        save(matter(image), f'gameria-{part}-matter', f'gameria-{part}', 80, small=False)
    done = {'gameria-strap', 'gameria-lock', 'cover-a', 'cover-back', 'spine', 'endpaper', 'page-left', 'page-right', 'page-edge', 'table-a', 'world-map', 'map-frame', 'compass', 'party-token', 'markers', 'stops', 'ornaments'}
    missing = []
    for name in PROMPTS:
        if name in done or name in REJECTED or name.startswith('ref-'):  # ref-*: production reference sheets, never shipped
            continue
        if not (SOURCE / f'{name}.png').exists():
            missing.append(name)
            continue
        save(load(name).convert('RGB'), name, name, 86)
    # only what an earlier run of this script wrote: other tools keep their portraits in the same folder
    before = json.loads(MANIFEST.read_text('utf-8'))['assets'] if MANIFEST.exists() else []
    # the originals are not in git: one that is not on this computer leaves its finished plate as it is
    kept = [e for e in before if e['id'] in missing and (OUT / Path(e['runtime']).name).exists()]
    entries.extend(kept)
    missing = [m for m in missing if m not in {e['id'] for e in kept}]
    # plates filmed in the game have no prompt: they stay as registered
    entries.extend(e for e in before if e.get('original', '').startswith('packages/') and e not in kept)
    used = {Path(v['runtime']).name for e in entries for v in (e, *e['variants'])}
    for stale in {Path(v['runtime']).name for e in before for v in (e, *e['variants'])} - used:
        (OUT / stale).unlink(missing_ok=True)
    pending = [dict(id=m, status='pendiente', prompt=f'art/campaign/prompts.json#{m}') for m in missing]
    rejected = [dict(id=k, status='descartado', reason=v, prompt=f'art/campaign/prompts.json#{k}') for k, v in REJECTED.items()]
    entries.sort(key=lambda e: e['id'])
    total = sum(v['bytes'] for e in entries for v in (e, *e['variants']))
    MANIFEST.write_text(json.dumps(dict(version='M03-C', totalBytes=total, assets=entries, pending=pending, rejected=rejected), indent=2, ensure_ascii=False) + '\n', 'utf-8', newline='\n')
    print(len(entries), 'recursos,', round(total / 1e6, 1), 'MB;', 'pendientes:', missing or 'ninguno')


build()
