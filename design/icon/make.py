"""Makes every icon the pages link, in public/, from design/icon/mark.png (the logo on nothing, filling its square).

    python3 design/icon/make.py          (needs Pillow and numpy)

The mark is a claw mark made of three drops of blood, Korbi's pick of 2026-12-30: logo, app icon and tab icon in one. It
was painted with an image generator; the steps before it lie outside the repository, in the project's files.

Browsers keep a tab icon for weeks, whatever the site serves. When the mark changes, give tab.png a new name here and in
every page (git grep tab.png), or people go on seeing the old one."""
import math, pathlib
import numpy as np
from PIL import Image
here = pathlib.Path(__file__).parent
public = here.parent.parent / 'public'
mark = Image.open(here / 'mark.png').convert('RGBA')

# The app icon: the mark on near-black with a breath of red. Opaque and square, since macOS, iOS and Android round the
# corners themselves.
N = 1024
y, x = np.mgrid[0:N, 0:N] / N
t = np.clip(np.hypot(x - .5, y - .4) / .586, 0, 1)[..., None]
ground = np.array([42, 11, 16]) * (1 - t) + np.array([10, 5, 6]) * t
art = Image.fromarray(ground.round().astype('uint8'), 'RGB').convert('RGBA')
inner = round(N * .74)
art.alpha_composite(mark.resize((inner, inner), Image.LANCZOS), ((N - inner) // 2, (N - inner) // 2))
art = art.convert('RGB')
for n, name in ((1024, 'icon-1024.png'), (512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png')):
    art.resize((n, n), Image.LANCZOS).save(public / name, optimize=True)

# The tab icon: the mark alone, as large as it goes. Its thin ends would vanish at 16 pixels, so all of it is thickened.
R = round(mark.width * .019)
tab = Image.new('RGBA', (mark.width + 2 * R, mark.height + 2 * R))
for i in range(24):
    a = i * math.pi / 12
    tab.alpha_composite(mark, (round(R + R * math.cos(a)), round(R + R * math.sin(a))))
tab.alpha_composite(mark, (R, R))
tab.resize((64, 64), Image.LANCZOS).save(public / 'tab.png', optimize=True)
tab.resize((256, 256), Image.LANCZOS).save(public / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
