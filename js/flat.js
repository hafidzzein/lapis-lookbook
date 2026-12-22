// Film Lapisan: foto baju digeser dan diperbesar. Menggambar hanya saat scroll bergerak, jadi ringan di semua perangkat.
import { BOX, isLight } from './assets3d.js';
import { covered, frame, UNIT, VIEW } from './film.js';


export function createFlat(host, { state, view }) {
  const imgs = state.map(() => Object.assign(new Image(), { alt: '', draggable: false, className: 'flat' }));
  const WIDE = isLight() ? 420 : 840;       // lebar dasar gambar di halaman, piksel
  const box = Object.assign(document.createElement('div'), { className: 'flats' }), sway = Object.assign(document.createElement('div'), { className: 'sway' });
  imgs.forEach(i => { i.style.width = `${WIDE}px`; });
  sway.append(...imgs);
  box.append(sway);
  host.append(box);
  let look = null, w = 1, h = 1;

  function refresh() {
    if (!look || !w || !h) return;
    const cam = frame(look.cuts, view, w / h), px = h / (VIEW * cam.d);      // piksel layar per satuan adegan
    box.style.transform = `perspective(1600px) rotateY(${(view.ry * 24).toFixed(2)}deg)`;
    imgs.forEach((img, i) => {
      const s = state[i], [top, len] = look.cuts.pieces[i], high = img.naturalHeight / (img.naturalWidth || 1) * BOX.w || 1;
      const k = UNIT * px * (s.slim + (1 - s.slim) * 0.4), x = w / 2 - cam.x * px, y = h / 2 - (s.y - cam.y) * px;
      const up = (top + len - high - BOX.cy) * k;                                  // foto rak dipotong tepat di atas dan bawah baju
      const seen = s.dim > 0.01 && y + up < h && y + up + high * k > 0;
      img.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen) return;
      const hide = covered(look.cuts, state, i);
      img.style.clipPath = hide ? `polygon(${[[33, 0], [66, 0], [73.5, 12], [73.5, 100], [25, 100], [25, 12]].map(([X, Y]) => `${((X > 50 ? 100 : 0) * (1 - hide) + X * hide).toFixed(1)}% ${Y}%`).join(', ')})` : 'none';     // lengan dan pundak dalam disembunyikan
      img.style.opacity = s.dim;
      img.style.transform = `translate3d(${(x - BOX.cx * k).toFixed(1)}px, ${(y + up).toFixed(1)}px, 0) scale(${(k * BOX.w / WIDE).toFixed(4)})`;
    });
  }
  const resize = () => { w = host.clientWidth; h = host.clientHeight; refresh(); };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  return {
    refresh, box,
    async setLook(next) {
      look = next;
      imgs.forEach((img, i) => { img.src = next.opens[i]; });
      await Promise.all(imgs.map(i => i.decode().catch(() => {})));
      resize();
    },
    destroy() { sizes.disconnect(); box.remove(); },
  };
}
