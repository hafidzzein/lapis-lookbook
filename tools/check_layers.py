"""Periksa lapisan Susun Setelan di assets/img/susun. Keluar dengan kode 1 kalau ada yang salah.
Pakai: check_layers.py [wanita|pria ...] [--sheet FOLDER] [--second]
--second memeriksa warna kedua (hasil outfit_colors.py)."""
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

def axes(pants):
    """Garis tengah tiap kaki, dari paha sampai sepatu; di bawah celana mengikuti arah terakhirnya."""
    out = []
    for side in (slice(0, 485), slice(485, 900)):
        mid = {y: side.start + np.where(pants[y, side] > 128)[0].mean() for y in (1100, 1400)}
        slope = (mid[1400] - mid[1100]) / 300
        out.append([(y, int(mid[1100] + (y - 1100) * slope)) for y in range(1000, 1480)])
    return out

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
    AXES = {p: axes(A[p]) for p in PANTS}
    for t, p, s in itertools.product(TOPS, PANTS, SHOES):
        shape = solid(A[s], A[p], A[t])
        top = WAIST[model] - 30
        areas = [('pinggang', shape[top:880, 390:510])] + [('kaki', np.stack([shape[y, x - 15:x + 15] for y, x in axis])) for axis in AXES[p]]
        for name, part in areas:
            holes = int((part < 250).sum())
            if holes: bad.append(f'{model} {t}+{p}+{s}: {holes} piksel bolong di {name}')
    if sheet:
        small = {n: Image.fromarray(v).resize((225, 400), Image.LANCZOS) for n, v in im.items()}
        for t in TOPS:
            page = Image.new('RGB', (225 * 8, 800), '#D9C2A0')
            for i, (p, s) in enumerate(itertools.product(PANTS, SHOES)):
                for n in (s, p, t): page.paste(small[n], (i % 8 * 225, i // 8 * 400), small[n])
            page.save(pathlib.Path(sheet) / f'{model}-{t}.png')
    return bad

def check_second(model, sheet):
    from outfit_colors import INDIGO, TO, goal_of, lab
    bad = []
    names = TOPS + PANTS + SHOES
    page = Image.new('RGB', (300 * 13, 1066), '#D9C2A0')
    for i, n in enumerate(names):
        p = DIR / f'{model}-{n}-2.webp'
        if not p.exists(): bad.append(f'{p.name}: belum ada'); continue
        if p.stat().st_size > 150_000: bad.append(f'{p.name}: {p.stat().st_size} byte')
        one, two = (np.asarray(Image.open(q).convert('RGBA')) for q in (DIR / f'{model}-{n}.webp', p))
        if not np.array_equal(one[..., 3], two[..., 3]): bad.append(f'{p.name}: alpha berbeda'); continue
        painted = (np.abs(one[..., :3].astype(int) - two[..., :3]).sum(-1) > 24) & (two[..., 3] > 250)
        for pic, hexa in [(two, TO[n][0])] + ([(one, INDIGO[0])] if n == 'jeans' else []):
            off = float(np.linalg.norm(np.median(lab(pic[..., :3])[painted if n != 'jeans' else two[..., 3] > 250], 0) - goal_of(hexa)))
            if off > 12: bad.append(f'{model}-{n}: meleset {off:.1f} dari {hexa}')
        for row, pic in enumerate((one, two)):
            im = Image.fromarray(pic).resize((300, 533), Image.LANCZOS); page.paste(im, (i * 300, row * 533), im)
    if sheet: page.save(pathlib.Path(sheet) / f'{model}-warna.png')
    return bad

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('models', nargs='*'); ap.add_argument('--sheet'); ap.add_argument('--second', action='store_true')
    o = ap.parse_args()
    bad = [b for m in o.models or ['wanita', 'pria'] for b in (check_second if o.second else check)(m, o.sheet)]
    print('\n'.join(bad[:40]) or 'Semua lapisan lulus.')
    if len(bad) > 40: print(f'... dan {len(bad) - 40} lagi')
    sys.exit(bool(bad))
