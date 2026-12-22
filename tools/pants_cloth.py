"""Kain celana untuk rak Koleksi, dari foto tegak assets/raw/tegak/pria *.jpeg.
-> assets/img/celana/<id>-f.webp (depan, alpha = jarak ke tepi), -b.webp (kain belakang), -h.webp (foto datar di rak), masing-masing juga -2.
Garis siluetnya disimpan ke <folder>/<id>.json untuk tools/blender_pants.py. Pakai: pants_cloth.py <folder json>"""
import json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
import outfit_layers as ol
from outfit_colors import INDIGO, TO, lab, paint, ramp

out = pathlib.Path(__file__).parent.parent / 'assets/img/celana'
HEM = {'jeans': (1420, 1427), 'cargo': (1412, 1419), 'trackpants': (1416, 1424), 'sweatpants': (1374, 1394)}
W, H, CX, TOP = 840, 1550, 412, 60               # kotak foto baju di rak; pinggang di baris TOP
K = 1444 / 1512                                  # piksel foto mentah -> piksel foto baju

def take(name):
    """Potongan celana ukuran penuh, tanpa diregangkan dan tanpa pangkasan sisi pinggang."""
    got = {}
    ol.raw = ol.raw.parent / 'raw/tegak' if ol.raw.name != 'tegak' else ol.raw
    ol.HEM = {'pria': {name: (HEM[name], HEM[name])}}
    ol.HEM_TO = (HEM[name][0],) * 2
    ol.under_tops = lambda model: np.ones((1600, 900), np.float32)
    ol.save = lambda key, rgba: got.__setitem__(key, rgba)
    ol.pants_and_shoes('pria', name)
    return got[f'pria-{name}'].astype(np.float32)

