"""Logo LAYERS (tiga L) di baju, celana, dan sepatu. Ditempel di berkas jadi, mengikuti terang-gelap kainnya.
Jalankan paling akhir, sesudah semua alat foto lain; sesudah ini jalankan shoe_depth.py untuk sepatu 3D.
Berkas yang sudah berlogo diberi tanda dan dilewati, jadi aman dijalankan berulang."""
import pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image
from shoe_depth import EDGE

root = pathlib.Path(__file__).parent.parent / 'assets'
IMG, TAG = root / 'img', 0x010E
SS = 8                                           # logo digambar besar dulu, baru dikecilkan

def poly(shapes, w, h, k):
    m = np.zeros((int(h * k), int(w * k)), np.uint8)
    for s in shapes: cv2.fillPoly(m, [np.int32(np.float32(s) * k)], 255)
    return m
# gap = celah antar garis; versi kecil celahnya lebih lebar supaya tetap terbaca
def mark(gap=10):
    t = (100 - 2 * gap) / 5 if gap > 10 else 20 - (gap - 10) * .4
    s = t + gap
    L = lambda o, end: [(o, 0), (o + t, 0), (o + t, 100 - o - t), (100, 100 - o - t), (100, 100 - o), (o, 100 - o)]
    return poly([L(0, 0), L(s, 0), L(2 * s, 0)], 100, 100, 6)
MARK, SMALL = mark(), mark(13)
WORD = np.asarray(Image.open(root / 'logo/tulisan.png'))[..., 3]
def lockup():
    w = WORD.shape[1]; m = cv2.resize(MARK, (int(w * .36),) * 2, interpolation=cv2.INTER_AREA)
    out = np.zeros((m.shape[0] + 60 + WORD.shape[0], w), np.uint8)
    x = (w - m.shape[1]) // 2; out[:m.shape[0], x:x + m.shape[1]] = m; out[-WORD.shape[0]:] = WORD
    return out
LOCK = lockup()

def warp(logo, size, cx, cy, width, turn=0, slant=0, squash=1, flip=False):
    """Logo selebar `width` di (cx, cy); turn = putaran derajat, slant = miring, squash = tinggi relatif."""
    if flip: logo = logo[:, ::-1]
    h, w = logo.shape; k = width / w
    a = np.radians(turn); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]]) @ np.array([[1, np.tan(np.radians(slant))], [0, 1]]) @ np.diag([k, k * squash])
    t = np.array([cx, cy]) - R @ np.array([w / 2, h / 2])
    M = np.float32(np.column_stack([R, t])) * 3; W, H = size
    big = cv2.warpAffine(cv2.GaussianBlur(logo, (0, 0), max(.1, .18 / k)), M, (W * 3, H * 3), flags=cv2.INTER_AREA)
    return cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255

