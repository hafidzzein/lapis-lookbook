"""Potong foto Susun Setelan jadi lapisan -> assets/img/susun/<model>-<barang>.webp (900x1600, bingkai yang sama).
Urutan tumpukan dari belakang: sepatu, celana, atasan. Atasan memuat kepala, lengan, dan tangan.
Pakai: outfit_layers.py [wanita|pria] [barang ...]"""
import pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
from cutout import cut, raw

out = pathlib.Path(__file__).parent.parent / 'assets/img/susun'
TOPS = ['tee', 'hoodie', 'trackjacket', 'bomber', 'varsity']
SETS = {'jeans': 'lowsneaker', 'cargo': 'runner', 'trackpants': 'gum', 'sweatpants': 'hightop'}
FILES = {'jeans': 'jeans-sneakers', 'cargo': 'cargo-runner', 'trackpants': 'trackpants-gum', 'sweatpants': 'sweatpants-hightop'}
S = 1512 / 900                                  # semua angka di bawah memakai ukuran 900x1600
WAIST = {'pria': (740, 754), 'wanita': (668, 684)}         # garis pinggang di samping dan di tengah
CX = {'pria': 450, 'wanita': 440}               # sumbu pinggul
# ujung celana kaki kiri dan kanan: titik tertinggi (di atas lidah sepatu) dan terendah
HEM = {'pria': {'jeans': ((1422, 1433), (1422, 1433)), 'cargo': ((1415, 1426), (1420, 1431)), 'trackpants': ((1418, 1429), (1421, 1431)), 'sweatpants': ((1376, 1402), (1374, 1407))},
       'wanita': {'jeans': ((1410, 1423), (1417, 1431)), 'cargo': ((1410, 1421), (1420, 1434)), 'trackpants': ((1406, 1419), (1412, 1427)), 'sweatpants': ((1366, 1411), (1371, 1417))}}
HEM_TO = (1433, 1437)                           # titik tertinggi ujung celana sesudah disamakan, kiri dan kanan
SPLIT = 485                                     # batas kaki kiri dan kanan
STRETCH_FROM = 960
px = lambda v: int(round(v * S))

def save(name, rgba):
    a = rgba[..., 3:].astype(np.float32) / 255
    pre = np.dstack([rgba[..., :3] * a, a])
    small = cv2.resize(pre, (900, 1600), interpolation=cv2.INTER_AREA)
    al = small[..., 3:]
    rgb = np.where(al > .004, small[..., :3] / np.maximum(al, .004), 0)
    im = Image.fromarray(np.dstack([rgb, al * 255]).round().clip(0, 255).astype(np.uint8))
    for q in (86, 80, 74, 66):
        im.save(out / f'{name}.webp', quality=q, method=5)
        if (out / f'{name}.webp').stat().st_size <= 150_000: break

