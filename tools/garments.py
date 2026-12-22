"""Pisahkan tiap baju dari foto potongan -> assets/img/<look>-<k>.webp (model), -g<k>.webp (baju), -d<k>.png (kedalaman).
Pakai: garments.py <folder potongan> <look>"""
import sys, pathlib
import cv2
import numpy as np
from PIL import Image

src, look = pathlib.Path(sys.argv[1]), sys.argv[2]
out = pathlib.Path(__file__).parent.parent / 'assets/img'
X0, X1, Y0, Y1 = 340, 1180, 460, 2010            # kotak yang sama untuk semua baju
# hem, manset, kerah atas, kotak pasti-bukan-baju [x0,x1,y0,y1]
P = {
 'senja': {3: (1995, 1462, 560, [(690,790,460,1200),(705,770,1200,2010)]), 2: (1368, 1458, 600, [(690,810,460,655)]), 1: (1165, 1452, 562, [(715,785,460,610)])},
 'malam': {3: (1402, 1428, 480, [(715,800,460,1300),(690,800,1360,2010)]), 2: (1348, 1428, 520, [(700,800,460,565)]), 1: (1203, 1412, 490, [(715,785,460,530)])},
 'kabut': {3: (1502, 1418, 545, [(712,805,460,1330),(690,810,1330,2010)]), 2: (1332, 0, 560, [(715,785,460,700),(400,480,700,1460),(1040,1110,700,1460)]), 1: (1193, 1448, 545, [(715,785,460,590)])},
 'tanah': {3: (1368, 1440, 490, [(705,815,460,1360)]), 2: (1368, 1428, 530, [(700,800,460,590)]), 1: (1238, 1428, 490, [(715,785,460,560)])},
 'lumut': {3: (1497, 1465, 560, [(730,800,460,1500)]), 2: (1350, 1462, 590, [(700,800,460,660)]), 1: (1183, 1455, 575, [(705,795,460,590)])},
}[look]

