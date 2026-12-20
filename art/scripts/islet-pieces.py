"""Terrain pieces of the two Raven islets, laid out from the map itself so paths, pools and rocks sit where the game has them.

  python art/scripts/islet-pieces.py layout          draws each piece's colour-coded layout (docs/art/tiles-trees/islas/)
  python art/scripts/islet-pieces.py paint           one OpenAI image per piece from its layout (paid)
  python art/scripts/islet-pieces.py mesh            fal Trellis (paid), squares, orients and optimises each piece
Each step keeps what it already made. The last prints the PIECES entries for terrain.ts.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')).replace('\\', '/')
SRC = open(f'{ROOT}/packages/game-core/src/content/raven-islets.ts', encoding='utf8').read()
DOC, WORK = f'{ROOT}/docs/art/tiles-trees/islas', f'{ROOT}/test-results/trellis/islas'
OUT = f'{ROOT}/apps/web/public/assets/models/environment/forest/pieces'
grid = lambda name: re.findall(r"'([^']*)'", re.search(rf'const {name} = \[(.*?)\];', SRC, re.S).group(1))
ISLETS = {
    'f': dict(tiles=grid('FARM'), soil=grid('FARM_GROUND'), level=grid('FARM_LEVELS'), roof=grid('FARM_ROOF'),
              rects=[(0, 0, 7, 6), (7, 0, 7, 6), (14, 0, 6, 8), (0, 6, 7, 6), (7, 6, 7, 6), (0, 12, 4, 10), (9, 12, 4, 10)]),
    'c': dict(tiles=grid('CROSSING'), soil=grid('CROSSING_GROUND'), level=None, roof=None,
              rects=[(0, 0, 8, 8), (8, 0, 8, 8), (3, 8, 4, 12), (10, 8, 6, 12), (0, 20, 9, 6), (9, 20, 7, 6)]),
}
SOIL = {'f': (70, 78, 40), 'g': (120, 170, 60), 'd': (196, 150, 96), 'm': (88, 72, 50), 'r': (130, 130, 130), 'v': (160, 150, 130), 's': (150, 145, 135), 'w': (90, 110, 80)}
WATER, ROCK, BUSH = (60, 130, 220), (130, 130, 130), (30, 90, 30)
C = 64

def cell(isl, x, y):
    t = isl['tiles']
    if not (0 <= y < len(t) and 0 <= x < len(t[0])): return ' ', 'f', False
    odd = (isl['level'] and isl['level'][y][x] not in '1') or (isl['roof'] and isl['roof'][y][x] != '.')
    return t[y][x], isl['soil'][y][x], bool(odd) and t[y][x] != ' '

def layout(isl, rect):
    """Top-down layout: north up. Open air and the crag/pit complex are plain forest floor / rock, cut away in the game."""
    x0, y0, w, h = rect
    im = Image.new('RGB', (w * C, h * C), SOIL['f']); d = ImageDraw.Draw(im)
    for j in range(h):
        for i in range(w):
            ch, soil, odd = cell(isl, x0 + i, y0 + j)
            box = [i * C, j * C, (i + 1) * C - 1, (j + 1) * C - 1]
            if ch == ' ': continue
            d.rectangle(box, fill=ROCK if odd and ch not in '~w|' else WATER if ch in '~w|' else SOIL.get(soil, SOIL['f']))
            if ch == '&': d.ellipse([box[0] + 8, box[1] + 8, box[2] - 8, box[3] - 8], fill=BUSH)
            if ch in 'o,': d.ellipse([box[0] + 12, box[1] + 14, box[2] - 12, box[3] - 14], fill=(105, 105, 110))
            if ch == '#': d.rectangle(box, fill=(95, 90, 85))
    return im

def iso(im):
    """The layout as the 3/4 view the painter and Trellis expect, on the sheet's grey."""
    r = im.convert('RGBA').rotate(45, expand=True, resample=Image.BICUBIC)
    r = r.resize((r.width, int(r.height * 0.56)))
    k = min(1300 / r.width, 860 / r.height)
    r = r.resize((int(r.width * k), int(r.height * k)), Image.BICUBIC)
    sheet = Image.new('RGBA', (1536, 1024), (150, 150, 152, 255))
    sheet.alpha_composite(r, ((1536 - r.width) // 2, (1024 - r.height) // 2))
    return sheet.convert('RGB')

PROMPT = ("The first image is a colour-coded LAYOUT of one slab of terrain for a tactical RPG, seen from a 3/4 high camera: "
          "tan = trodden dirt path, dark olive = forest floor (moss, leaf litter, pine needles, ferns, roots), bright green = grass meadow with wildflowers, "
          "blue = clear water with pebbled shallows and wet banks, grey = bare weathered rock, brown = mud, dark green blobs = low bushes, grey blobs = mossy boulders, dark grey bars = old stone wall footings. "
          "Paint this exact slab as a realistic terrain piece in the painterly style, light and detail of the second image: the SAME outline and camera, every path, pool, "
          "patch, bush and boulder in the SAME place, size and shape as in the layout, with natural irregular borders between materials and the paths continuous up to the slab's edges. "
          "No trees, no buildings, no figures. One slab only, centred, a thin soil side below it, bright clear daylight, plain flat light-grey background, no text.")

def pieces():
    for k, isl in ISLETS.items():
        for n, rect in enumerate(isl['rects'], 1): yield f'isla-{k}{n}', isl, rect

def run(*cmd): return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, shell=os.name == 'nt')

def step_layout():
    os.makedirs(DOC, exist_ok=True)
    for name, isl, rect in pieces():
        top = layout(isl, rect); top.save(f'{DOC}/{name}-plano.png'); iso(top).save(f'{DOC}/{name}-guia.png')
    open(f'{DOC}/prompt.txt', 'w', encoding='utf8').write(PROMPT)

def step_paint():
    def one(p):
        r = run('node', 'art/scripts/image-edit.mjs', f'{DOC}/{p[0]}.png', f'{DOC}/prompt.txt', f'{DOC}/{p[0]}-guia.png', f'{ROOT}/docs/art/tiles-trees/piezas-caminos-bosque.png')
        print((r.stdout + r.stderr).strip())
    with ThreadPoolExecutor(6) as ex: list(ex.map(one, pieces()))

def feat(im):
    """Coarse chroma (red-green, blue-green) of a picture, to compare a render with its layout."""
    px = list(im.convert('RGB').resize((24, 24), Image.BILINEAR).getdata())
    v = [c for r, g, b in px for c in (r - g, b - g)]
    m = sum(v) / len(v)
    return [a - m for a in v]

def step_mesh():
    os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
    def one(p):
        name = p[0]; raw, sq = f'{WORK}/{name}-raw.glb', f'{WORK}/sq/{name}.glb'
        os.makedirs(f'{WORK}/sq', exist_ok=True)
        if not os.path.exists(raw): run('node', 'art/scripts/trellis.mjs', f'{DOC}/{name}.png', raw, '--texture', '2048')
        if not os.path.exists(sq): run('pnpm', 'blender', 'art/scripts/piece-square.py', '--', raw, sq)
        return os.path.exists(sq) or print('FALLO', name)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, pieces()))
    run('pnpm', 'blender', 'art/scripts/piece-top.py', '--', f'{WORK}/sq', f'{WORK}/top')
    entries = []
    for name, isl, rect in pieces():
        want = feat(Image.open(f'{DOC}/{name}-plano.png'))
        top = Image.open(f'{WORK}/top/{name}.png')
        score = lambda k: sum(a * b for a, b in zip(feat(top.rotate(90 * k)), want))  # terrain.ts turns pieces counter-clockwise from above
        turns = max(range(4), key=score)
        run('node', 'tools/optimize-glb.mjs', f'{WORK}/sq/{name}.glb', f'{OUT}/{name}.glb', '--webp')
        entries.append([name, *rect, turns])
        print(name, rect, 'turns', turns, [round(score(k) / 1e4) for k in range(4)])
    json.dump(entries, open(f'{DOC}/piezas.json', 'w'))

{'layout': step_layout, 'paint': step_paint, 'mesh': step_mesh}[sys.argv[1]]()
