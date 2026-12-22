"""Foto produk sepatu untuk Koleksi: assets/raw/sepatu/<id>.jpeg -> assets/img/sepatu/<id>.webp dan <id>-2.webp (900x620)."""
import pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
from cutout import cut, raw
from outfit_colors import TO, lab, paint, ramp

out = pathlib.Path(__file__).parent.parent / 'assets/img/sepatu'
W, H, K = 900, 620, 880 / 1665                   # K: piksel foto 2048 -> gambar jadi, sama untuk semua sepatu
# batas atas sol yang tetap putih: sepatu depan, sepatu belakang, dan garis luar sepatu depan yang menutupinya (koordinat gambar jadi)
SOLE = {
    'lowsneaker': ([(188, 462), (205, 484), (225, 498), (250, 509), (300, 522), (350, 529), (400, 531), (450, 530), (500, 523), (550, 511), (600, 496), (650, 475), (700, 453), (750, 433), (800, 415), (850, 388), (892, 352)],
                   [(8, 380), (20, 388), (30, 403), (50, 416), (100, 427), (150, 431), (200, 431), (250, 428), (285, 420)], [(198, 484), (215, 465), (250, 444), (285, 427)]),
    'hightop': ([(190, 480), (200, 490), (220, 512), (250, 525), (300, 537), (350, 543), (400, 544), (450, 543), (500, 540), (550, 527), (600, 512), (650, 495), (700, 472), (750, 450), (800, 422), (850, 400), (890, 360)],
                [(8, 394), (15, 402), (30, 415), (50, 427), (100, 439), (150, 441), (200, 441), (250, 436), (275, 429)], [(198, 492), (215, 470), (230, 460), (250, 445), (275, 431)]),
    'gum': ([(188, 495), (192, 507), (235, 537), (284, 553), (361, 562), (437, 559), (525, 542), (612, 513), (700, 478), (787, 440), (850, 416), (892, 392)],
            [(6, 400), (11, 411), (44, 431), (98, 444), (164, 447), (224, 449), (285, 440)], [(198, 505), (215, 485), (250, 462), (285, 443)]),
}

def job(name):
    cv2.setNumThreads(1)
    im = cut(raw / f'sepatu/{name}.jpeg', False, None).astype(np.float32)
    a = im[..., 3]
    shape = cv2.morphologyEx((a > 90).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((15, 15)))
    n, lb, st, _ = cv2.connectedComponentsWithStats(1 - shape)          # pantulan hijau di kulit putih bukan lubang
    for i in range(1, n):
        if st[i, 4] < 2500: shape[lb == i] = 1
    a = np.where(cv2.erode(shape, np.ones((9, 9))) > 0, 255, a)
    # bayangan hitam di lantai dibuang; papan di halaman punya bayangannya sendiri
    dark = cv2.morphologyEx(((im[..., :3].max(2) < 40) & (a > 20)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5)))
    rim = cv2.dilate((a < 20).astype(np.uint8), np.ones((9, 9)))
    n, lb, st, _ = cv2.connectedComponentsWithStats(dark)
    floor = np.isin(lb, [i for i in range(1, n) if st[i, 4] > 400 and rim[lb == i].any()]).astype(np.uint8)
    a = np.where(cv2.dilate(floor, np.ones((7, 7))) > 0, 0, a)
    # serpihan bayangan yang menempel di bawah sol
    crumb = ((im[..., :3].max(2) < {'gum': 34, 'runner': 60}.get(name, 74)) & (a > 20)).astype(np.uint8)
    for _ in range(3):
        rim = cv2.dilate((a < 20).astype(np.uint8), np.ones((7, 7)))
        low = np.where(crumb.any(0) & (a > 20).any(0), a.shape[0] - np.argmax((a > 20)[::-1], 0), 0)
        a = np.where((crumb > 0) & (rim > 0) & (np.arange(a.shape[0])[:, None] > low[None] - 26), 0, a)
    n, lb, st, _ = cv2.connectedComponentsWithStats((a > 100).astype(np.uint8))
    a = a * cv2.dilate((lb == 1 + np.argmax(st[1:, 4])).astype(np.uint8), np.ones((3, 3)))
    a = np.minimum(a, cv2.GaussianBlur(a.astype(np.float32), (0, 0), 1.5) * 1.15)
    ys, xs = np.where(a > 128)
    im[..., 3] = a
    im[..., :3] *= a[..., None] / 255
    M = np.float32([[2 * K, 0, W - (xs.min() + xs.max()) * K], [0, 2 * K, 2 * (H - 8) - ys.max() * 2 * K]])
    big = cv2.warpAffine(im, M, (W * 2, H * 2), flags=cv2.INTER_AREA)
    im = cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)
    a = im[..., 3]
    rgb = np.clip(im[..., :3] / np.maximum(a[..., None] / 255, .004), 0, 255)
    v = lab(rgb)
    m = np.ones((H, W), np.float32)
    if name in SOLE:
        yy, xx = np.mgrid[:H, :W].astype(np.float32)
        front, rear, over = (np.interp(xx[0], *np.float32(line).T, left=l, right=r)[None] for line, l, r in zip(SOLE[name], (9999, 352, 9999), (9999, 9999, 9999)))
        below = lambda line: ramp(yy - line, -1.2, 1.2)
        rear = np.where(xx > 285, 9999, rear)
        sole = lambda d: np.maximum(below(front + d), below(rear + d) * (1 - below(over)))
        # sol gum: tepinya dibaca dari warna cokelatnya, garisnya hanya pagar
        m *= 1 - (np.maximum.reduce([sole(-14) * ramp(v[..., 2], 19, 27), below(front + 14), below(rear + 16) * (xx < 185)]) if name == 'gum' else sole(0))
    save = lambda tail, c: Image.fromarray(np.dstack([c, a]).round().clip(0, 255).astype(np.uint8)).save(out / f'{name}{tail}.webp', quality=88, method=5)
    save('', rgb)
    hexa, power = TO[name]
    save('-2', rgb * (1 - m[..., None]) + paint(v, m, a.astype(np.uint8), hexa, power + .15) * m[..., None])
    return name

if __name__ == '__main__':
    out.mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(job, ['lowsneaker', 'runner', 'gum', 'hightop']): print(done, flush=True)
