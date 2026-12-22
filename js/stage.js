import { renderFigure } from './figure.js';
import { createPeople } from './people3d.js';
import { isLite, loadImage } from './assets3d.js';
import { dress } from './data.js';
import { flyToBag } from './bag-ui.js';

const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const SWIPE = 40;

export function initStage(root, { looks, store, bag }) {
  const track = root.querySelector('[data-track]');
  const panel = root.querySelector('[data-panel]');
  const word = root.querySelector('[data-word]');
  const counter = root.querySelector('[data-counter]');
  const $ = name => panel.querySelector(`[data-${name}]`);
  const half = Math.floor(looks.length / 2);
  const worn = i => dress(looks[i], store.tone(i));
  let addedTimer, dragged = false, people = null, picked = 0;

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

  // Panggung bundar: semua orang berdiri melingkar, dan lingkarannya berputar sampai yang dipilih ada di depan
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ring = { at: store.get(), to: store.get(), v: 0, raf: 0, last: 0, held: false };
  function placeRing() {
    models.forEach((m, i) => {
      const a = (i - ring.at) / looks.length * 2 * Math.PI, back = (1 - Math.cos(a)) / 2;
      m.style.setProperty('--x', (Math.sin(a) * 35).toFixed(3));
      m.style.setProperty('--y', (back * -5).toFixed(3));
      m.style.setProperty('--s', (1 - back * 0.42).toFixed(4));
      m.style.setProperty('--o', (1 - back * 0.72).toFixed(3));
      m.style.setProperty('--depth', (back * 1.8 - 1.2).toFixed(3));
      m.style.zIndex = Math.round(5 - back * 4);
    });
  }
  function turnRing(now) {
    const dt = Math.min(0.05, (now - ring.last) / 1000);
    ring.last = now;
    for (let t = 0; t < dt; t += 1 / 240) {
      ring.v += (52 * (ring.to - ring.at) - 13.6 * ring.v) / 240;
      ring.at += ring.v / 240;
    }
    const done = Math.abs(ring.to - ring.at) < 0.0008 && Math.abs(ring.v) < 0.004;
    if (done) { ring.at = ring.to; ring.v = 0; }
    placeRing();
    ring.raf = done || ring.held ? 0 : requestAnimationFrame(turnRing);
  }
  function spinTo(index) {
    const n = looks.length, d = (((index - ring.to) % n) + n) % n;
    ring.to += d > half ? d - n : d;               // selalu lewat jalan terdekat
    if (calm.matches) { ring.at = ring.to; placeRing(); return; }
    if (!ring.raf) { ring.last = performance.now(); ring.raf = requestAnimationFrame(turnRing); }
  }

  function render(active) {
    spinTo(active);
    const look = looks[active];
    const css = document.documentElement.style;
    Object.entries(look.theme).forEach(([k, v]) => css.setProperty(`--${k}`, v));
    document.querySelector('meta[name=theme-color]').content = look.theme.bg;

    models.forEach((m, i) => {
      const pos = ((i - active + half + looks.length) % looks.length) - half;
      m.dataset.pos = pos;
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
    $('colors').innerHTML = look.colors.map((c, i) =>
      `<label class="swatch"><input type="radio" name="color" value="${c.name}"${i === store.tone(active) ? ' checked' : ''}><span style="--dot:${c.hex}"></span><b class="sr">${c.name}</b></label>`).join('');
    picked++;
    describe(active);
  }

  // Bagian panel yang ikut berubah saat warnanya diganti
  function describe(active) {
    const look = worn(active);
    $('description').textContent = look.description;
    $('color-name').textContent = look.colors[store.tone(active)].name;
    $('items').innerHTML = look.items.map(i => `<li><strong>${i.name}</strong><span>${i.material}</span></li>`).join('');
    resetAdd();
  }

  // Fotonya ditunggu dulu, supaya orang, nama, dan bagian Lapisan berganti bersamaan
  async function pickColor() {
    const active = store.get(), mine = ++picked, radios = [...$('colors').querySelectorAll('input')];
    const tone = radios.findIndex(r => r.checked), src = dress(looks[active], tone).images[2];
    try {
      await loadImage(src);
      if (mine === picked) store.setTone(active, tone);
    } catch {
      if (mine !== picked) return;
      radios[store.tone(active)].checked = true;
      $('status').textContent = 'Warnanya gagal dimuat. Coba pilih lagi.';
    }
  }
  store.onTone(i => {
    models[i].querySelector('img')?.setAttribute('src', worn(i).images[2]);
    people?.recolor(worn(i)).catch(e => console.warn('Warna di model 3D gagal dimuat.', e));
    if (i === store.get()) { hideLens(); describe(i); }
  });

  function resetAdd() {
    clearTimeout(addedTimer);
    $('add').textContent = 'Masukkan look ke tas';
    $('status').textContent = '';
  }

  $('colors').addEventListener('change', pickColor);
  $('add').addEventListener('click', () => {
    const size = panel.querySelector('[name=size]:checked').value;
    const look = worn(store.get()), tone = store.tone(store.get());
    bag.add(tone ? `${look.id}~${tone}` : look.id, size);
    flyToBag(look.images[2], models[store.get()].getBoundingClientRect(), null, bag.count);
    $('add').textContent = 'Sudah masuk tas';
    $('status').textContent = `Look ${look.name} warna ${look.colors[tone].name} ukuran ${size} masuk ke tas.`;
    clearTimeout(addedTimer);
    addedTimer = setTimeout(resetAdd, 2200);
  });

  root.querySelector('[data-prev]').addEventListener('click', store.prev);
  root.querySelector('[data-next]').addEventListener('click', store.next);

  // Putar sendiri, berhenti sebentar di tiap orang. Menunggu selama pengunjung sedang melihat-lihat atau memilih
  function autoTurn() {
    if (calm.matches) return;
    const EVERY = 4000, TICK = 250, button = root.querySelector('[data-auto]'), stage = track.parentElement;
    let quiet = 0, off = false, seen = false, over = 0;
    button.hidden = false;
    button.addEventListener('click', () => {
      off = !off;
      quiet = 0;
      button.classList.toggle('is-off', off);
      button.setAttribute('aria-label', off ? 'Jalankan putar otomatis' : 'Jeda putar otomatis');
    });
    [track, panel].forEach(el => {
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over++; });
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') over = Math.max(0, over - 1); });
    });
    // Habis disentuh atau dipilih sendiri, diam lebih lama
    const touched = () => { quiet = -EVERY; $('name').setAttribute('aria-live', 'polite'); };
    ['pointerdown', 'keydown', 'change'].forEach(t => root.addEventListener(t, touched));
    store.subscribe(() => { quiet = Math.min(quiet, 0); });
    new IntersectionObserver(([e]) => { seen = e.intersectionRatio >= 0.6; }, { threshold: [0, 0.6] }).observe(stage);
    setInterval(() => {
      const keyboard = [...root.querySelectorAll(':focus-visible')].some(el => el !== button);
      if (off || !seen || over || ring.held || keyboard || document.hidden) { quiet = Math.min(quiet, 0); return; }
      if ((quiet += TICK) < EVERY) return;
      quiet = 0;
      $('name').setAttribute('aria-live', 'off');       // pergantian otomatis tidak perlu dibacakan
      store.next();
    }, TICK);
  }

  // Kaca pembesar kain di model yang aktif
  const lens = root.querySelector('[data-lens]');
  const ZOOM = 2.6, hideLens = () => lens.classList.remove('is-on');
  track.addEventListener('pointermove', e => {
    const look = worn(store.get()), img = models[store.get()].querySelector('img');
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
  const release = () => { if (ring.held) { ring.held = false; spinTo(store.get()); } };
  track.addEventListener('pointerdown', e => { startX = e.clientX; dragged = false; });
  window.addEventListener('pointermove', e => {
    const dx = startX === null ? 0 : e.clientX - startX;
    if (calm.matches || (!ring.held && Math.abs(dx) < 8)) return;
    if (startX === null) return;
    // lingkaran ikut jari atau mouse selama ditahan
    ring.held = true;
    ring.v = 0;
    ring.at = ring.to - Math.max(-1.3, Math.min(1.3, dx / (track.clientWidth * 0.34)));
    placeRing();
  });
  window.addEventListener('pointerup', e => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    startX = null;
    release();
    if (Math.abs(dx) < SWIPE) return;
    dragged = true;
    dx < 0 ? store.next() : store.prev();
    setTimeout(() => { dragged = false; });
  });
  window.addEventListener('pointercancel', () => { startX = null; release(); });

  window.addEventListener('keydown', e => {
    if (e.target.closest?.('input') || e.altKey || e.ctrlKey || e.metaKey) return;
    const { top, bottom } = track.getBoundingClientRect();
    if (bottom < 0 || top > innerHeight) return;
    if (e.key === 'ArrowRight') store.next();
    if (e.key === 'ArrowLeft') store.prev();
  });

  autoTurn();
  store.subscribe(render);
  placeRing();
  render(store.get());

  // Model hidup menggantikan foto diam begitu siap; kalau gagal, fotonya tetap tampil
  if (looks.every(l => l.hasPhotos) && !isLite() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    createPeople(track, { looks, slots: models.map((el, i) => ({ el, look: looks[i] })), onLost: () => root.classList.remove('is-alive') })
      .then(made => {
        people = made;
        root.classList.toggle('is-alive', !isLite());
        return Promise.all(looks.map((_, i) => made.recolor(worn(i))));      // warna yang dipilih selagi memuat
      })
      .catch(e => console.warn('Model 3D tidak tersedia, memakai foto biasa.', e));
  }
}
