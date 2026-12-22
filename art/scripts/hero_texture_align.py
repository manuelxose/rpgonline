"""How far each point of the mesh's front render sits from the same point of the illustration: hero_texture.py moves the mesh by it, so
eyes, belt and tattoos land on their relief and the face takes the painted proportions.
python -B art/scripts/hero_texture_align.py <hero>"""
import sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
name = sys.argv[1]
work = ROOT / 'test-results/hero-texture'; work.mkdir(parents=True, exist_ok=True)
pic = cv2.imread(str(ROOT / f'docs/art/{name}/title/{name}-front.png'))
H, W = pic.shape[:2]
flood = pic.copy(); cv2.floodFill(flood, None, (4, 4), (255, 0, 255), (6,) * 3, (6,) * 3)
fg = (~(flood == (255, 0, 255)).all(2)).astype(np.uint8)
fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((9, 9)))
ys, xs = np.nonzero(fg); box = np.array([xs.min(), ys.min(), xs.max(), ys.max()])
np.save(work / f'{name}-box.npy', box); print('BOX', box)
path = work / f'{name}-render.png'
if not path.exists(): sys.exit('now run the render stage')
ren = cv2.imread(str(path), cv2.IMREAD_UNCHANGED); mask = ren[..., 3] > 128
bg = np.full_like(pic, 142); a = np.where(mask[..., None], ren[..., :3], bg); b = np.where(fg[..., None] > 0, pic, bg)
g = [cv2.GaussianBlur(cv2.createCLAHE(3, (12, 12)).apply(cv2.cvtColor(i, cv2.COLOR_BGR2GRAY)), (0, 0), 2) for i in (a, b)]
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); flow.setFinestScale(2)
f = cv2.GaussianBlur(flow.calc(g[0], g[1], None), (0, 0), 14)
HEADS = {'liss': (356, -15, -22)}  # the flow lost the face: rows above the chin move as one, by hand (last row, right, down)
if name in HEADS: row, dx, dy = HEADS[name]; f[:row] = dx, dy
STILL = {'martino': (1040, 1200)}  # below these rows mesh and painting already agree and the flow only crushed a foot: it fades out between them
if name in STILL: f *= np.interp(np.arange(H), STILL[name], (1, 0))[:, None, None]
# trusted where the flow lands inside the figure on both sides
inner = cv2.erode(fg, np.ones((9, 9))) * 255
cv2.imwrite(str(work / f'{name}-aligned.png'), np.dstack([pic, cv2.GaussianBlur(inner, (0, 0), 2)]))
f[~mask] = 0; hold = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 14)[..., None]
np.save(work / f'{name}-flow.npy', cv2.GaussianBlur(f, (0, 0), 14) / np.maximum(hold, .05))
print('median shift', np.round(np.median(np.abs(f)[mask], 0), 1))
