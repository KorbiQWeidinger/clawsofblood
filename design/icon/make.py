"""Cuts design/icon/icon.png (1024, opaque, full bleed) into every icon the page links, in public/.

    python3 design/icon/make.py          (needs Pillow)

The art is the tree of flying triangles with the prowling wolf and the owl, Korbi's pick of 2026-12-30. It was painted
with an image generator; the steps before it lie outside the repository, in the project's files."""
import pathlib
from PIL import Image, ImageDraw
here = pathlib.Path(__file__).parent
public = here.parent.parent / 'public'
art = Image.open(here / 'icon.png').convert('RGB')

def cut(n, name):
    art.resize((n, n), Image.LANCZOS).save(public / name, optimize=True)

# Opaque and square: macOS, iOS and Android round the corners themselves.
cut(1024, 'icon-1024.png'); cut(512, 'icon-512.png'); cut(192, 'icon-192.png'); cut(180, 'apple-touch-icon.png')
# Browser tabs do not round corners, so theirs are cut here, close around the art.
R = 484
tab = art.crop((512 - R, 512 - R, 512 + R, 512 + R)).convert('RGBA')
m = Image.new('L', (2048, 2048), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 2047, 2047), 450, fill=255)
tab.putalpha(m.resize(tab.size, Image.LANCZOS)); tab = tab.resize((256, 256), Image.LANCZOS)
tab.resize((64, 64), Image.LANCZOS).save(public / 'favicon.png', optimize=True)
tab.save(public / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
