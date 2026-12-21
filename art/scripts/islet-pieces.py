"""Terrain pieces of the two Raven islets, laid out from the map itself so paths, pools and rocks sit where the game has them.

  python art/scripts/islet-pieces.py layout          draws each piece's colour-coded layout (docs/art/tiles-trees/islas/)
  python art/scripts/islet-pieces.py paint           one OpenAI image per piece from its layout (paid)
  python art/scripts/islet-pieces.py mesh            fal Trellis (paid), squares, orients and optimises each piece
Each step keeps what it already made. The last writes the pieces' places to apps/web/src/app/render/art/islet-pieces.ts.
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
    'f': dict(tiles=grid('FARM'), soil=grid('FARM_GROUND'), level=grid('FARM_LEVELS'), roof=grid('FARM_ROOF')),
    'c': dict(tiles=grid('CROSSING'), soil=grid('CROSSING_GROUND'), level=None, roof=None),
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

PROMPT = open(os.path.join(os.path.dirname(__file__), 'islet-pieces.prompt.txt'), encoding='utf8').read()

def pieces():
    # blocks of about 4 x 4 cells (a bigger slab comes out of Trellis flat, its relief shared over too much ground), any with ground
    cuts = lambda n: [n // -(-n // 4) + (i < n % -(-n // 4)) for i in range(-(-n // 4))]
    for k, isl in ISLETS.items():
        y = 0
        for h in cuts(len(isl['tiles'])):
            x = 0
            for w in cuts(len(isl['tiles'][0])):
                if any(cell(isl, x + i, y + j)[0] not in ' ~w|' for j in range(h) for i in range(w)): yield f'isla-{k}-{x}-{y}', isl, (x, y, w, h)
                x += w
            y += h

def run(*cmd): return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, shell=os.name == 'nt')

def step_layout():
    os.makedirs(DOC, exist_ok=True)
    for name, isl, rect in pieces():
        top = layout(isl, rect); top.save(f'{DOC}/{name}-plano.png'); iso(top).save(f'{DOC}/{name}-guia.png')
    open(f'{DOC}/prompt.txt', 'w', encoding='utf8').write(PROMPT)

def step_paint():
    def one(p):
        r = run('node', 'art/scripts/image-edit.mjs', f'{DOC}/{p[0]}.png', f'{DOC}/prompt.txt', f'{DOC}/{p[0]}-guia.png', f'{ROOT}/docs/art/tiles-trees/piezas-campamento.png')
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
        if not os.path.exists(raw): run('node', 'art/scripts/trellis.mjs', f'{DOC}/{name}.png', raw, '--texture', '1024')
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
    rows = lambda k: ', '.join(json.dumps(e) for e in entries if e[0].startswith(f'isla-{k}-'))
    open(f'{ROOT}/apps/web/src/app/render/art/islet-pieces.ts', 'w', encoding='utf8', newline='\n').write(
        '// Written by art/scripts/islet-pieces.py (mesh): the terrain pieces of the two Raven islets, [file, x, y, w, h, turns] in islet cells.\n'
        f'export type Laid = [string, number, number, number, number, number];\nexport const ISLET_FARM: Laid[] = [{rows("f")}];\nexport const ISLET_CROSSING: Laid[] = [{rows("c")}];\n')

{'layout': step_layout, 'paint': step_paint, 'mesh': step_mesh}[sys.argv[1]]()
