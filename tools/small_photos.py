"""Versi kecil dari foto yang tampil kecil di halaman: assets/img/<x>.webp -> assets/img/kecil/<x>.webp.
Jalankan sesudah semua alat foto lain."""
import pathlib
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

img = pathlib.Path(__file__).parent.parent / 'assets/img'
GROUPS = {                                       # pola berkas -> lebar
    '*-h[123].webp': 480, '*-o[23].webp': 480, 'warna/*-[ho]3.webp': 480, 'celana/*-h*.webp': 480, 'pose/*.webp': 540,
    **{f'sepatu/{s}{t}.webp': 480 for s in ('lowsneaker', 'runner', 'gum', 'hightop') for t in ('', '-2')},
    '*-[fb][123].webp': 420, 'warna/*-[fb]3.webp': 420, 'celana/*-[fb]*.webp': 420,      # kain 3D
}

def job(task):
    f, wide = task
    im, to = Image.open(f), img / 'kecil' / f.relative_to(img)
    im.resize((wide, round(im.height * wide / im.width)), Image.LANCZOS).save(to, quality=80, method=4)
    return f.stat().st_size, to.stat().st_size

if __name__ == '__main__':
    for d in ('warna', 'celana', 'pose', 'sepatu'): (img / 'kecil' / d).mkdir(parents=True, exist_ok=True)
    tasks = [(f, wide) for pattern, wide in GROUPS.items() for f in sorted(img.glob(pattern))]
    with ProcessPoolExecutor(4) as pool: sizes = list(pool.map(job, tasks))
    print(len(tasks), 'foto, KB sebelum dan sesudah:', *(sum(s) // 1024 for s in zip(*sizes)))
