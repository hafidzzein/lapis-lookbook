"""Sepatu 3D di Koleksi: fotonya dipisah jadi sepatu depan dan belakang, masing-masing diberi kedalaman.
assets/img/sepatu/<id>[-2].webp -> <id>[-2]-3d.webp (900x1240: depan di atas, belakang di bawah) dan <id>-z.png (kedalaman 16 bit di R/G).
Jalankan sesudah shoes.py."""
import pathlib
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image

out = pathlib.Path(__file__).parent.parent / 'assets/img/sepatu'
W, H = 900, 620
PITCH = np.radians(25)                           # kamera foto melihat turun kira-kira 25 derajat
GAPS = {'lowsneaker': (210, 78), 'gum': (210, 78), 'runner': (220, 76), 'hightop': (232, 68)}      # jarak sepatu belakang di gambar
NEAR, FAR = 60, -760                             # jangkauan kedalaman di berkas
# garis luar sepatu depan yang menutupi sepatu belakang, dari ujung jari ke lidah
EDGE = {
    'lowsneaker': [(191, 520), (195, 507), (202, 496), (213, 482), (222, 474), (233, 464), (242, 457), (254, 450), (268, 440), (280, 434), (292, 430), (300, 423), (310, 413), (330, 402), (345, 393), (346, 386), (355, 376), (368, 374), (380, 376), (388, 368), (384, 361), (392, 353), (403, 348), (410, 352), (430, 338), (425, 331), (435, 321), (445, 319), (451, 325), (470, 308), (463, 299), (475, 289), (482, 288), (488, 292), (508, 273), (500, 267), (512, 256), (520, 256), (525, 259), (543, 243), (537, 237), (545, 227), (555, 222), (562, 215), (575, 208), (588, 214), (600, 204), (615, 191), (627, 187), (640, 190), (660, 202), (680, 218), (698, 238)],
    'gum': [(197, 509), (207, 495), (212, 488), (220, 477), (228, 469), (237, 463), (246, 457), (255, 451), (275, 440), (300, 431), (325, 417), (345, 402), (357, 390), (372, 378), (387, 378), (397, 372), (392, 363), (403, 352), (417, 353), (428, 335), (442, 322), (453, 330), (464, 305), (477, 291), (490, 300), (502, 270), (515, 258), (522, 265), (538, 240), (552, 225), (572, 213), (585, 217), (607, 203), (618, 190), (630, 189), (653, 198), (677, 217), (700, 242)],
    'runner': [(195, 517), (203, 490), (207, 477), (223, 453), (243, 437), (260, 427), (303, 407), (352, 388), (360, 377), (378, 365), (377, 357), (387, 351), (395, 354), (418, 332), (425, 320), (440, 313), (458, 317), (457, 297), (465, 287), (480, 277), (493, 272), (507, 252), (507, 243), (523, 235), (532, 233), (531, 213), (543, 208), (560, 195), (580, 196), (600, 183), (615, 163), (628, 151), (650, 155), (660, 163), (658, 175), (653, 188), (670, 200), (690, 223)],
    'hightop': [(199, 513), (209, 498), (222, 475), (243, 458), (280, 437), (323, 418), (363, 402), (361, 392), (382, 380), (380, 373), (390, 366), (400, 370), (412, 362), (406, 353), (420, 345), (435, 348), (440, 338), (433, 332), (443, 323), (457, 323), (465, 315), (477, 317), (472, 305), (487, 299), (498, 298), (496, 287), (508, 274), (523, 272), (532, 262), (525, 255), (540, 245), (555, 240), (562, 222), (570, 212), (567, 193), (565, 180), (575, 172), (583, 143), (592, 117), (600, 103), (620, 95), (630, 85), (643, 73), (663, 75), (703, 92)],
}

def smooth(v, s): return cv2.GaussianBlur(np.float32(v)[None], (0, 0), s, borderType=cv2.BORDER_REPLICATE)[0]

def fill(values, ok):
    """Isi di luar topeng dengan nilai terdekat di dalamnya."""
    lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
    seat = np.zeros(lab.max() + 1, np.int64); seat[lab[ok]] = np.flatnonzero(ok)
    return values.reshape(-1, *values.shape[2:])[seat[lab]]

