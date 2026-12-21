"""Terrain pieces of the two Raven islets, laid out from the map itself so paths, pools and rocks sit where the game has them.

Each islet is painted in zones of up to 8 x 8 cells (one continuous painting each, a cell of margin round it) and every zone is
cut into pieces of about 4 x 4 cells for Trellis: a bigger slab comes out of it flat, and pieces painted one by one do not match.
Pieces keep half a cell of the painting round them, so neighbours overlap and the game dissolves one into the other.

  python art/scripts/islet-pieces.py layout          draws each zone's colour-coded layout (docs/art/tiles-trees/islas/)
  python art/scripts/islet-pieces.py paint           one OpenAI image per zone from its layout (paid)
  python art/scripts/islet-pieces.py mesh            cuts the pieces, fal Trellis (paid), squares, orients and optimises each
Each step keeps what it already made. The last writes the pieces' places to apps/web/src/app/render/art/islet-pieces.ts.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

PAD, EDGE = 1, 0.5  # cells of margin painted round a zone, and kept round a piece (terrain.ts PIECE_EDGE)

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
cuts = lambda n, size: [n // -(-n // size) + (i < n % -(-n // size)) for i in range(-(-n // size))]

def blocks(x0, y0, w, h, size):
    y = y0
    for bh in cuts(h, size):
        x = x0
        for bw in cuts(w, size): yield x, y, bw, bh; x += bw
        y += bh

ground = lambda isl, r: any(cell(isl, r[0] + i, r[1] + j)[0] not in ' ~w|' for j in range(r[3]) for i in range(r[2]))

def zones():
    for k, isl in ISLETS.items():
        for r in blocks(0, 0, len(isl['tiles'][0]), len(isl['tiles']), 8):
            if ground(isl, r): yield f'zona-{k}-{r[0]}-{r[1]}', k, isl, r

def pieces():
    for zone, k, isl, z in zones():
        for r in blocks(*z, 4):
            if ground(isl, r): yield f'isleta-{k}-{r[0]}-{r[1]}', zone, z, r

padded = lambda r: (r[0] - PAD, r[1] - PAD, r[2] + 2 * PAD, r[3] + 2 * PAD)

def run(*cmd): return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, shell=os.name == 'nt')

def step_layout():
    os.makedirs(DOC, exist_ok=True)
    for name, _, isl, z in zones(): iso(layout(isl, padded(z))).save(f'{DOC}/{name}-guia.png')

def step_paint():
    def one(zn):
        r = run('node', 'art/scripts/image-edit.mjs', f'{DOC}/{zn[0]}.png', f'{ROOT}/art/scripts/islet-pieces.prompt.txt', f'{DOC}/{zn[0]}-guia.png', f'{ROOT}/docs/art/tiles-trees/piezas-campamento.png')
        print((r.stdout + r.stderr).strip())
    with ThreadPoolExecutor(6) as ex: list(ex.map(one, zones()))

def face(paint):
    """Corners of the slab's top face in a painting: NW (leftmost), NE (topmost) and SE (rightmost) of its silhouette. The
    painter keeps the layout's content but not its exact frame, so the frame is read back from the painting."""
    px = paint.load(); W, H = paint.size
    solid = lambda x, y: max(px[x, y]) - min(px[x, y]) > 28  # the sheet is grey, the slab is not
    cols = [[y for y in range(0, H, 2) if solid(x, y)] for x in range(0, W, 2)]
    xs = [i for i, c in enumerate(cols) if len(c) > 3]
    l, r = xs[0] + 2, xs[-1] - 2
    top = min(min(c) for c in cols if c)
    tx = [i for i, c in enumerate(cols) if c and min(c) <= top + 3]
    return (l * 2, min(cols[l])), (sum(tx) / len(tx) * 2, top), (r * 2, min(cols[r]))

