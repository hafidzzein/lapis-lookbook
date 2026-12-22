"""Warna kedua untuk baju luar -> assets/img/warna/<look>-{3,f3,b3,h3,o3}.webp. Lipatan dan bayangan kain dipertahankan.
Pakai: recolor.py [look ...]"""
import pathlib, sys
import cv2
import numpy as np
from PIL import Image

img = pathlib.Path(__file__).parent.parent / 'assets/img'
(img / 'warna').mkdir(exist_ok=True)
# warna tujuan, kekuatan lipatan
TO = {'senja': ('#46301F', .75), 'malam': ('#BFAC8C', 1.5), 'kabut': ('#232C3D', .75), 'tanah': ('#262120', .7), 'lumut': ('#B0946E', 1.0)}
# Puffer hitam di atas rajut gelap: garis bukaannya ditandai tangan (koordinat foto orang 900x1600)
OPEN = {'malam': [(400, 225), (400, 250), (391, 268), (389, 292), (385, 312), (384, 334), (392, 360), (400, 382), (405, 412), (410, 440), (411, 480), (411, 560), (410, 600), (406, 650), (401, 690), (399, 720), (395, 760), (391, 800), (385, 832), (450, 900),
                  (518, 832), (516, 800), (515, 780), (513, 740), (511, 700), (508, 670), (503, 640), (500, 600), (499, 560), (497, 480), (496, 432), (500, 410), (504, 382), (511, 360), (517, 340), (517, 300), (513, 285), (508, 262), (502, 245), (502, 225)]}
K = 900 / 1444
lab = lambda rgb: cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2LAB)
unlab = lambda v: np.clip(cv2.cvtColor(v.astype(np.float32), cv2.COLOR_LAB2RGB) * 255, 0, 255)

for look in sys.argv[1:] or TO:
    hexa, power = TO[look]
    goal = lab(np.array([[[int(hexa[i:i + 2], 16) for i in (1, 3, 5)]]]))[0, 0]
    g = np.asarray(Image.open(img / f'{look}-g3.webp').convert('RGBA'))
    inside = cv2.erode((g[..., 3] > 200).astype(np.uint8), np.ones((15, 15))) > 0
    mean = np.median(lab(g[..., :3])[inside], 0)

    def paint(rgb):
        v = lab(rgb); d = v[..., 0] - mean[0]
        # sorotan ditekan pelan di ujung atas, bayangan tidak boleh jadi hitam rata
        up, down = (96 - goal[0]), goal[0] - 2
        d = d * power
        L = goal[0] + np.where(d > 0, up * np.tanh(d / up), down * np.tanh(d / down))
        chroma = np.clip(L / goal[0], .35, 1.25)[..., None]
        ab = goal[1:] * chroma + (v[..., 1:] - mean[1:]) * .18
        return unlab(np.dstack([L, ab]))

    # 1 di dalam bukaan depan; b = baris teratas potongan foto
    def opening(w, h, model=False, b=0):
        m = np.zeros((h * 4, w * 4), np.uint8)
        if look in OPEN:
            q = np.float32(OPEN[look])
            if not model: q = q / K - (306, 400 + b)
            cv2.fillPoly(m, [np.int32(q * 4)], 255)
        return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

    def save(name, rgb, a, q=86):
        Image.fromarray(np.dstack([rgb, a]).round().astype(np.uint8)).save(img / 'warna' / f'{look}-{name}.webp', quality=q, method=5, exact=True)

    for name in ('f3', 'b3', 'h3', 'o3'):
        im = np.asarray(Image.open(img / f'{look}-{name}.webp').convert('RGBA'))
        out, al = paint(im[..., :3]), im[..., 3].astype(np.float32)
        h, w = al.shape
        if name == 'f3' and look in OPEN:                  # alpha f3 = jarak ke tepi
            o = opening(w, h) > .5
            gap = cv2.distanceTransform((~o).astype(np.uint8), cv2.DIST_L2, 5) - cv2.distanceTransform(o.astype(np.uint8), cv2.DIST_L2, 5)
            al = np.minimum(al, np.clip(.5 + gap / 32, 0, 1) * 255)
        if name in ('h3', 'o3'):
            lining = np.asarray(Image.open(img / f'{look}-d3.png').split()[2].resize((840, 1550), Image.LANCZOS))
            whole = np.maximum(g[..., 3], lining)
            top = int(np.where((whole > 60).sum(1) > 6)[0].min())
            o = opening(w, h, b=top)
            if name == 'o3': al = al * (1 - o)
            else:                                          # dalaman gelapnya digambar ulang
                own = (g[top:top + h, :, 3] / 255. * (1 - o))[..., None]
                dark = np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)]) * .34 * np.linspace(.6, 1, 1550)[top:top + h, None, None]
                out = out * own + dark * (1 - own)
        save(name, out, al)

    # orangnya: hanya di dalam garis baju luar
    im = np.asarray(Image.open(img / f'{look}-3.webp').convert('RGBA'))
    M = np.float32([[K, 0, 306 * K], [0, K, 400 * K]])
    mask = cv2.warpAffine(g[..., 3].astype(np.float32) / 255, M, (900, 1600), flags=cv2.INTER_AREA)
    if look in OPEN:
        yy, xx = np.mgrid[:1600, :900]
        mask[(yy > 243) & (yy < 330) & (((xx > 325) & (xx < 402)) | ((xx > 502) & (xx < 575)))] = 1      # kerah tegak di belakang leher
        mask[(yy > 825) & (xx > 535) & (xx < 601)] = 0
        mask = cv2.GaussianBlur(mask, (0, 0), .7) * (1 - opening(900, 1600, True))
    # pinggir luar dan sisa garis tipis berwarna lama ikut diwarnai
    near = cv2.dilate(mask, np.ones((9, 9)))
    rim = cv2.dilate((im[..., 3] < 200).astype(np.uint8), np.ones((7, 7))) > 0
    v = lab(im[..., :3])
    alike = np.exp(-(np.linalg.norm(v[..., 1:] - mean[1:], axis=-1) / 7) ** 2) * (np.abs(v[..., 0] - mean[0]) < 26)
    skin = (v[..., 1] > 9) & (look in ('malam', 'kabut'))
    if look in ('senja', 'tanah', 'lumut'): mask = np.maximum(mask, near * alike)
    if look != 'lumut': mask = np.where(rim & ~skin & (np.abs(v[..., 0] - mean[0]) < 30), np.maximum(mask, near), mask)
    mask = mask[..., None]
    save('3', im[..., :3] * (1 - mask) + paint(im[..., :3]) * mask, im[..., 3])
    print(look, mean.round(), goal.round(), flush=True)
