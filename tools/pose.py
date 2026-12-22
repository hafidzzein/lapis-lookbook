"""Orang Lookbook dengan pose santai: assets/raw/pose/<look>-{1,2}.jpeg -> assets/img/pose/<look>.webp dan <look>-2.webp.
1 = warna pertama, 2 = warna kedua. Tinggi badan dan garis kakinya disamakan dengan foto tegaknya (assets/img/<look>-3.webp).
Volume tubuhnya untuk model 3D di akhir Lapisan: assets/img/<look>-p.png (R/G = kedalaman 16 bit, B = topeng)."""
import pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
from cutout import LOOKS, cut, raw

img = pathlib.Path(__file__).parent.parent / 'assets/img'
WARM = {'senja': (.765, 1.4, 1.6), 'tanah': (.87, 1.28, 1.42)}

def box(alpha):
    y, x = np.where(alpha > 128)
    return y.min(), y.max(), np.median(x)

def volume(look):
    """Tubuh membulat ke arah tepinya: dihitung dari siluet, lalu diteruskan ke luar supaya tepi foto tidak tertarik."""
    a = np.asarray(Image.open(img / 'pose' / f'{look}.webp').convert('RGBA'))[..., 3]
    on = (cv2.resize(a, (225, 400), interpolation=cv2.INTER_AREA) > 127).astype(np.uint8)
    d = np.minimum(cv2.distanceTransform(on, cv2.DIST_L2, 5) / 26, 1)
    h = np.sqrt(1 - (1 - d) ** 2).astype(np.float32)
    w = on.astype(np.float32)
    h = cv2.GaussianBlur(h * w, (0, 0), 5) / np.maximum(cv2.GaussianBlur(w, (0, 0), 5), 1e-3) * np.minimum(cv2.GaussianBlur(w, (0, 0), 5) * 20, 1)
    v = ((.06 + .94 * h.clip(0, 1)) * 65535).astype(np.uint16)
    Image.fromarray(np.dstack([v >> 8, v & 255, on * 255]).astype(np.uint8)).save(img / f'{look}-p.png', optimize=True)

def job(look):
    cv2.setNumThreads(1)
    top, foot, mid = box(np.asarray(Image.open(img / f'{look}-3.webp'))[..., 3])
    move = None
    for k in (1, 2):
        im = cut(raw / f'pose/{look}-{k}.jpeg', look == 'lumut', WARM.get(look)).astype(np.float32)
        if move is None:                           # kedua warna digeser sama persis supaya tidak bergoyang saat ditukar
            t, f, m = box(im[..., 3])
            s = (foot - top) / (f - t)
            move = np.float32([[s, 0, mid - m * s], [0, s, foot - f * s]])
        im[..., :3] *= im[..., 3:] / 255
        half = cv2.warpAffine(im, move * 2, (1800, 3200), flags=cv2.INTER_LINEAR)
        out = cv2.resize(half, (900, 1600), interpolation=cv2.INTER_AREA)
        out[..., :3] /= np.maximum(out[..., 3:] / 255, .004)
        Image.fromarray(out.round().clip(0, 255).astype(np.uint8)).save(img / 'pose' / f'{look}{"-2" if k == 2 else ""}.webp', quality=86, method=5)
    volume(look)
    return f'{look} skala {move[0, 0]:.3f}'

if __name__ == '__main__':
    (img / 'pose').mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(job, LOOKS): print(done, flush=True)
