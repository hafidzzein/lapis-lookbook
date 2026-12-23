// Angka di ikon tas, dan baju yang melayang masuk ke dalamnya
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function showBag(n) {
  document.querySelectorAll('[data-bag-count]').forEach(el => {
    el.textContent = el.dataset.bagCount = n;
    el.parentElement.setAttribute('aria-label', `Buka tas, isinya ${n} barang`);
  });
}

// from = kotak tempat baju berangkat. Di dalam dialog, tujuannya ikon tas milik dialog itu.
export async function flyToBag(src, from, scope, count) {
  const bag = (scope ?? document.querySelector('.site-header')).querySelector('.bag');
  if (still.matches || !from.width) return showBag(count());
  const img = new Image();
  img.src = src;
  img.alt = '';
  img.className = 'flyer';
  const h = Math.min(from.height, innerHeight * 0.6), w = h * 0.62, to = bag.querySelector('svg').getBoundingClientRect();
  const x0 = from.left + from.width / 2, y0 = Math.max(h / 2, Math.min(innerHeight - h / 2, from.top + from.height / 2));
  const x1 = to.left + to.width / 2, y1 = to.top + to.height / 2;
  const cx = (x0 + x1) / 2, cy = Math.max(10, Math.min(y0, y1) - 120);   // titik lengkung di atas keduanya
  img.style.width = `${w}px`;
  img.style.height = `${h}px`;
  (scope ?? document.body).append(img);
  const frames = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    return { transform: `translate(${x - w / 2}px, ${y - h / 2}px) scale(${1 - 0.94 * t ** 0.7}) rotate(${Math.sin(t * Math.PI) * 9}deg)`, opacity: t < 0.85 ? 1 : (1 - t) / 0.15 };
  });
  try {
    await img.animate(frames, { duration: 850, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' }).finished;
  } catch { /* animasi dibatalkan */ }
  img.remove();
  showBag(count());
  bag.animate([{ scale: 1 }, { scale: 1.35, offset: 0.35 }, { scale: 0.9, offset: 0.7 }, { scale: 1 }], { duration: 450, easing: 'ease-out' });
}
