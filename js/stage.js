import { renderFigure } from './figure.js';
import { createPeople } from './people3d.js';

const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SWIPE = 40;

export function initStage(root, { looks, store, bag, onBagChange }) {
  const track = root.querySelector('[data-track]');
  const panel = root.querySelector('[data-panel]');
  const word = root.querySelector('[data-word]');
  const counter = root.querySelector('[data-counter]');
  const $ = name => panel.querySelector(`[data-${name}]`);
  const half = Math.floor(looks.length / 2);
  let addedTimer, dragged = false;

  const models = looks.map((look, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'model';
    b.append(renderFigure(look, 3));
    b.addEventListener('click', () => { if (!dragged) store.set(i); });
    track.append(b);
    return b;
  });

  $('sizes').innerHTML = SIZES.map(s =>
    `<label class="size"><input type="radio" name="size" value="${s}"${s === 'M' ? ' checked' : ''}><span>${s}</span></label>`).join('');

  function render(active) {
    const look = looks[active];
    const css = document.documentElement.style;
    Object.entries(look.theme).forEach(([k, v]) => css.setProperty(`--${k}`, v));
    document.querySelector('meta[name=theme-color]').content = look.theme.bg;

    models.forEach((m, i) => {
      const pos = ((i - active + half + looks.length) % looks.length) - half;
      // Yang pindah dari ujung ke ujung tidak meluncur melintasi panggung: hilang, lalu muncul pelan di sisi lain
      const across = Math.abs(pos - m.dataset.pos) > half;
      if (across) m.style.transition = 'none';
      m.dataset.pos = pos;
      if (across) {
        m.offsetWidth;
        m.style.transition = '';
        m.animate([{ opacity: 0 }, {}], { duration: 600, easing: 'ease-out' });
      }
      m.setAttribute('aria-label', pos ? `Pilih look ${looks[i].name}` : `Look ${looks[i].name}, sedang dipilih`);
      m.setAttribute('aria-pressed', String(!pos));
    });
    word.textContent = look.name;
    word.getAnimations().forEach(a => a.cancel());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      word.animate([{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    counter.textContent = `${active + 1} dari ${looks.length}`;
    $('name').textContent = look.name;
    $('description').textContent = look.description;
    $('colors').innerHTML = look.colors.map((c, i) =>
      `<label class="swatch"><input type="radio" name="color" value="${c.name}"${i ? '' : ' checked'}><span style="--dot:${c.hex}"></span><b class="sr">${c.name}</b></label>`).join('');
    $('color-name').textContent = look.colors[0].name;
    $('items').innerHTML = look.items.map(i => `<li><strong>${i.name}</strong><span>${i.material}</span></li>`).join('');
    resetAdd();
  }

  function resetAdd() {
    clearTimeout(addedTimer);
    $('add').textContent = 'Masukkan look ke tas';
    $('status').textContent = '';
  }

  $('colors').addEventListener('change', e => { $('color-name').textContent = e.target.value; });
  $('add').addEventListener('click', () => {
    const size = panel.querySelector('[name=size]:checked').value;
    onBagChange(bag.add(looks[store.get()].id, size));
    $('add').textContent = 'Sudah masuk tas';
    $('status').textContent = `Look ${looks[store.get()].name} ukuran ${size} masuk ke tas.`;
    clearTimeout(addedTimer);
    addedTimer = setTimeout(resetAdd, 2200);
  });

  root.querySelector('[data-prev]').addEventListener('click', store.prev);
  root.querySelector('[data-next]').addEventListener('click', store.next);

  // Kaca pembesar kain di model yang aktif
  const lens = root.querySelector('[data-lens]');
  const ZOOM = 2.6, hideLens = () => lens.classList.remove('is-on');
  track.addEventListener('pointermove', e => {
    const look = looks[store.get()], img = models[store.get()].querySelector('img');
    if (e.pointerType !== 'mouse' || e.buttons || !img) return hideLens();
    const r = img.getBoundingClientRect(), t = track.parentElement.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < r.width * 0.2 || x > r.width * 0.8 || y < r.height * 0.18 || y > r.height * 0.97) return hideLens();
    const half = lens.offsetWidth / 2;
    lens.style.backgroundImage = `url(${look.images[2]})`;
    lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
    lens.style.backgroundPosition = `${half - x * ZOOM}px ${half - y * ZOOM}px`;
    lens.style.transform = `translate(${e.clientX - t.left - half}px, ${e.clientY - t.top - half}px)`;
    lens.classList.add('is-on');
  });
  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') track.style.setProperty('--px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
  });
  track.addEventListener('pointerleave', hideLens);
  store.subscribe(hideLens);

  let startX = null;
  track.addEventListener('pointerdown', e => { startX = e.clientX; dragged = false; });
  window.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) < SWIPE) return;
    dragged = true;
    dx < 0 ? store.next() : store.prev();
    setTimeout(() => { dragged = false; });
  });
  window.addEventListener('pointercancel', () => { startX = null; });

  window.addEventListener('keydown', e => {
    if (e.target.closest?.('input') || e.altKey || e.ctrlKey || e.metaKey) return;
    const { top, bottom } = track.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) return;
    if (e.key === 'ArrowRight') store.next();
    if (e.key === 'ArrowLeft') store.prev();
  });

  store.subscribe(render);
  render(store.get());

  // Model hidup menggantikan foto diam begitu siap; kalau gagal, fotonya tetap tampil
  if (looks.every(l => l.hasPhotos) && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    createPeople(track, { looks, slots: models.map((el, i) => ({ el, look: looks[i] })), onLost: () => root.classList.remove('is-alive') })
      .then(() => root.classList.add('is-alive'))
      .catch(e => console.warn('Model 3D tidak tersedia, memakai foto biasa.', e));
  }
}