rgbof = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
def stamp(pic, m, ink=None, power=.92, relief=.16):
    """ink None = benang sewarna kain, sedikit lebih terang atau gelap."""
    rgb = pic[..., :3]
    if m.sum() < 20: raise ValueError('logo jatuh di luar gambar')
    grey = cv2.cvtColor(np.clip(rgb, 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32) + 6
    here = float((grey * m).sum() / max(m.sum(), 1e-3))
    if ink is None:
        mean = (rgb * m[..., None]).sum((0, 1)) / max(m.sum(), 1e-3)
        ink = np.clip(mean * .62 if here > 150 else mean * 1.25 + 42, 0, 255); power = .85
    fold = np.clip(cv2.GaussianBlur(grey, (0, 0), 1.2) / here, .55, 1.35) ** (.95 if here > 70 else .55)
    # tepi jahitan: sisi kiri atas menangkap cahaya, sisi kanan bawah teduh
    soft = cv2.GaussianBlur(m, (0, 0), .8)
    edge = (np.roll(soft, (1, 1), (0, 1)) - np.roll(soft, (-1, -1), (0, 1))) * -relief * 255 * .5
    col = np.clip(ink * fold[..., None] + edge[..., None], 0, 255)
    pic[..., :3] = rgb * (1 - m[..., None] * power) + col * m[..., None] * power
    return pic

def patch(pic, size, cx, cy, w, h, flip):
    """Label kulit kecil di pinggang belakang."""
    m = np.zeros((size[1] * 4, size[0] * 4), np.uint8)
    cv2.rectangle(m, (int((cx - w / 2) * 4), int((cy - h / 2) * 4)), (int((cx + w / 2) * 4), int((cy + h / 2) * 4)), 255, -1)
    m = cv2.resize(m, size, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    shade = cv2.GaussianBlur(np.roll(m, 2, 0), (0, 0), 2)[..., None] * .35
    pic[..., :3] *= 1 - shade
    pic[..., :3] = pic[..., :3] * (1 - m[..., None]) + rgbof('#8A5B36') * m[..., None]
    return stamp(pic, warp(SMALL, size, cx, cy, h * .62, flip=flip), rgbof('#3B2314'), .9)

def edit(path, work, quality=86):
    im = Image.open(path)
    if im.getexif().get(TAG) == 'LAYERS': return 0
    mode = 'RGBA' if 'A' in im.getbands() else 'RGB'
    pic = np.asarray(im.convert(mode)).astype(np.float32).copy()
    pic = work(pic, (im.width, im.height))
    ex = Image.Exif(); ex[TAG] = 'LAYERS'
    Image.fromarray(pic.round().clip(0, 255).astype(np.uint8)).save(path, quality=quality, method=5, exact=True, exif=ex)
    return 1

LIGHT, DARK = rgbof('#EFE9DD'), rgbof('#23211F')
# (x, y, lebar) di foto 900x1600; tinta untuk warna pertama dan kedua
TOPS = {
    'pria': {'tee': (450, 495, 104), 'hoodie': (450, 604, 92), 'trackjacket': (512, 440, 25), 'bomber': (516, 484, 26), 'varsity': (510, 490, 46)},
    'wanita': {'tee': (452, 482, 98), 'hoodie': (452, 580, 88), 'trackjacket': (528, 424, 23), 'bomber': (524, 484, 25), 'varsity': (512, 490, 44)},
}
INK = {'tee': (DARK, LIGHT), 'hoodie': (LIGHT, DARK), 'trackjacket': (LIGHT, LIGHT), 'bomber': (LIGHT, LIGHT), 'varsity': (LIGHT, LIGHT),
       'jeans': (LIGHT, LIGHT), 'cargo': (LIGHT, DARK), 'trackpants': (LIGHT, LIGHT), 'sweatpants': (DARK, DARK),
       'lowsneaker': (DARK, LIGHT), 'runner': (DARK, LIGHT), 'gum': (rgbof('#24304A'), LIGHT), 'hightop': (rgbof('#A32A2C'), LIGHT)}
LEGS = {'pria': {'jeans': (532, 1012, 20, -7), 'cargo': (532, 1012, 20, -7), 'trackpants': (534, 1008, 24, -7), 'sweatpants': (536, 1010, 24, -7)},
        'wanita': {'jeans': (518, 975, 20, -9), 'cargo': (518, 975, 20, -9), 'trackpants': (520, 970, 24, -9), 'sweatpants': (522, 972, 24, -9)}}
# baju klasik di rak: kain 840x1550
CLASSIC = {1: {'senja': (551, 317), 'malam': (545, 330), 'kabut': (549, 303), 'tanah': (560, 287), 'lumut': (552, 330)},
           2: {'senja': (552, 335), 'malam': (556, 305), 'kabut': (540, 345), 'tanah': (556, 305), 'lumut': (548, 330)},
           3: {'senja': (618, 505), 'malam': (592, 282), 'kabut': (610, 347), 'tanah': (560, 362), 'lumut': (588, 325)}}
# sepatu depan: x, y, lebar, putaran, miring, tinggi; jarak = letak sepatu belakang
SHOES = {'lowsneaker': ((662, 384, 92, -20, -12, .9), (-210, -76)), 'gum': ((742, 366, 54, -20, -12, .95), (-210, -76)),
         'runner': ((752, 343, 30, -12, -10, .95), (-220, -75)), 'hightop': ((690, 398, 92, -19, -10, .92), (-232, -67))}

def shift(front, back):
    """Geseran tegak dari kain -f ke foto datar -h/-o, dicari dari tenunan dan jahitannya sendiri."""
    a, b = (np.asarray(Image.open(p).convert('RGB').convert('L')).astype(np.float32) for p in (front, back))
    a, b = (v - cv2.GaussianBlur(v, (0, 0), 12) for v in (a, b))
    _, s, _, at = cv2.minMaxLoc(cv2.matchTemplate(a[:1100, 240:670], b[260:760, 250:660], cv2.TM_CCOEFF_NORMED))
    assert at[0] == 10 and at[1] >= 260, (back.name, at, s)
    return at[1] - 260, s

def susun(model):
    n = 0
    for name, (x, y, w) in TOPS[model].items():
        for i, tail in enumerate(('', '-2')):
            logo = LOCK if name in ('tee', 'hoodie') else MARK if name == 'varsity' else SMALL
            n += edit(IMG / f'susun/{model}-{name}{tail}.webp', lambda p, s: stamp(p, warp(logo, s, x, y, w), INK[name][i]))
    for name, (x, y, w, t) in LEGS[model].items():
        for i, tail in enumerate(('', '-2')):
            n += edit(IMG / f'susun/{model}-{name}{tail}.webp', lambda p, s: stamp(p, warp(SMALL, s, x, y, w, t), INK[name][i], .85))
    return f'susun {model}: {n}'

def rack(name):
    n, d = 0, IMG / 'celana'
    x, y, w = (548, 520, 38)
    for i, tail in enumerate(('', '-2')):
        f, h, b = (d / f'{name}-{k}{tail}.webp' for k in 'fhb')
        dy, score = shift(f, h) if Image.open(h).getexif().get(TAG) != 'LAYERS' else (0, 1)
        n += edit(h, lambda p, s: stamp(p, warp(SMALL, s, x, y - dy, w, -5), INK[name][i], .85))
        n += edit(f, lambda p, s: stamp(p, warp(SMALL, s, x, y, w, -5), INK[name][i], .85), 84)
        if name in ('jeans', 'cargo'): n += edit(b, lambda p, s: patch(p, s, 366, 92, 58, 36, True), 80)
        else: n += edit(b, lambda p, s: stamp(p, warp(SMALL, s, 395, 165, 28, flip=True), INK[name][i], .85), 80)
    return f'celana {name}: {n} (geser {dy}, cocok {score:.2f})'

def classic(look):
    n, note = 0, []
    for k in (1, 2, 3):
        x, y = CLASSIC[k][look]; w = 26 if (look, k) != ('kabut', 3) else 20
        for d in [IMG] + ([IMG / 'warna'] if k == 3 else []):
            f = d / f'{look}-f{k}.webp'
            if Image.open(f).getexif().get(TAG) == 'LAYERS': continue
            dy, score = shift(IMG / f'{look}-f{k}.webp', IMG / f'{look}-h{k}.webp') if d == IMG else (dy, score)       # -o dan warna kedua memakai potongan yang sama
            note.append(f'{k}:{dy}/{score:.2f}')
            for kind in ('h', 'o') if k > 1 else ('h',):
                p = d / f'{look}-{kind}{k}.webp'
                n += edit(p, lambda q, z: stamp(q, warp(SMALL, z, x, y - dy, w)))
            n += edit(f, lambda q, z: stamp(q, warp(SMALL, z, x, y, w)))
    return f'klasik {look}: {n} {" ".join(note)}'

def shoe(name):
    n, ((x, y, w, t, sl, sq), (gx, gy)) = 0, SHOES[name]
    e = EDGE[name]; over = np.zeros((620, 900), np.uint8)
    cv2.fillPoly(over, [np.int32(np.float32([(150, 640), (186, 560)] + e + [(e[-1][0] + 2, -10), (910, -10), (910, 640)]) * 16)], 255, lineType=cv2.LINE_AA, shift=4)
    behind = 1 - over.astype(np.float32) / 255
    for i, tail in enumerate(('', '-2')):
        def work(p, s):
            m = warp(MARK if w > 60 else SMALL, s, x + gx, y + gy, w * .97, t, sl, sq) * behind
            if m.sum() > 20: stamp(p, m, INK[name][i], .9, .1)      # bisa tertutup seluruhnya oleh sepatu depan
            stamp(p, warp(MARK if w > 60 else SMALL, s, x, y, w, t, sl, sq), INK[name][i], .9, .1)
            if name == 'hightop':                # label di lidah
                stamp(p, warp(SMALL, s, 436, 53, 25, 14, 4) * behind, INK[name][i], .9, .1)
                stamp(p, warp(SMALL, s, 665, 107, 27, 14, 4), INK[name][i], .9, .1)
            return p
        n += edit(IMG / f'sepatu/{name}{tail}.webp', work, 88)
    return f'sepatu {name}: {n}'

def run(task): cv2.setNumThreads(1); return task[0](task[1])

if __name__ == '__main__':
    jobs = [(susun, m) for m in TOPS] + [(rack, n) for n in ('jeans', 'cargo', 'trackpants', 'sweatpants')] + [(classic, l) for l in CLASSIC[1]] + [(shoe, n) for n in SHOES]
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(run, jobs): print(done, flush=True)
