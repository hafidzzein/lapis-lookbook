"""Hapus latar hijau/magenta dari assets/raw -> PNG transparan (folder argumen 1).
Argumen berikutnya: nama look yang diproses (kosong = semua)."""
import sys, pathlib
import numpy as np
from PIL import Image
from scipy import ndimage as nd

LOOKS = ['senja', 'malam', 'kabut', 'tanah', 'lumut']
raw = pathlib.Path(__file__).parent.parent / 'assets/raw'

def cut(path, magenta, warm):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    key = (np.minimum(r, b) - g) / (np.maximum(r, b) + 12) if magenta else (g - np.maximum(r, b)) / (g + 12)
    # area gelap (rambut, celana hitam) sering bersemu warna latar: abaikan selisih yang kecil
    diff = np.minimum(r, b) - g if magenta else g - np.maximum(r, b)
    key = nd.gaussian_filter(key * np.clip((diff - 9) / 14, 0, 1), .7)
    # kekuatan warna latar setempat, diisi ke area badan
    sure = nd.binary_erosion(key > .16, iterations=6)
    s8, k8 = sure[::8, ::8].astype(np.float32), key[::8, ::8]
    w = nd.gaussian_filter(s8, 5) + 1e-5
    small = np.where(w > 1e-3, nd.gaussian_filter(s8 * k8, 5) / w, np.median(k8[s8 > 0]))
    local = nd.zoom(small, 8, order=1, grid_mode=True, mode='nearest')[:key.shape[0], :key.shape[1]]
    alpha = 1 - np.clip((key / np.maximum(local, .1) - .12) / .62, 0, 1)
    # hanya badan utama, lubang bintik ditutup
    lab, n = nd.label(alpha > .5)
    body = lab == (np.argmax(nd.sum(alpha > .5, lab, range(1, n + 1))) + 1)
    alpha *= nd.binary_dilation(body, iterations=4)
    holes, n = nd.label(alpha < .5)
    size = nd.sum(alpha < .5, holes, range(1, n + 1))
    for i in np.where(size < 250)[0]: alpha[holes == i + 1] = 1
    # buang pantulan warna latar
    if magenta:
        ex = np.clip(np.minimum(r, b) - g, 0, None); edge = nd.gaussian_filter((alpha < .97).astype(np.float32), 5) > .02
        r = np.where(edge, r - ex, r); b = np.where(edge, b - ex, b)
    else:
        g = np.minimum(g, np.maximum(r, b) * .5 + (r + b) * .25)
    if warm:                                    # kain cokelat: netralkan sisa rona hijau
        lim, lo, hi = warm
        t = np.clip((r / (b + 1) - lo) / (hi - lo), 0, 1)
        g = g + (np.minimum(g, r * lim) - g) * t
    return np.dstack([r, g, b, alpha * 255]).clip(0, 255).astype(np.uint8)

if __name__ == '__main__':
    out = pathlib.Path(sys.argv[1]); out.mkdir(exist_ok=True)
    for look in sys.argv[2:] or LOOKS:
        for k in (1, 2, 3):
            im = cut(raw / f'{look} {k}.jpeg', look == 'lumut', {'senja': (.765, 1.4, 1.6), 'tanah': (.87, 1.28, 1.42)}.get(look))
            Image.fromarray(im).save(out / f'{look}-{k}.png', compress_level=1)
            ys, xs = np.where(im[..., 3] > 128)
            print(look, k, 'y', ys.min(), ys.max(), 'x', xs.min(), xs.max(), flush=True)
