"""Ukur siluet baju untuk Blender dan siapkan tekstur depan (-f<k>.webp: alpha 0 hanya di bukaan leher/depan).
Pakai: profile.py <folder keluaran json> <look>"""
import json, pathlib, sys
import cv2
import numpy as np
from PIL import Image
img = pathlib.Path(__file__).parent.parent / 'assets/img'
out, look = pathlib.Path(sys.argv[1]), sys.argv[2]
HEM = {'senja': (705, 908, 1535), 'malam': (743, 888, 942), 'kabut': (733, 872, 1042), 'tanah': (778, 908, 908), 'lumut': (723, 890, 1037)}[look]
CUFF = {'senja': (992, 998, 1002), 'malam': (952, 968, 968), 'kabut': (988, 0, 958), 'tanah': (968, 968, 980), 'lumut': (995, 1002, 1005)}[look]
for k in (1, 2, 3):
    g = np.asarray(Image.open(img / f'{look}-g{k}.webp').convert('RGBA')); a = g[..., 3] > 110
    H, W = a.shape; hem, cuff, mid = HEM[k - 1], CUFF[k - 1], 412
    rows = np.where(a.sum(1) > 12)[0]; top = int(rows.min())
    alpha = np.full((H, W), 255, np.uint8); prof = []
    for y in range(top, H):
        r = a[y]
        l, q = np.where(r[:mid])[0], np.where(r[mid:])[0]
        near = len(l) and len(q) and mid - l.max() < 150 and q.min() < 150
        if not r[mid] and near and y < hem + 30: alpha[y, l.max() + 1:mid + q.min()] = g[y, l.max() + 1:mid + q.min(), 3]; r = r.copy(); r[l.max():mid + q.min() + 1] = True
        if y % 8 == 0 and r.any():
            d = np.diff(np.concatenate([[0], r.astype(np.int8), [0]])); s, e = np.where(d == 1)[0], np.where(d == -1)[0]
            runs = [(int(p), int(t)) for p, t in zip(s, e) if t - p > 10]
            if runs: prof.append([y, runs])
    alpha[:top + 70, mid - 170:mid + 170] = g[:top + 70, mid - 170:mid + 170, 3]      # bentuk kerah persis seperti foto
    # bukaan depan jaket diteruskan sampai lewat ujung bawah
    last = [y for y in range(hem - 60, hem - 20) if (alpha[y] < 128).any()]
    if k == 3 and last:
        for y in range(last[-1], H): alpha[y] = alpha[last[-1]]
    # tepi kerah dan bukaan dihaluskan, lalu digeser sedikit ke kain supaya sisa latar foto tidak ikut
    tips = [int(np.argmin([rowtop(c) for c in cs]) + cs[0]) for rowtop in [lambda c: np.argmax(g[:, c, 3] > 128) if (g[:, c, 3] > 128).any() else H] for cs in (range(mid - 160, mid - 30), range(mid + 30, mid + 160))]
    hole = (alpha < 128).astype(np.float32)
    sigma, grow = {1: (3, 3), 2: (10, 6), 3: (4, 4)}[k]
    if (look, k) == ('lumut', 2): grow = 14
    if (look, k) == ('kabut', 2): sigma = 5
    hole = cv2.GaussianBlur(hole, (0, 0), sigma) > .5
    # di luar ujung kerah, bentuk pundak diatur oleh model Blender, bukan dengan memotong kain
    solid = g[..., 3] > 128; sil = np.where(solid.any(0), solid.argmax(0), H).astype(np.float32)
    cx = np.arange(W); beyond = (cx < tips[0]) | (cx > tips[1])
    hole &= ~(beyond[None] & (np.arange(H)[:, None] < sil[None] + 14))
    if k == 3:                                  # dua tepi depan jaket menjadi garis yang mengalir
        y0 = top + 170; ys = np.arange(y0, H)
        lx = np.array([mid - np.argmax(~hole[y, mid::-1]) for y in ys], np.float32); rx = np.array([mid + np.argmax(~hole[y, mid:]) for y in ys], np.float32)
        soft = 45 if look == 'senja' else 28; push = 12 if look == 'tanah' else 5
        for e, sgn in ((lx, -1), (rx, 1)):
            q = np.pad(e, 150, mode='edge'); q = np.array([np.median(q[n - 25:n + 26]) for n in range(25, len(q) - 25)], np.float32)
            q = cv2.GaussianBlur(q[:, None], (1, 0), sigmaX=.1, sigmaY=soft)[125:125 + len(e), 0]
            t = np.clip((ys - y0) / 90, 0, 1); e[:] = e * (1 - t) + (q + sgn * push) * t
        cols = np.arange(W)[None]; mid_zone = np.abs(cols[0] - mid) < 200
        hole[y0:, mid_zone] = ((cols > lx[:, None]) & (cols < rx[:, None]))[:, mid_zone]
    # alpha menyimpan jarak ke tepi (0,5 = tepat di tepi), jadi garisnya tajam dan pinggiran kainnya bisa diberi tebal
    hole = hole.astype(np.uint8)
    if grow: hole = cv2.dilate(hole, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1,) * 2))
    hole[(np.arange(H)[:, None] < sil[None] + 14) & beyond[None]] = 0
    dist = cv2.distanceTransform(1 - hole, cv2.DIST_L2, 5) - cv2.distanceTransform(hole, cv2.DIST_L2, 5)
    alpha = (np.clip(.5 + cv2.GaussianBlur(dist, (0, 0), 2.5) / 32, 0, 1) * 255).astype(np.uint8)
    for n, sgn in ((0, -1), (1, 1)):            # tengkuk dibuat selebar bukaan, supaya tidak ada celah di balik kerah
        first = int(sil[tips[n]]) + 8
        for y in range(first, top + 160):
            if alpha[y, mid] < 128:
                line = alpha[y, mid::sgn] > 128
                if line.any(): tips[n] = (min if n == 0 else max)(tips[n], int(mid + sgn * np.argmax(line)))
        tips[n] += sgn * 3
    # sisa latar foto di celah lengan dan pinggir siluet ditutup kain polos, diterangkan agar senada dengan bagian depan
    plain = np.asarray(Image.open(img / f'{look}-b{k}.webp').convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32)
    zone = np.zeros((H, W), bool); zone[hem - 330:hem - 180, mid - 190:mid - 100] = True; zone[hem - 330:hem - 180, mid + 100:mid + 190] = True; zone &= a
    plain = np.clip(plain * np.clip(np.median(g[zone][:, :3], 0) / np.median(plain[zone], 0), .7, 1.5), 0, 255)
    core = cv2.GaussianBlur(cv2.erode((g[..., 3] > 200).astype(np.float32), np.ones((15, 15))), (0, 0), 4)
    core[:, mid - 170:mid + 170] = 1; core[:top + 150] = 1
    g = g.copy(); g[..., :3] = (g[..., :3] * core[..., None] + plain * (1 - core[..., None])).astype(np.uint8)
    # di dekat ujung bawah dan manset, kain dicerminkan ke bawah supaya tepinya bersih
    long = min(hem + 150, HEM[1] - 25) if k == 1 else hem     # kemeja di foto dimasukkan ke celana: dipanjangkan
    end = H - 1 - np.argmax(a[::-1], axis=0)
    x = np.arange(W); body = (x > 165) & (x < 659)
    def folds(line, cols, margin):
        f = np.full(W, float(line - margin)); ok = cols & (end > line - 60) & (end < line + 40)
        f[ok] = np.minimum(f[ok], end[ok] - margin)
        return cv2.GaussianBlur(cv2.erode(f[None], np.ones((1, 15))), (0, 0), 5)[0]
    yy = np.repeat(np.arange(H, dtype=np.float32)[:, None], W, 1)
    fb = folds(hem, body, 12) if k > 1 else np.full(W, hem - 95.)
    use = np.ones(W, bool) if hem > cuff + 20 else body
    m = np.where((yy > fb) & use, 2 * fb - yy, yy)
    if cuff:
        fc = folds(cuff, ~body, 14); near = (yy > fc) & ~body & (yy < cuff + 34 if hem > cuff + 20 else True)
        m = np.where(near, 2 * fc - yy, m)
    m = np.clip(m, top + 120, H - 1); m = np.where(yy < top + 200, yy, m).astype(np.float32)
    rgb = cv2.remap(g[..., :3].astype(np.float32), np.repeat(x[None].astype(np.float32), H, 0), m, cv2.INTER_LINEAR)
    if k == 1:                                  # bagian tambahan kemeja memakai kain polos, kecuali jalur kancing
        t = np.clip((yy - (hem - 170)) / 110, 0, 1) * np.clip((x - 172) / 30, 0, 1) * np.clip((652 - x) / 30, 0, 1) * np.clip((np.abs(x - 412) - 26) / 22, 0, 1)
        rgb = rgb * (1 - t[..., None]) + plain * t[..., None]
    Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha])).save(img / f'{look}-f{k}.webp', quality=86, method=4, exact=True)
    (out / f'{look}-{k}.json').write_text(json.dumps(dict(top=top, hem=int(long), cuff=cuff, tips=tips, sil=[float(v) for v in cv2.GaussianBlur(sil[None], (0, 0), 3)[0]], rows=prof, k=k)))