def split(rgb, seeds, y0, y1):
    """GrabCut di antara baris y0 dan y1. seeds: 0 pasti bukan, 1 pasti, 2 mungkin bukan, 3 mungkin."""
    m = seeds[y0:y1].copy()
    cv2.grabCut(cv2.cvtColor(rgb[y0:y1], cv2.COLOR_RGB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    return (m & 1).astype(bool)

def biggest(mask, keep=1):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    order = np.argsort(-st[1:, cv2.CC_STAT_AREA])[:keep] + 1
    return np.isin(lab, order)

soft = lambda mask: cv2.GaussianBlur(mask.astype(np.float32), (0, 0), .8)

def pants_and_shoes(model, name):
    im = cut(raw / f'{model} {FILES[name]}.jpeg', False, None)
    rgb, alpha = im[..., :3].copy(), im[..., 3]
    h, w = alpha.shape
    yy, xx = np.mgrid[:h, :w] / S
    side, mid = WAIST[model]
    left, right = HEM[model][name]
    cx = CX[model]
    leg = xx < SPLIT
    hi, lo, to = (np.where(leg, a, b).astype(np.float32) for a, b in (*zip(left, right), HEM_TO))
    first, last = px(min(left[0], right[0]) - 40), px(max(left[1], right[1]) + 45)
    # sepatu putih memantulkan hijau: bagian dalamnya dibuat padat lagi
    foot = cv2.morphologyEx(((alpha > 60) & (yy > hi - 60)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((21, 21)))
    outside = biggest(foot == 0)
    alpha = np.where(cv2.erode((~outside).astype(np.uint8), np.ones((9, 9)), borderValue=1) * (yy > hi - 40) > 0, 255, alpha)
    body = alpha > 128
    line = mid - (mid - side) * np.clip(np.abs(xx - cx) / 125, 0, 1) ** 2      # pinggang melengkung
    seeds = np.where((yy > line) & (np.abs(xx - cx) < 150), 3, 2).astype(np.uint8)
    seeds[(yy > line + 12) & (np.abs(xx - cx) < 122)] = 1
    seeds[(yy < line - 14) | ((np.abs(xx - cx) > 175) & (yy < 970))] = 0
    seeds[~body] = 0
    pants = body & (yy > 990) & (yy < hi - 40)
    a, b = px(side - 40), px(1000)
    seeds[(yy > 985) & body] = 1
    pants[a:b] = split(rgb, seeds, a, b)
    # ujung celana dan sepatu
    a, b = first, last
    seeds = np.where(yy < (hi + lo) / 2, 3, 2).astype(np.uint8)
    seeds[yy < hi - 6] = 1
    seeds[yy > lo + 5] = 0
    if name == 'sweatpants':                       # lidah high-top yang putih menjorok ke atas keliman
        white = cv2.GaussianBlur(rgb.min(2), (0, 0), 2) > 196
        seeds[white & (yy > hi - 14)] = 0
    seeds[~body] = 0
    pants[a:b] = split(rgb, seeds, a, b)
    if name == 'sweatpants':                       # serpihan lidah sepatu yang teduh
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 45))
        pants[a - 60:b] = cv2.morphologyEx(pants[a - 60:b].astype(np.uint8), cv2.MORPH_OPEN, k, borderValue=0) > 0
        pants[a - 60:a - 20] = body[a - 60:a - 20]
    pants = biggest(pants)
    pants = cv2.morphologyEx(pants.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
    pants = biggest(cv2.morphologyEx(pants, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))))

    shoes = body & ~pants & (yy > hi - 8)
    shoes = biggest(shoes, 2)
    keep = cv2.dilate(shoes.astype(np.uint8), np.ones((5, 5))).astype(bool) & ~pants
    shoe, shoe_a = rgb.copy(), np.where(keep, alpha, 0)
    for x in np.where(shoes.any(0))[0]:            # bagian atas sepatu diteruskan sedikit ke dalam celana
        t = int(np.argmax(shoes[:, x]))
        if t > px(lo[0, x] + 12) or not pants[t - 5, x]: continue
        shoe[t - px(12):t + 6, x] = rgb[t + 6, x]
        shoe_a[t - px(12):t + 6, x] = 255
    shoe_a = shoe_a * (yy > to - 12)           # lebih atas dari ini selalu tertutup celana
    save(f'{model}-{SETS[name]}', np.dstack([shoe, shoe_a]))

    # bekas tangan dan manset di sisi celana diisi kain, di dalam garis samping yang diluruskan
    fill = np.zeros_like(pants)
    y0, y1 = px(side + 75), px(1000)
    for left in (True, False):
        edge = lambda y: (np.where(pants[y])[0].min() if left else np.where(pants[y])[0].max())
        x0, x1 = np.median([edge(y) for y in range(y0 - 12, y0)]), np.median([edge(y) for y in range(y1, y1 + 12)])
        for y in range(y0, y1):
            x = int(x0 + (x1 - x0) * (y - y0) / (y1 - y0)); e = int(edge(y))
            if left and x < e: fill[y, x:e + 2] = True
            if not left and x > e: fill[y, e - 1:x] = True
            # celah di antara jari juga menjadi kain
            near = slice(max(0, min(x, e)), e + px(48)) if left else slice(e - px(48), max(x, e))
            fill[y, near] |= ~pants[y, near]
    grow = cv2.dilate(fill.astype(np.uint8), np.ones((17, 17))) > 0
    patch = grow & (fill | pants)
    if patch.any():
        ys = slice(y0 - 40, y1 + 40)
        src = rgb.copy(); src[~pants] = 0
        hole = (patch | (~pants & (cv2.dilate(patch.astype(np.uint8), np.ones((25, 25))) > 0)))
        rgb[ys] = np.where(patch[ys][..., None], cv2.inpaint(src[ys], hole[ys].astype(np.uint8), 9, cv2.INPAINT_TELEA), rgb[ys])
    whole = pants | fill
    inner = cv2.erode(whole.astype(np.uint8), np.ones((9, 9))) > 0
    al = soft(whole) * np.where(fill | inner, 255, alpha)
    pic = np.dstack([rgb, al]).astype(np.float32)
    pic[..., :3] *= pic[..., 3:] / 255
    # kaki diregangkan supaya semua celana berakhir di garis yang sama
    k = (hi - STRETCH_FROM) / (to - STRETCH_FROM)
    sy = np.where(yy > STRETCH_FROM, STRETCH_FROM + (yy - STRETCH_FROM) * k, yy) * S
    pic = cv2.remap(pic, np.tile(np.arange(w, dtype=np.float32), (h, 1)), sy.astype(np.float32), cv2.INTER_CUBIC).clip(0, 255)
    pic[..., :3] /= np.maximum(pic[..., 3:] / 255, .004)
    pic[..., 3] *= cv2.resize(under_tops(model), (w, h), interpolation=cv2.INTER_LINEAR)
    save(f'{model}-{name}', pic.clip(0, 255))