for k, (hem, cuff, top, bans) in P.items():
    im = np.asarray(Image.open(src / f'{look}-{k}.png'))
    Image.fromarray(im[60:2628, 34:1478]).resize((900, 1600), Image.LANCZOS).save(out / f'{look}-{k}.webp', quality=86, method=4)
    c = im[Y0:Y1, X0:X1]; a = c[..., 3]
    H, W = a.shape
    yy, xx = np.mgrid[Y0:Y1, X0:X1]
    solid = cv2.erode((a > 200).astype(np.uint8), np.ones((9, 9)))
    dist = cv2.distanceTransform((a > 128).astype(np.uint8), cv2.DIST_L2, 5)
    m = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    m[(yy > top) & (yy < hem)] = cv2.GC_PR_FGD
    arm = (xx < 500) | (xx > 1012)
    if cuff: m[arm & (yy > hem) & (yy < cuff)] = cv2.GC_PR_FGD
    chest = (((xx > 540) & (xx < 640)) | ((xx > 880) & (xx < 980))) & (yy > 740) & (yy < hem - 50)
    m[chest & (solid > 0)] = cv2.GC_FGD
    if cuff: m[arm & (yy > 760) & (yy < cuff - 40) & (solid > 0) & (dist > 14)] = cv2.GC_FGD
    m[(yy < top + 8) | (a < 40)] = cv2.GC_BGD
    m[yy > max(hem, cuff) + 8] = cv2.GC_BGD
    m[(~arm) & (yy > hem + 10)] = cv2.GC_BGD
    if hem > cuff: m[arm & (yy > hem + 10)] = cv2.GC_BGD
    for x0, x1, y0, y1 in bans: m[(xx >= x0) & (xx < x1) & (yy >= y0) & (yy < y1)] = cv2.GC_BGD
    if (look, k) in (('tanah', 3), ('tanah', 2), ('lumut', 2), ('senja', 3), ('lumut', 3)):          # kerah kemeja yang terang
        lim, low = {'tanah3': (150, 610), 'tanah2': (150, 720), 'lumut2': (188, 700), 'senja3': (165, 760), 'lumut3': (165, 760)}[look + str(k)]
        collar = cv2.dilate(((c[..., :3].min(2) > lim) & (yy < low) & (xx > 640) & (xx < 870)).astype(np.uint8), np.ones((9, 9)))
        m[collar > 0] = cv2.GC_BGD
    if (look, k) == ('kabut', 2):                                       # tepi ketiak rompi
        ed = np.interp(yy[:, 0], [620, 720, 850, 1000, 1100, 1200, 1335], [513, 515, 532, 548, 540, 522, 512])[:, None]
        m[(xx < ed) | (xx > 1504 - ed)] = cv2.GC_BGD
    small = cv2.resize(m, (W // 2, H // 2), interpolation=cv2.INTER_NEAREST)
    rgb = c[..., :3].copy(); rgb[a < 40] = (0, 200, 0)
    cv2.grabCut(cv2.resize(rgb[..., ::-1].copy(), (W // 2, H // 2), interpolation=cv2.INTER_AREA), small, None, np.zeros((1, 65)), np.zeros((1, 65)), 5, cv2.GC_INIT_WITH_MASK)
    fg = ((small == 1) | (small == 3)).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
    fg = np.isin(lab, [i for i in range(1, n) if st[i, 4] > 4000]).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - fg)     # tutup lubang kecil di kain
    for i in range(1, n):
        if st[i, 4] < 700: fg[lab == i] = 1
    soft = cv2.GaussianBlur(cv2.resize(fg.astype(np.float32), (W, H), interpolation=cv2.INTER_LINEAR), (0, 0), 3)
    soft = np.clip((soft - .42) / .3, 0, 1)
    ga = (soft * a).astype(np.uint8)
    skin = np.zeros((H, W), bool)
    if look == 'senja' and k == 3:              # bagian coat yang tertutup tangan: salin kain di sebelahnya
        f = c[..., :3].astype(np.float32).copy()
        t = np.clip((yy - 1455) / 195, 0, 1)
        for sign, edge in ((1, 488 - 14 * t), (-1, 1016 + 14 * t)):
            inside = sign * (xx - edge)
            sleeve = (yy < 1466) & (inside < 18)
            zone = (yy > 1440) & (yy < 1665) & (inside > 0) & (inside < 105) & ~sleeve
            w = np.clip((105 - inside) / 25, 0, 1) * np.clip((yy - 1440) / 14, 0, 1) * np.clip((1665 - yy) / 25, 0, 1) * zone
            f = f * (1 - w[..., None]) + np.roll(f, -sign * 100, axis=1) * w[..., None]
            ga[zone] = 255
            ga[(yy > 1466) & (yy < 1665) & (inside <= 0) & (inside > -130)] = 0
        c = np.dstack([f.astype(np.uint8), a])
    if (look, k) in (('senja', 2), ('lumut', 2)):   # leher yang tertutup kerah kemeja
        oval = ((xx - 752) / 90) ** 2 + ((yy - 600) / 82) ** 2 > 1
        zone = oval & (yy > (588 if look == 'senja' else 612)) & (yy < 712) & (xx > 640) & (xx < 866) & (a > 250)
        skin = cv2.dilate((zone & (c[..., :3].min(2) > (208 if look == 'senja' else 205))).astype(np.uint8), np.ones((7, 7))) > 0
        if look == 'senja': skin = zone & (abs(xx - 752) > 40)
        ga[zone] = 255; ga[~oval & (yy < 690)] = 0
    # warna di luar tepi diisi warna kain terdekat supaya tidak ada garis tipis saat diputar
    known = ((ga > 230) & ~skin).astype(np.uint8)
    _, idx = cv2.distanceTransformWithLabels(1 - known, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    cols = np.zeros((idx.max() + 1, 3), np.uint8); cols[idx[known > 0]] = c[known > 0][:, :3]
    fill = np.where(known[..., None] > 0, c[..., :3], cols[idx])
    if look == 'senja' and k == 2:
        w = cv2.GaussianBlur(skin.astype(np.float32), (0, 0), 3)[..., None]
        fill = (fill * (1 - w) + cv2.GaussianBlur(fill, (0, 0), 5) * w).astype(np.uint8)
    Image.fromarray(np.dstack([fill, ga])).save(out / f'{look}-g{k}.webp', quality=86, method=4, exact=True)
    # kedalaman: siluet yang bukaannya sudah ditutup, digembungkan seperti badan
    s = cv2.resize(ga, (W // 4, H // 4), interpolation=cv2.INTER_AREA) > 100
    full = s.astype(np.uint8); mid = 103
    first = np.where(s.any(1))[0].min()
    for r in range(first + 11, min(H // 4, (hem - Y0) // 4 - 3)):       # hanya celah di tengah (leher, bukaan depan)
        if s[r, mid]: continue
        l, q = np.where(s[r, :mid])[0], np.where(s[r, mid:])[0]
        if len(l) and len(q): full[r, l.max():mid + q.min() + 1] = 1
    d = cv2.distanceTransform(np.pad(full, 1), cv2.DIST_L2, 5)[1:-1, 1:-1] * 4
    h = np.sin(np.minimum(d / 165., 1) * np.pi / 2)
    h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), 7)
    lining = cv2.GaussianBlur(cv2.erode(full, np.ones((5, 5))) * 255, (0, 0), 1.6)   # dalaman sedikit lebih kecil, tepinya halus
    v = (np.clip(h, 0, 1) * 65535).astype(np.uint16)
    Image.fromarray(np.dstack([v >> 8, v & 255, lining]).astype(np.uint8)).save(out / f'{look}-d{k}.png')
    print(look, k, 'ok', flush=True)