def shape(front):
    """Kedalaman sepatu depan. Tumpuan di lantai: makin tinggi di gambar makin jauh. Di atasnya sisi tegak, lalu bagian atas yang rebah."""
    cols = np.where(front.any(0))[0]; x0, x1 = cols[0], cols[-1]
    xs = np.arange(W)
    low = np.interp(xs, cols, [np.where(front[:, x])[0].max() for x in cols]); top = np.interp(xs, cols, [np.where(front[:, x])[0].min() for x in cols])
    hull = cv2.convexHull(np.float32(np.dstack([xs[x0:x1 + 1], low[x0:x1 + 1]]))[0])[:, 0]     # lekukan sol tidak ikut jadi gelombang
    hull = hull[np.argsort(hull[:, 0])]; keep = [p for p in hull if p[1] >= np.interp(p[0], [x0, x1], [low[x0], low[x1]]) - 1]
    low = np.interp(xs, *np.float32(keep).T)
    low, top = smooth(low, 14), smooth(top, 30)
    yy = np.mgrid[:H, :W][0].astype(np.float32)
    ground = (low - low.max()) / np.tan(PITCH)
    tall = np.maximum(low - top, 40)
    v = np.clip((low - yy) / tall, 0, 1.15)
    wall = np.interp(xs, [430, 720], [.34, .78])            # jari kaki cepat rebah, tumit tegak
    up, back = np.tan(PITCH), -1.15
    over = np.maximum(v - wall, 0); span = np.maximum(1.0 - wall, .15)
    z = ground + tall * (up * np.minimum(v, wall) + up * over + (back - up) * np.minimum(over, span) ** 2 / (2 * span) + (back - up) * np.maximum(over - span, 0))
    r = 30.0
    d = np.clip(cv2.distanceTransform(np.pad(front, 1).astype(np.uint8), cv2.DIST_L2, 5)[1:-1, 1:-1] / r, 0, 1)
    return cv2.GaussianBlur((z - r * 1.3 * (1 - np.sqrt(1 - (1 - d) ** 2))).astype(np.float32), (0, 0), 3)

def job(name):
    cv2.setNumThreads(1)
    pics = {t: np.asarray(Image.open(out / f'{name}{t}.webp').convert('RGBA')).astype(np.float32) for t in ('', '-2')}
    a = pics[''][..., 3]
    e, GAP = EDGE[name], GAPS[name]
    poly = [(150, 640), (186, 560)] + e + [(e[-1][0] + 2, -10), (910, -10), (910, 640)]
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(np.float32(poly) * 16)], 255, lineType=cv2.LINE_AA, shift=4)
    mask = cv2.GaussianBlur(m, (0, 0), .8).astype(np.float32) / 255
    solid = a > 128
    front, rear = solid & (mask > .5), solid & (mask < .5)
    z = fill(shape(front), front)
    # sol sambungannya dinaikkan di dekat jari kaki sampai segaris dengan sol sepatu belakang yang terlihat
    low = lambda m, x: np.median([np.where(m[:, i])[0].max() for i in x if m[:, i].any()])
    x0 = int(np.where(front.any(0))[0].min())
    lift = max(0, low(front, range(x0 + GAP[0] - 4, x0 + GAP[0] + 8)) - GAP[1] - low(rear, range(x0 - 14, x0 - 2)))
    yy, xx = np.mgrid[:H, :W].astype(np.float32)
    ease = np.clip((x0 + 260 - xx) / 260, 0, 1)
    dy = GAP[1] + lift * ease * ease * (3 - 2 * ease)
    warp = lambda v: cv2.remap(np.float32(v), np.float32(xx + GAP[0]), np.float32(yy + dy), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    zr = warp(z) - GAP[1] / np.tan(PITCH)
    # sepatu belakang diteruskan sedikit ke balik sepatu depan, supaya tidak bolong saat diputar
    hidden = warp(front) > .5
    near = cv2.dilate(front.astype(np.uint8), np.ones((5, 5))) > 0
    for tail, pic in pics.items():
        rgb = fill(pic[..., :3], solid & (a > 250))
        twin = warp(fill(pic[..., :3], front & (a > 250)))
        w = cv2.GaussianBlur(cv2.dilate(near.astype(np.uint8), np.ones((9, 9))).astype(np.float32), (0, 0), 4)[..., None]
        back = rgb * (1 - w) + twin * .9 * w
        whole = cv2.GaussianBlur((hidden & near | rear).astype(np.float32), (0, 0), 1)
        ar = np.maximum(a * (1 - mask), np.clip(whole * 2 - .5, 0, 1) * 255 * near)
        lone = cv2.morphologyEx((ar > 90).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7)))      # benang tipis di tepi potongan
        ar = ar * cv2.GaussianBlur(cv2.dilate(lone, np.ones((5, 5))).astype(np.float32), (0, 0), .8)
        atlas = np.vstack([np.dstack([rgb, a * mask]), np.dstack([back, ar])])
        im = Image.fromarray(atlas.round().clip(0, 255).astype(np.uint8))
        for q in (84, 76, 68):
            im.save(out / f'{name}{tail}-3d.webp', quality=q, method=5)
            if (out / f'{name}{tail}-3d.webp').stat().st_size <= 150_000: break
    both = np.vstack([z, zr])
    small = cv2.resize(np.clip((both - FAR) / (NEAR - FAR), 0, 1), (180, 248), interpolation=cv2.INTER_AREA) * 65535
    Image.fromarray(np.dstack([small // 256, small % 256, small * 0]).astype(np.uint8)).save(out / f'{name}-z.png', optimize=True)
    return name, 'naik', lift, 'depan', z[front].min().round(), z[front].max().round(), 'belakang', zr[rear].min().round(), zr[rear].max().round()

if __name__ == '__main__':
    with ProcessPoolExecutor(4) as pool:
        for done in pool.map(job, EDGE): print(*done, flush=True)
