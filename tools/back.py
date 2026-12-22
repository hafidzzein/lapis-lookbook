"""Tekstur punggung tiap baju dari kain bagian depannya -> <look>-b<k>.webp. Pakai: back.py <look>"""
import pathlib, sys
import cv2
import numpy as np
from PIL import Image
img = pathlib.Path(__file__).parent.parent / 'assets/img'
look = sys.argv[1]; rng = np.random.default_rng(7)
P, O = 112, 40                                            # ukuran tambalan dan tumpang tindihnya
for k in (1, 2, 3):
    g = np.asarray(Image.open(img / f'{look}-g{k}.webp').convert('RGBA')).astype(np.float32)
    rgb, a = g[..., :3], g[..., 3]
    H, W = a.shape
    dep = np.asarray(Image.open(img / f'{look}-d{k}.png'))
    full = cv2.resize(dep[..., 2], (W, H), interpolation=cv2.INTER_LINEAR) > 128
    puff = cv2.resize(((dep[..., 0].astype(np.float32) * 256 + dep[..., 1]) / 65535), (W, H))
    # tutup lubang kecil di topeng (sekitar kerah dan ketiak)
    n, lab, st, _ = cv2.connectedComponentsWithStats((dep[..., 2] < 128).astype(np.uint8), connectivity=4)
    holes = np.isin(lab, [i for i in range(1, n) if st[i, 4] < 160 and st[i, 0] > 0 and st[i, 1] > 0]).astype(np.uint8)
    dep = dep.copy(); dep[..., 2][cv2.dilate(holes, np.ones((5, 5))) > 0] = 255
    Image.fromarray(dep).save(img / f'{look}-d{k}.png')
    busy = (look, k) in (('malam', 2), ('tanah', 2), ('lumut', 3))     # rajut dan jaket yang banyak detailnya
    sig = 12 if busy else 24
    solid = (a > 250).astype(np.float32)
    low = cv2.GaussianBlur(rgb * solid[..., None], (0, 0), sig) / np.maximum(cv2.GaussianBlur(solid, (0, 0), sig), .02)[..., None]
    mean = np.median(rgb[solid > 0], axis=0)
    flat = rgb - low + mean                               # tenunan tanpa bayangan besar
    # tambalan bersih: seluruhnya kain, tanpa kancing, saku, atau jahitan
    inside = cv2.erode(solid, np.ones((P + 1, P + 1)), anchor=(0, 0), borderValue=0)
    dev = np.abs(flat - mean).mean(2)
    cost = cv2.boxFilter(cv2.GaussianBlur(dev, (0, 0), 4) ** 2, -1, (P, P), anchor=(0, 0), borderType=cv2.BORDER_REPLICATE)
    ys, xs = np.where(inside[:H - P, :W - P] > 0)
    c = cost[ys, xs]
    good = c <= np.quantile(c, 1 if (look, k) == ('malam', 3) else .02 if busy else .12)
    ys, xs = ys[good], xs[good]
    syn, wsum = np.zeros_like(rgb), np.zeros((H, W, 1), np.float32)
    ramp = np.clip(np.minimum(np.arange(P) + 1, P - np.arange(P)) / O, 0, 1)
    ramp = ramp ** 2 * (3 - 2 * ramp); win = (ramp[:, None] * ramp[None])[..., None].astype(np.float32)
    top, bot = np.where(full.any(1))[0][[0, -1]]
    for y in range(max(0, top - 20), bot + 20, P - O):
        for x in range(0, W, P - O):
            h, w = min(P, H - y), min(P, W - x)
            if h < 8 or w < 8: continue
            pool = np.where(np.abs(ys - y) < 10)[0] if (look, k) == ('malam', 3) else np.arange(len(ys))
            if len(pool) == 0: pool = np.arange(len(ys))
            have = wsum[y:y + h, x:x + w] > 0
            best, bc = None, 1e18
            for j in rng.choice(pool, min(50, len(pool)), replace=False):
                p = flat[ys[j]:ys[j] + h, xs[j]:xs[j] + w]
                e = (((syn[y:y + h, x:x + w] / np.maximum(wsum[y:y + h, x:x + w], 1e-3) - p) ** 2) * have).sum()
                if e < bc: bc, best = e, p
            syn[y:y + h, x:x + w] += best * win[:h, :w]; wsum[y:y + h, x:x + w] += win[:h, :w]
    syn = syn / np.maximum(wsum, 1e-3); syn[wsum[..., 0] < 1e-3] = mean
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # bayangan lembut + lipatan halus di punggung
    folds = cv2.GaussianBlur(rng.normal(size=(H, W)).astype(np.float32), (0, 0), sigmaX=22, sigmaY=80); folds /= folds.std()
    shade = (.8 + .2 * np.clip(puff * 1.25, 0, 1)) * (1 + .028 * folds)
    if k == 1:                                                # kemeja: terangnya rata sampai ujung bawah
        shade = .98 * (1 + .028 * folds)
        lum = cv2.GaussianBlur(syn.mean(2).astype(np.float32), (0, 0), 70); syn = np.clip(syn * (np.percentile(lum[top + 100:bot], 80) / np.maximum(lum, 1))[..., None], 0, 255)
    syn = syn * shade[..., None]
    torso = np.clip((xx - 150) / 46, 0, 1) * np.clip((674 - xx) / 46, 0, 1)
    if k == 3 and look == 'senja': torso = np.where(yy > 1000, 1, torso)
    if (look, k) == ('kabut', 2): torso[:] = 1
    w = torso[..., None]
    out = rgb * (1 - w) + syn * w
    def seam(m, d): return cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.6)[..., None] * d
    dark = np.zeros((H, W, 1), np.float32)
    neck = top + 44
    curve = neck + 62 - ((xx - 412) / 150) ** 2 * 46          # kerah / rib leher
    if look != 'kabut' or k != 2: dark += seam((np.abs(yy - curve) < 2) & (np.abs(xx - 412) < 165), .5)
    if k == 3 and look in ('senja', 'kabut', 'tanah'): dark += seam((np.abs(xx - 412) < 1.8) & (yy > curve) & (yy < bot), .38)
    out = np.clip(out * (1 - dark), 0, 255).astype(np.uint8)
    Image.fromarray(out).resize((630, 1162), Image.LANCZOS).save(img / f'{look}-b{k}.webp', quality=80, method=4)
    print(look, k, len(ys), flush=True)
# orang: siluet foto -> peta kedalaman badan
a = np.asarray(Image.open(img / f'{look}-3.webp').convert('RGBA'))[..., 3]
s = cv2.resize(a, (450, 800), interpolation=cv2.INTER_AREA) > 120
d = cv2.distanceTransform(s.astype(np.uint8), cv2.DIST_L2, 5) * 2
t = np.clip(d / 95, 0, 1)
h = cv2.GaussianBlur(np.sqrt(1 - (1 - t) ** 2).astype(np.float32), (0, 0), 6)
v = (np.clip(h, 0, 1) * 65535).astype(np.uint16)
Image.fromarray(np.dstack([v >> 8, v & 255, s * 255]).astype(np.uint8)).resize((225, 400), Image.NEAREST).save(img / f'{look}-p.png')
