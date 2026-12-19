import sys
from PIL import Image
d = sys.argv[1]
names = ['rest-front', 'rest-side', 'rest-back', 'pose-walk', 'pose-melee', 'pose-block', 'pose-cast', 'pose-victory']
im = [Image.open(f'{d}/{n}.jpg') for n in names]; w, h = im[0].size
s = Image.new('RGB', (w * 4, h * 2))
for i, x in enumerate(im): s.paste(x, ((i % 4) * w, (i // 4) * h))
s.save(f'{d}/sheet.jpg', quality=85)
