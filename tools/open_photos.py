# Foto baju tengah dan luar dengan bukaan tembus pandang, untuk film Lapisan: -f<k> + -h<k> -> -o<k>.webp
import glob, os, re, struct
import numpy as np
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'assets', 'img')
for path in sorted(glob.glob(os.path.join(D, '*-h[23].webp'))):
    look, k = re.search(r'(\w+)-h(\d)\.webp$', path).groups()
    hang = np.asarray(Image.open(path).convert('RGBA')).astype(float)
    front = np.asarray(Image.open(os.path.join(D, f'{look}-f{k}.webp')).convert('RGBA')).astype(float)
    raw = open(os.path.join(D, f'{look}-m{k}.bin'), 'rb').read()
    n, _, top, _ = struct.unpack('4I', raw[:16])
    length = -np.frombuffer(raw, np.int16, n * 3, 16).reshape(-1, 3)[:, 1].min() / 8
    y0 = int(round(top + length - hang.shape[0]))
    ys = np.clip(np.arange(hang.shape[0]) + y0, 0, front.shape[0] - 1)
    gap = np.clip((front[ys, :, 3] / 255 - 0.5) * 32 + 0.5, 0, 1)
    hang[..., 3] *= gap
    out = Image.fromarray(hang.round().astype(np.uint8), 'RGBA')
    out.save(os.path.join(D, f'{look}-o{k}.webp'), quality=82, method=6)
