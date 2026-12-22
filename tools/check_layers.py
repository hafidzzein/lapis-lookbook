"""Periksa lapisan Susun Setelan di assets/img/susun. Keluar dengan kode 1 kalau ada yang salah.
Pakai: check_layers.py [wanita|pria ...] [--sheet FOLDER]"""
import argparse, itertools, pathlib, sys
import numpy as np
from PIL import Image

DIR = pathlib.Path(__file__).parent.parent / 'assets/img/susun'
TOPS = ['tee', 'hoodie', 'trackjacket', 'bomber', 'varsity']
PANTS = ['jeans', 'cargo', 'trackpants', 'sweatpants']
SHOES = ['lowsneaker', 'runner', 'gum', 'hightop']
WAIST = {'pria': 740, 'wanita': 670}          # baris teratas celana

def solid(*layers):
    """Alpha tumpukan, 0 sampai 255."""
    clear = np.ones(layers[0].shape, np.float32)
    for a in layers: clear *= 1 - a / 255
    return (1 - clear) * 255

def check(model, sheet):
    bad, im = [], {}
    for n in TOPS + PANTS + SHOES:
        p = DIR / f'{model}-{n}.webp'
        if not p.exists(): bad.append(f'{p.name}: belum ada'); continue
        pic = Image.open(p)
        if pic.size != (900, 1600) or pic.mode != 'RGBA': bad.append(f'{p.name}: {pic.size} {pic.mode}')
        if p.stat().st_size > 150_000: bad.append(f'{p.name}: {p.stat().st_size} byte')
        im[n] = np.asarray(pic.convert('RGBA'))
        r, g, b, a = np.moveaxis(im[n].astype(int), -1, 0)
        green = int(((g - np.maximum(r, b) > 25) & (a > 128)).sum())
        if green: bad.append(f'{p.name}: {green} piksel hijau')
        if n in TOPS:
            pink = int(((r - g > 90) & (b - g > 30) & (a > 128)).sum())
            if pink: bad.append(f'{p.name}: {pink} piksel pink')
    if len(im) < 13: return bad
    A = {n: v[..., 3].astype(np.float32) for n, v in im.items()}
    for t, p, s in itertools.product(TOPS, PANTS, SHOES):
        row = np.where(A[p][1300] > 128)[0]
        legs = [int(x.mean()) for x in (row[row < 450], row[row >= 450])]
        top = WAIST[model] - 30
        areas = [('pinggang', slice(top, 880), slice(390, 510))] + [('kaki', slice(960, 1480), slice(x - 20, x + 20)) for x in legs]
        for name, ys, xs in areas:
            holes = int((solid(A[s][ys, xs], A[p][ys, xs], A[t][ys, xs]) < 250).sum())
            if holes: bad.append(f'{model} {t}+{p}+{s}: {holes} piksel bolong di {name}')
    if sheet:
        small = {n: Image.fromarray(v).resize((225, 400), Image.LANCZOS) for n, v in im.items()}
        for t in TOPS:
            page = Image.new('RGB', (225 * 8, 800), '#D9C2A0')
            for i, (p, s) in enumerate(itertools.product(PANTS, SHOES)):
                for n in (s, p, t): page.paste(small[n], (i % 8 * 225, i // 8 * 400), small[n])
            page.save(pathlib.Path(sheet) / f'{model}-{t}.png')
    return bad

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('models', nargs='*'); ap.add_argument('--sheet')
    o = ap.parse_args()
    bad = [b for m in o.models or ['wanita', 'pria'] for b in check(m, o.sheet)]
    print('\n'.join(bad[:40]) or 'Semua lapisan lulus.')
    if len(bad) > 40: print(f'... dan {len(bad) - 40} lagi')
    sys.exit(bool(bad))
