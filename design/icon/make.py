"""Cuts design/icon/icon.png (1024, opaque, full bleed) into every icon the page links.

    python3 design/icon/make.py

The art is Hoozap's particle render in front of drawn lightning. To redo it, from this folder (numpy, scipy, Pillow):
render.js saves the bird as shots/face.png from the thunder owl page, owl.py puts the lightning behind it."""
import pathlib
from PIL import Image, ImageDraw
here = pathlib.Path(__file__).parent
docs = here.parent.parent / 'docs'
art = Image.open(here / 'icon.png').convert('RGB')

def cut(n, name):
    art.resize((n, n), Image.LANCZOS).save(docs / name, optimize=True)

# Opaque and square: macOS, iOS and Android round the corners themselves.
cut(1024, 'icon-1024.png'); cut(512, 'icon-512.png'); cut(192, 'icon-192.png'); cut(180, 'apple-touch-icon.png')
# Browser tabs show only a few pixels and round nothing: the face alone, with its own corners.
near = art.crop((120, 90, 944, 914)).resize((256, 256), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (1024, 1024), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, 1023, 1023), 230, fill=255)
near.putalpha(m.resize((256, 256), Image.LANCZOS))
near.resize((64, 64), Image.LANCZOS).save(docs / 'favicon.png', optimize=True)
near.save(docs / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