def job(task):
    cv2.setNumThreads(1)
    name, folder = task
    im = take(name)
    im[..., :3] *= im[..., 3:] / 255
    M = np.float32([[K, 0, CX - 450 * ol.S * K], [0, K, TOP - 740 * ol.S * K]])
    im = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_AREA)
    a = im[..., 3]
    rgb = im[..., :3] / np.maximum(a[..., None] / 255, .004)
    yy, xx = np.mgrid[:H, :W]
    # garis pinggang depan melengkung ke bawah; sisa kemeja di atasnya dibuang
    solid = (a > 128) & (yy > TOP + 28 - 23 * np.clip(np.abs(xx - CX) / 200, 0, 1) ** 2)
    solid = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 3.5) > .5
    # sisi pinggul tertutup tangan di fotonya: garisnya diluruskan, kainnya dicerminkan dari dalam
    y0, y1, w = 120, (412 if name == 'cargo' else 462), 58
    ends = lambda y: (np.median([np.where(solid[j])[0].min() for j in range(y - 8, y + 8)]), np.median([np.where(solid[j])[0].max() for j in range(y - 8, y + 8)]))
    (l0, r0), (l1, r1) = ends(y0), ends(y1 + 40)
    for y in range(y0, y1 + 40):
        t = (y - y0) / (y1 + 40 - y0); bow = 5 * np.sin(np.pi * t)
        l, rr = int(l0 + (l1 - l0) * t - bow), int(r0 + (r1 - r0) * t + bow)
        solid[y, :l] = False; solid[y, rr + 1:] = False; solid[y, l:l + w] = True; solid[y, rr - w:rr + 1] = True
        if y > y1: continue
        fade = np.clip(np.arange(w + 1)[::-1] / 26, 0, 1) * np.clip(min(y - y0, y1 - y) / 24, 0, 1)
        xs = np.arange(w + 1)
        for at, src in ((l + xs, l + 2 * w - xs), (rr - xs, rr - 2 * w + xs)):
            rgb[y, at] = rgb[y, at] * (1 - fade[:, None]) + rgb[y, src] * fade[:, None]
    solid = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 3) > .5
    a = np.clip(cv2.GaussianBlur(solid.astype(np.float32), (0, 0), .9) * 255, 0, 255)
    # warna kain diteruskan ke luar tepi supaya tidak ada garis gelap di pinggir bentuk 3D
    core = cv2.erode(solid.astype(np.uint8), np.ones((9, 9))) > 0
    near = cv2.distanceTransformWithLabels((~core).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
    seat = np.zeros(near.max() + 1, np.int64); seat[near[core]] = np.flatnonzero(core)
    flat = rgb.reshape(-1, 3)
    wide = np.where(core[..., None], rgb, flat[seat[near]])
    # yang memotong bentuk 3D hanya lengkung pinggang; sisi dan ujung kaki sudah mengikuti bentuknya
    edge = yy - (TOP + 28 - 23 * np.clip(np.abs(xx - CX) / 200, 0, 1) ** 2)
    sdf = np.clip(.5 + edge / 32, 0, 1) * 255
    # belakang: kain depan dicerminkan dari sisi luar kaki, supaya kancing, ritsleting, dan tali tidak ikut
    back, half = wide.copy(), wide.copy()
    rows = []
    for y in range(H):
        x = np.where(solid[y])[0]
        if len(x) < 40: continue
        parts = np.split(x, np.where(np.diff(x) > 6)[0] + 1)
        parts = [p for p in parts if len(p) > 30]
        rows.append([y, [[int(p[0]), int(p[-1])] for p in parts]])
        if len(parts) == 1:
            l, r = parts[0][0], parts[0][-1]; w = r - l
            for x0 in range(int(l + w * .30), int(l + w * .5) + 1):
                half[y, x0] = wide[y, int(l + w * .30 - (x0 - l - w * .30) * .9)]
                half[y, l + r - x0] = wide[y, int(r - w * .30 + (x0 - l - w * .30) * .9)]
    split = next((q[0] for q in rows if q[0] > TOP + 200 and len(q[1]) > 1), rows[-1][0])           # selangkangan
    back += (half - back) * np.clip((split - 6 - yy) / 60, 0, 1)[..., None]
    # cahaya kiri dan kanan berbeda: disamakan di jahitan tengah, lalu memudar ke samping
    seam = {y: (p[0][0] + p[-1][1]) // 2 for y, p in rows if p and y < split}
    ys = np.array(sorted(seam)); mid = np.interp(np.arange(H), ys, [seam[y] for y in ys]).astype(int)
    gap = np.float32([back[y, mid[y] + 3:mid[y] + 19].mean(0) - back[y, mid[y] - 18:mid[y] - 2].mean(0) for y in range(H)])
    gap = cv2.GaussianBlur(gap[:, None], (0, 0), 9)[:, 0] * np.clip((split - np.arange(H)) / 40, 0, 1)[:, None]
    far = xx - mid[:, None]
    back = np.clip(back - gap[:, None] * (np.where(far > 0, .5, -.5) * np.exp(-(far / 60.) ** 2))[..., None], 0, 255)
    folder.mkdir(exist_ok=True); (folder / f'{name}.json').write_text(json.dumps(rows))
    v, al = lab(wide), np.full((H, W), 255, np.uint8)
    m = np.ones((H, W), np.float32)
    waist = (np.abs(xx - CX) < 115) & (yy < TOP + 330)
    if name == 'trackpants': m *= 1 - ramp(v[..., 0], 38, 58) * waist
    if name == 'sweatpants': m *= 1 - ramp(v[..., 0], 80, 87) * waist
    where = np.where(core, 255, 0).astype(np.uint8)
    tones = {'': INDIGO if name == 'jeans' else None, '-2': TO[name]}
    for tail, tone in tones.items():
        front, rear = wide, back
        if tone:
            front = wide * (1 - m[..., None]) + paint(v, m, where, *tone) * m[..., None]
            rear = paint(lab(back), np.ones_like(m), where, *tone)
        put = lambda kind, c, alpha, q: Image.fromarray(np.dstack([c, alpha]).round().clip(0, 255).astype(np.uint8)).save(out / f'{name}-{kind}{tail}.webp', quality=q, method=5, exact=True)
        put('f', front, sdf, 84)
        Image.fromarray(rear.round().clip(0, 255).astype(np.uint8)).resize((630, 1162), Image.LANCZOS).save(out / f'{name}-b{tail}.webp', quality=78, method=5)
        y0, y1 = rows[0][0], rows[-1][0] + 1
        Image.fromarray(np.dstack([front, a])[y0:y1].round().clip(0, 255).astype(np.uint8)).save(out / f'{name}-h{tail}.webp', quality=86, method=5)
    return name, rows[0], rows[len(rows) // 2], rows[-1]

if __name__ == '__main__':
    out.mkdir(exist_ok=True)
    folder = pathlib.Path(sys.argv[1])
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(job, [(n, folder) for n in HEM]): print(*done, flush=True)
