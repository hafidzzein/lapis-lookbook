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
    if k == 3:                                  # rapikan tepi bukaan jaket
        a2 = cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), sigmaX=1.2, sigmaY=9)
        alpha[top + 60:] = np.clip((a2 - 90) * 3.2, 0, 255).astype(np.uint8)[top + 60:]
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
        plain = np.asarray(Image.open(img / f'{look}-b1.webp').convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32)
        t = np.clip((yy - (hem - 170)) / 110, 0, 1) * np.clip((x - 172) / 30, 0, 1) * np.clip((652 - x) / 30, 0, 1) * np.clip((np.abs(x - 412) - 26) / 22, 0, 1)
        rgb = rgb * (1 - t[..., None]) + plain * t[..., None]
    Image.fromarray(np.dstack([rgb.astype(np.uint8), alpha])).save(img / f'{look}-f{k}.webp', quality=86, method=4, exact=True)
    (out / f'{look}-{k}.json').write_text(json.dumps(dict(top=top, hem=int(long), cuff=cuff, rows=prof, k=k)))
