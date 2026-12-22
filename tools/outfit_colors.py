"""Warna kedua Susun Setelan -> assets/img/susun/<model>-<barang>-2.webp, dan jeans kedua model disamakan ke Indigo.
Lipatan dan bayangan kain dipertahankan. Jalankan sesudah outfit_layers.py.
Pakai: outfit_colors.py [wanita|pria] [barang ...]"""
import pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image

DIR = pathlib.Path(__file__).parent.parent / 'assets/img/susun'
# warna tujuan, kekuatan lipatan
TO = {'tee': ('#1D1D1F', .8), 'hoodie': ('#8A9A82', 1.5), 'trackjacket': ('#1F4A38', 1.1), 'bomber': ('#59603F', 1.2), 'varsity': ('#5A1C28', 1.1),
      'jeans': ('#2F3033', .8), 'cargo': ('#B8A585', 1.1), 'trackpants': ('#232D4B', 1.1), 'sweatpants': ('#D2C6B0', .9),
      'lowsneaker': ('#232325', .6), 'runner': ('#2A2A2C', .6), 'gum': ('#2B3550', .6), 'hightop': ('#A32A2C', .8)}
INDIGO = ('#26364F', .8)
TOPS = ['tee', 'hoodie', 'trackjacket', 'bomber', 'varsity']
CHIN = {'pria': 330, 'wanita': 318}
SOLE = {'lowsneaker': 20, 'hightop': 18, 'gum': 19}      # tebal sol yang warnanya tetap
lab = lambda rgb: cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
goal_of = lambda h: lab(np.array([[[int(h[i:i + 2], 16) for i in (1, 3, 5)]]]))[0, 0]
ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)

def cloth(model, name, v, alpha):
    """1 di kain yang diwarnai; kulit, rambut, tali, garis, dan sol tetap."""
    yy, xx = np.mgrid[:1600, :900]
    L, a, b = np.moveaxis(v, -1, 0)
    m = np.ones(L.shape, np.float32)
    if name in TOPS:
        # rambut dan wajah sama di semua foto; paling jelas terbaca di foto kaos krem
        pic = np.asarray(Image.open(DIR / f'{model}-tee.webp').convert('RGBA'))
        tee, there = lab(pic[..., :3]), pic[..., 3] > 128
        near = there & (yy < 440) & (np.abs(xx - 450) < 125)
        hair = near & (tee[..., 0] < 38)
        head = hair | (near & (yy < CHIN[model]))
        head = cv2.morphologyEx(head.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
        n, lb, st, _ = cv2.connectedComponentsWithStats(head)
        head = (lb == 1 + np.argmax(st[1:, 4])).astype(np.float32)
        if model == 'pria': head *= yy < CHIN[model]
        if name == 'tee': head *= np.maximum(ramp(-L, -40, -24), yy < CHIN[model])      # krem di sela rambut
        skin = ramp(a, 5, 9) * ramp(b, 4, 9) * ramp(L, 8, 16)
        if name == 'tee': skin = ramp(a, 7, 11) * ramp(b, 13, 18)
        # kuku dan garis tepi tangan ikut yang terdekat: kulit atau kain
        disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))
        on = alpha > 0
        hand = cv2.morphologyEx(((skin > .5) & on).astype(np.uint8), cv2.MORPH_OPEN, disc(5))
        rest = cv2.morphologyEx(((skin < .5) & on).astype(np.uint8), cv2.MORPH_OPEN, disc(13))
        n, lb, st, _ = cv2.connectedComponentsWithStats(rest)
        rest = np.isin(lb, [k for k in range(1, n) if st[k, 4] > 2500])
        far = lambda mask: cv2.distanceTransform((~mask).astype(np.uint8), cv2.DIST_L2, 5)
        skin = cv2.GaussianBlur(ramp(cv2.GaussianBlur(far(rest) - far(hand > 0), (0, 0), 1.6), -1.2, 1.2).astype(np.float32), (0, 0), .7)
        if name == 'hoodie' and model == 'wanita': head *= np.where(yy < 308, 1, np.where(yy > 366, 0, np.maximum(ramp(-L, -23, -15), skin)))      # tudung menutup sebagian rambut
        if name in ('trackjacket', 'varsity'): head *= 1 - ramp(-b, 3, 8)       # kerah biru di sela rambut
        m *= (1 - cv2.GaussianBlur(head, (0, 0), 1)) * (1 - skin)
        if name == 'tee': m = np.maximum(m, np.maximum(ramp(L, 74, 80) * ramp(-a, -7, -4), ramp(L, 62, 68) * ramp(-b, -15, -12)) * (yy > 440) * (yy < 860))
        if name == 'trackjacket': m *= 1 - ramp(L, 42, 56) * (np.abs(xx - 450) < 205)
        if name == 'varsity': m *= 1 - ramp(L, 34, 52)
    if name == 'trackpants': m *= 1 - ramp(L, 38, 58) * (np.abs(xx - 450) < 70) * (yy < 960)
    elif name == 'sweatpants': m *= 1 - ramp(L, 80, 87) * (np.abs(xx - 450) < 60) * (yy < 960)
    if name in SOLE:
        lit = (alpha > 200) & (L > (32 if name == 'gum' else 55))
        low = np.where(lit.any(0), 1599 - np.argmax(lit[::-1], 0), 0).astype(np.float32)
        low = cv2.GaussianBlur(low[None], (0, 0), 1.5)[0]
        m *= 1 - ramp(yy - (low[None] - SOLE[name]), -1, 1)
    if name in SOLE or name == 'runner':  # kulit pergelangan
        m *= 1 - ramp(a, 6, 10) * ramp(b, 6, 10) * (yy < 1450)
    return m * (alpha > 0)

def paint(v, m, alpha, hexa, power):
    goal = goal_of(hexa)
    mean = np.median(v[(m > .9) & (alpha > 250)], 0)
    d = (v[..., 0] - mean[0]) * power
    up, down = 96 - goal[0], goal[0] - 2
    L = goal[0] + np.where(d > 0, up * np.tanh(d / up), down * np.tanh(d / down))
    ab = goal[1:] * np.clip(L / goal[0], .35, 1.25)[..., None] + (v[..., 1:] - mean[1:]) * .18
    return np.clip(cv2.cvtColor(np.dstack([L, ab]).astype(np.float32), cv2.COLOR_LAB2RGB) * 255, 0, 255)

def job(task):
    cv2.setNumThreads(1)
    model, name = task
    im = np.asarray(Image.open(DIR / f'{model}-{name}.webp').convert('RGBA'))
    v, alpha = lab(im[..., :3]), im[..., 3]
    m = cloth(model, name, v, alpha)
    for suffix, (hexa, power) in {'-2': TO[name], **({'': INDIGO} if name == 'jeans' else {})}.items():
        rgb = im[..., :3] * (1 - m[..., None]) + paint(v, m, alpha, hexa, power) * m[..., None]
        Image.fromarray(np.dstack([rgb, alpha]).round().astype(np.uint8)).save(DIR / f'{model}-{name}{suffix}.webp', quality=86, method=5)
    return f'{model} {name}'

if __name__ == '__main__':
    args = sys.argv[1:]
    models = [m for m in ('pria', 'wanita') if m in args] or ['pria', 'wanita']
    items = [n for n in TO if n in args] or list(TO)
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(job, [(m, n) for m in models for n in items]): print(done, flush=True)