def cut(paint, zone, rect):
    """A piece's part of its zone's painting (its cells and EDGE round them): alone on the sheet for Trellis, and seen from above."""
    nw, ne, se = face(paint); bg = paint.getpixel((8, 8)); zx, zy, zw, zh = padded(zone)
    at = lambda x, y: (nw[0] + (x - zx) / zw * (ne[0] - nw[0]) + (y - zy) / zh * (se[0] - ne[0]), nw[1] + (x - zx) / zw * (ne[1] - nw[1]) + (y - zy) / zh * (se[1] - ne[1]))
    x0, y0, x1, y1 = rect[0] - EDGE, rect[1] - EDGE, rect[0] + rect[2] + EDGE, rect[1] + rect[3] + EDGE
    quad = [at(x0, y0), at(x0, y1), at(x1, y1), at(x1, y0)]
    mask = Image.new('L', paint.size, 0); ImageDraw.Draw(mask).polygon(quad, fill=255)
    alone = Image.composite(paint, Image.new('RGB', paint.size, bg), mask)
    box = mask.getbbox(); crop = alone.crop((box[0] - 30, box[1] - 30, box[2] + 30, box[3] + 30))
    k = min(1400 / crop.width, 940 / crop.height); crop = crop.resize((int(crop.width * k), int(crop.height * k)), Image.LANCZOS)
    sheet = Image.new('RGB', (1536, 1024), bg); sheet.paste(crop, ((1536 - crop.width) // 2, (1024 - crop.height) // 2))
    return sheet, paint.transform((256, 256), Image.QUAD, [c for p in quad for c in p], Image.BILINEAR)

def feat(im):
    """A picture's colours, coarse and without their mean, to compare a render with its painting."""
    v = [c for p in im.convert('RGB').resize((32, 32), Image.BILINEAR).getdata() for c in p]
    m = sum(v) / len(v)
    return [a - m for a in v]

def step_mesh():
    for d in (WORK, f'{WORK}/sq', f'{WORK}/ref', OUT): os.makedirs(d, exist_ok=True)
    paints = {}
    for name, zone, z, r in pieces():
        paints[zone] = paints.get(zone) or Image.open(f'{DOC}/{zone}.png').convert('RGB')
        sheet, above = cut(paints[zone], z, r); sheet.save(f'{DOC}/{name}.png'); above.save(f'{WORK}/ref/{name}.png')
    def one(p):
        name = p[0]; raw, sq = f'{WORK}/{name}-raw.glb', f'{WORK}/sq/{name}.glb'
        if not os.path.exists(raw): run('node', 'art/scripts/trellis.mjs', f'{DOC}/{name}.png', raw, '--texture', '1024')
        if not os.path.exists(sq): run('pnpm', 'blender', 'art/scripts/piece-square.py', '--', raw, sq)
        return os.path.exists(sq) or print('FALLO', name)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, pieces()))
    run('pnpm', 'blender', 'art/scripts/piece-top.py', '--', f'{WORK}/sq', f'{WORK}/top')
    entries = []
    for name, _, _, rect in pieces():
        want = feat(Image.open(f'{WORK}/ref/{name}.png'))
        top = Image.open(f'{WORK}/top/{name}.png').convert('RGB'); m = int(top.width * 0.025 / 1.05); top = top.crop((m, m, top.width - m, top.height - m))
        score = lambda k: sum(a * b for a, b in zip(feat(top.rotate(90 * k)), want))  # terrain.ts turns pieces counter-clockwise from above
        turns = max(range(4), key=score)
        run('node', 'tools/optimize-glb.mjs', f'{WORK}/sq/{name}.glb', f'{OUT}/{name}.glb', '--webp')
        entries.append([name, *rect, turns])
        print(name, rect, 'turns', turns, [round(score(k) / 1e4) for k in range(4)])
    rows = lambda k: ', '.join(json.dumps(e) for e in entries if e[0].startswith(f'isleta-{k}-'))
    open(f'{ROOT}/apps/web/src/app/render/art/islet-pieces.ts', 'w', encoding='utf8', newline='\n').write(
        '// Written by art/scripts/islet-pieces.py (mesh): the terrain pieces of the two Raven islets, [file, x, y, w, h, turns] in islet cells.\n'
        f'export type Laid = [string, number, number, number, number, number];\nexport const ISLET_FARM: Laid[] = [{rows("f")}];\nexport const ISLET_CROSSING: Laid[] = [{rows("c")}];\n')

{'layout': step_layout, 'paint': step_paint, 'mesh': step_mesh}[sys.argv[1]]()
