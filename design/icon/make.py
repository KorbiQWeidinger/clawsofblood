"""Cuts design/icon/icon.png (1024, opaque, full bleed) into every icon the page links, in public/.

    python3 design/icon/make.py          (needs Pillow)

The art is the living globe Korbi picked on 2026-12-30: painted land and animals from the suggestions for it, and
Hoozaps in several poses from the game. Its drawing scripts lie outside the repository, in the project's files."""
import pathlib
from PIL import Image, ImageDraw
here = pathlib.Path(__file__).parent
public = here.parent.parent / 'public'
art = Image.open(here / 'icon.png').convert('RGB')

def cut(n, name):
    art.resize((n, n), Image.LANCZOS).save(public / name, optimize=True)

# Opaque and square: macOS, iOS and Android round the corners themselves.
cut(1024, 'icon-1024.png'); cut(512, 'icon-512.png'); cut(192, 'icon-192.png'); cut(180, 'apple-touch-icon.png')
# Browser tabs show only a few pixels: the planet alone, as large as it can be. Its middle is 512, its radius 436.
R = 446
globe = art.crop((512 - R, 512 - R, 512 + R, 512 + R)).convert('RGBA')
m = Image.new('L', (2048, 2048), 0); ImageDraw.Draw(m).ellipse((0, 0, 2047, 2047), fill=255)
globe.putalpha(m.resize(globe.size, Image.LANCZOS)); globe = globe.resize((256, 256), Image.LANCZOS)
globe.resize((64, 64), Image.LANCZOS).save(public / 'favicon.png', optimize=True)
globe.save(public / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
