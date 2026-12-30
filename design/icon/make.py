"""Cuts design/icon/icon.png (1024, full bleed) into every icon the page links. Run: python3 design/icon/make.py
The art itself: python3 w.py (needs numpy, scipy, Pillow)."""
import pathlib
from PIL import Image, ImageDraw, ImageFilter
here = pathlib.Path(__file__).parent
docs = here.parent.parent / 'docs'
art = Image.open(here / 'icon.png').convert('RGB')

def cut(n, name):
    art.resize((n, n), Image.LANCZOS).save(docs / name, optimize=True)

# Opaque and square: macOS, iOS and Android round the corners themselves.
cut(1024, 'icon-1024.png'); cut(512, 'icon-512.png'); cut(192, 'icon-192.png'); cut(180, 'apple-touch-icon.png')
# Android may crop to the middle 80%, so its icon has room around the art.
inner = art.resize((436, 436), Image.LANCZOS)
mask = Image.new('L', (436, 436), 0)
px = mask.load()
for y in range(436):
    for x in range(436):
        px[x, y] = min(255, int(min(x, y, 435 - x, 435 - y) * 255 / 70))
edge = art.resize((512, 512)).filter(ImageFilter.GaussianBlur(60))
edge.paste(inner, (38, 38), mask)
edge.save(docs / 'icon-maskable-512.png', optimize=True)
# Browser tabs show the page's own corners, and only a few pixels: rounded, cropped closer.
near = art.crop((100, 130, 924, 954)).resize((256, 256), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (1024, 1024), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 230, fill=255)
near.putalpha(m.resize((256, 256), Image.LANCZOS))
near.resize((64, 64), Image.LANCZOS).save(docs / 'favicon.png', optimize=True)
near.save(docs / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
