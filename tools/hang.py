"""Baju untuk rak: <look>-g<k>.webp + dalaman gelap, dipotong pas atas-bawah -> <look>-h<k>.webp"""
import pathlib, re
import numpy as np
from PIL import Image
root = pathlib.Path(__file__).parent.parent
img = root / 'assets/img'
hexes = [h for h in re.findall(r"material: '[^']*', hex: '(#\w{6})'", (root / 'js/data.js').read_text(encoding='utf-8'))]
for i, look in enumerate(['senja', 'malam', 'kabut', 'tanah', 'lumut']):
    for k in (1, 2, 3):
        g = Image.open(img / f'{look}-g{k}.webp').convert('RGBA')
        m = Image.open(img / f'{look}-d{k}.png').split()[2].resize(g.size, Image.LANCZOS)
        h = hexes[i * 3 + k - 1]
        rgb = np.array([int(h[j:j + 2], 16) for j in (1, 3, 5)], float) * .42
        shade = np.linspace(.6, 1, g.height)[:, None, None]
        lining = np.dstack([np.broadcast_to(rgb * shade, (g.height, g.width, 3)), np.asarray(m)]).astype(np.uint8)
        out = Image.alpha_composite(Image.fromarray(lining), g)
        ys = np.where((np.asarray(out)[..., 3] > 60).sum(1) > 6)[0]
        out = out.crop((0, ys.min(), g.width, ys.max() + 1))
        out.save(img / f'{look}-h{k}.webp', quality=86, method=4)
        print(look, k, out.size)
