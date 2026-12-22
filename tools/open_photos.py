"""Foto baju tengah dan luar dengan bukaan tembus pandang, untuk film Lapisan: -f<k> + -h<k> -> -o<k>.webp, termasuk warna kedua."""
import pathlib
import numpy as np
from PIL import Image
from brand import CLASSIC, IMG, TAG, shift

for look in CLASSIC[1]:
    for k in (2, 3):
        dy, score = shift(IMG / f'{look}-f{k}.webp', IMG / f'{look}-h{k}.webp')
        for d in [IMG] + ([IMG / 'warna'] if k == 3 else []):
            im = Image.open(d / f'{look}-h{k}.webp')
            hang = np.asarray(im.convert('RGBA')).astype(float)
            front = np.asarray(Image.open(d / f'{look}-f{k}.webp').convert('RGBA')).astype(float)
            ys = np.clip(np.arange(hang.shape[0]) + dy, 0, front.shape[0] - 1)
            hang[..., 3] *= np.clip((front[ys, :, 3] / 255 - .5) * 32 + .5, 0, 1)
            ex = Image.Exif()
            if im.getexif().get(TAG): ex[TAG] = im.getexif()[TAG]
            Image.fromarray(hang.round().astype(np.uint8)).save(d / f'{look}-o{k}.webp', quality=84, method=6, exif=ex)
        print(look, k, dy, round(score, 2))
