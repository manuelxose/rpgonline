"""Side-by-side contact sheet for the gate reviews (system Python + Pillow).

    python -B art/scripts/contact_sheet.py out.jpg a.jpg b.jpg ... [--height 1000]
"""
import sys
from PIL import Image

args = sys.argv[1:]
height = int(args[args.index('--height') + 1]) if '--height' in args else 1000
paths = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--height')]
out, srcs = paths[0], paths[1:]
ims = [Image.open(p).convert('RGB') for p in srcs]
ims = [im.resize((round(im.width * height / im.height), height), Image.LANCZOS) for im in ims]
sheet = Image.new('RGB', (sum(im.width for im in ims), height), (90, 90, 90))
x = 0
for im in ims:
    sheet.paste(im, (x, 0)); x += im.width
sheet.save(out, quality=88)
print(out, sheet.size)