def under_tops(model):
    """0 di tempat celana akan mengintip di samping badan atasan, di atas kelimannya."""
    ok = np.ones((1600, 900), np.float32)
    edge = {-1: np.zeros(1600), 1: np.full(1600, 899.)}
    for t in TOPS:
        a = np.asarray(Image.open(out / f'{model}-{t}.webp'))[..., 3] > 200
        for y in range(WAIST[model][0] - 40, 930):
            for x, step in ((335, -1), (565, 1)):
                if not a[y:y + 16, x].all(): continue       # sudut keliman yang melengkung tidak dipakai
                while 0 < x < 899 and a[y, x]: x += step
                edge[step][y] = max(edge[step][y], x + 2) if step < 0 else min(edge[step][y], x - 1)
    for y in range(1, 1600):                       # di bawah keliman celana melebar pelan, tanpa takik
        edge[-1][y] = max(edge[-1][y], edge[-1][y - 1] - .35)
        edge[1][y] = min(edge[1][y], edge[1][y - 1] + .35)
        ok[y, :int(edge[-1][y])] = 0
        ok[y, int(edge[1][y]):] = 0
    return ok

def top(model, name):
    im = cut(raw / f'{model} {name}.jpeg', False, None)
    rgb, alpha = im[..., :3].astype(np.float32), im[..., 3].astype(np.float32) / 255
    h, w = alpha.shape
    yy = np.mgrid[:h, :w][0] / S
    r, g, b = np.moveaxis(rgb, -1, 0)
    zone = yy > WAIST[model][0] - 10
    pink = np.clip(((r - g) / (r + 6) - .36) / .2, 0, 1) * np.clip((b - g) / (r + 6) / .08, 0, 1) * np.clip((r - 38) / 20, 0, 1) * zone
    # celana pink di dalam bayangan manset jadi marun gelap; di bawah manset ada kulit, jadi tidak disentuh
    cuff = (yy < WAIST[model][0] + 172) & (cv2.dilate((pink > .5).astype(np.uint8), np.ones((31, 31))) > 0)
    maroon = np.clip(((r - g) / (r + 6) - .42) / .12, 0, 1) * np.clip((r - b - 4) / 8, 0, 1) * np.clip((r - 22) / 12, 0, 1) * (zone & cuff) * (name != 'varsity')
    pink = np.maximum(pink, cv2.morphologyEx(maroon.astype(np.float32), cv2.MORPH_CLOSE, np.ones((5, 5))))
    # celah sempit di antara manset dan pinggul: latar hijaunya masih utuh di foto asli
    r0, g0, b0 = np.moveaxis(np.asarray(Image.open(raw / f'{model} {name}.jpeg').convert('RGB').resize((w, h))).astype(np.float32), -1, 0)
    green = np.clip((g0 - np.maximum(r0, b0) - 10) / 22, 0, 1) * zone
    a = alpha * (1 - pink) * (1 - green)
    if (model, name) == ('wanita', 'varsity'):     # garis navy manset kiri yang tersinari pink bukan celana
        ys, xs = slice(px(790), px(852)), slice(0, px(305))
        a[ys, xs] = np.maximum(a[ys, xs], cv2.morphologyEx(a[ys, xs], cv2.MORPH_CLOSE, np.ones((px(14), 1))))
    a[yy > 985] = 0
    thin = cv2.morphologyEx((a > .5).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
    body = biggest(np.where(zone, thin, a > .5))   # sisa garis tepi celana foto ikut terbuang
    a *= cv2.dilate(body.astype(np.uint8), np.ones((3, 3)))
    # pantulan pink di keliman dan jari
    near = cv2.GaussianBlur(cv2.dilate((pink > .5).astype(np.float32), np.ones((25, 25))), (0, 0), 5)
    ex = np.clip(np.minimum(r, b) - g, 0, None) * near
    g2, b2 = g + ex * .8, b - ex * .2
    cream = near * np.clip((b - g + 22) / 14, 0, 1) * np.clip((g - 95) / 30, 0, 1)      # kain krem, bukan kulit
    g2 = g2 + np.clip(r * .93 - g2, 0, None) * cream
    # bayangan tipis di bawah keliman, supaya atasannya tidak tampak ditempel
    shade = cv2.GaussianBlur(np.roll((a > .5).astype(np.float32), 9, 0), (0, 0), 7) * .38 * (pink > .3) * (yy < 985)
    if (model, name) == ('wanita', 'trackjacket'):   # celah 2 piksel di sebelah manset kanan tetap berupa bayangan
        gap = np.s_[px(788):px(816), px(586):px(600)]
        shade[gap] = np.maximum(shade[gap], maroon[gap] * .75)
    shade = cv2.GaussianBlur(shade.astype(np.float32), (0, 0), 1.2) * (1 - a)
    al = a + shade
    col = np.dstack([r, g2, b2]) * (a / np.maximum(al, .004))[..., None]
    save(f'{model}-{name}', np.dstack([col, al * 255]).clip(0, 255))

def job(task):
    cv2.setNumThreads(1)
    model, name = task
    (top if name in TOPS else pants_and_shoes)(model, name)
    return f'{model} {name}'

if __name__ == '__main__':
    out.mkdir(exist_ok=True)
    args = sys.argv[1:]
    models = [m for m in ('pria', 'wanita') if m in args] or ['pria', 'wanita']
    items = [n for n in TOPS + list(SETS) if n in args or SETS.get(n) in args] or TOPS + list(SETS)
    with ProcessPoolExecutor(4) as pool:
        for group in (TOPS, list(SETS)):           # celana memakai bentuk atasan yang sudah jadi
            for done in pool.map(job, [(m, n) for m in models for n in items if n in group]): print(done, flush=True)
