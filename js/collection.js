import { filterItems } from './state.js';
import { jumpTo } from './jump.js';
import { renderFigure } from './figure.js';
import { createRail } from './rail3d.js';
import { isLite, onLite } from './assets3d.js';
import { flyToBag } from './bag-ui.js';

const FILTERS = [['semua', 'Semua'], ['kemeja', 'Shirts'], ['sweater', 'Knitwear'], ['jaket', 'Outerwear']];
const LAYER = { kemeja: 1, tengah: 2, luar: 3 };
const SIZES = ['XS', 'S', 'M', 'L', 'XL'];
const HANGER = `<svg class="hook" viewBox="0 0 200 74" aria-hidden="true"><path d="M100 46V30q0-5 5-8 8-5 6-12-3-8-11-8-9 0-11 9" fill="none" stroke="#6f6c69" stroke-width="3" stroke-linecap="round"/><path d="M100 42q9 0 20 6l66 19q5 4-1 6-46-12-85-12t-85 12q-6-2-1-6l66-19q11-6 20-6z" fill="#B98A57"/><path d="M34 65q34-9 66-9t66 9" fill="none" stroke="#8d6238" stroke-width="2"/></svg>`;
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function initCollection(root, { looks, store, bag }) {
  const $ = n => root.querySelector(`[data-${n}]`);
  const bar = $('filters'), scroller = $('rail'), track = $('track'), piece = $('piece');
  const byId = new Map(looks.map((l, i) => [l.id, i]));
  let items = [], pegs = [], active = 0, gap = 60, open = 330, rail = null;
  const keyOf = item => `${item.lookId}/${item.layer}`;

  bar.innerHTML = FILTERS.map(([v, t]) => `<button type="button" data-filter="${v}">${t}</button>`).join('');

  const hang = item => {
    const swing = document.createElement('span'), turn = document.createElement('span');
    swing.className = 'swing';
    turn.className = 'turn';
    turn.innerHTML = HANGER;
    turn.append(renderFigure(looks[byId.get(item.lookId)], LAYER[item.layer], { garment: true }));
    swing.append(turn);
    return swing;
  };

  // Posisi dihitung, bukan diukur: baju terbuka selebar `open`, sisanya berjarak `gap`
  const startOf = i => i * gap + (i > active ? open - gap : 0);
  function layout(fresh) {
    open = pegs[0].firstChild.offsetWidth;
    const room = scroller.clientWidth - 48, n = items.length;
    gap = Math.max(54, Math.min(120, (room - open) / Math.max(1, n - 1)));
    track.style.width = `${(n - 1) * gap + open}px`;
    pegs.forEach((p, i) => {
      const on = i === active;
      if (!rail) p.style.setProperty('--x', startOf(i) + (on ? 0 : (gap - open) / 2));
      p.style.zIndex = on ? 50 : i + 1;
      p.classList.toggle('is-open', on);
      p.firstChild.tabIndex = on ? 0 : -1;
    });
    rail?.arrange(items.map(keyOf), items.map((_, i) => startOf(i) + (i === active ? open : gap) / 2), active, open, fresh === true);
  }
  const hit = clientX => {
    const x = clientX - track.getBoundingClientRect().left;
    const i = x < active * gap ? Math.floor(x / gap) : x < active * gap + open ? active : Math.floor((x - open + gap) / gap);
    return Math.max(0, Math.min(items.length - 1, i));
  };
  function activate(i, reveal) {
    if (i !== active) { push((i - active) * 1.6); active = i; layout(); }
    const item = items[i];
    $('item-name').textContent = item.name;
    $('item-text').textContent = item.material;
    if (reveal) scroller.scrollTo({ left: i * gap - (scroller.clientWidth - open) / 2, behavior: still.matches ? 'auto' : 'smooth' });
  }

  // Ayunan: pegas sederhana yang didorong gerakan kursor dan geseran rak
  let angle = 0, speed = 0, raf = 0;
  function push(v) {
    if (still.matches || rail) return;
    speed += Math.max(-2.2, Math.min(2.2, v));
    raf ||= requestAnimationFrame(swing);
  }
  function swing() {
    speed = (speed - angle * 0.035) * 0.95;
    angle = Math.max(-13, Math.min(13, angle + speed));
    const rest = Math.abs(speed) < 0.01 && Math.abs(angle) < 0.03;
    track.style.setProperty('--sway', rest ? 0 : angle.toFixed(2));
    raf = rest ? 0 : requestAnimationFrame(swing);
  }

  function show(category) {
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === category)));
    items = filterItems(looks, category);
    active = Math.min(2, items.length - 1);
    pegs = items.map((item, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      li.className = 'peg';
      li.style.setProperty('--k', (0.75 + ((i * 37) % 10) / 18).toFixed(2));
      li.setAttribute('role', 'none');
      b.type = 'button';
      b.setAttribute('aria-label', `${item.name}, lihat detail`);
      const s = hang(item);
      s.insertAdjacentHTML('beforeend', `<span class="tag">${looks[byId.get(item.lookId)].name}</span>`);
      b.append(s);
      li.append(b);
      if (!still.matches && !rail) s.animate([{ translate: '0 -60px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 600, delay: i * 35, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
      return li;
    });
    track.replaceChildren(...pegs);
    layout(true);
    activate(active);
    scroller.scrollLeft = 0;
    window.ScrollTrigger?.refresh();
  }

  // Mouse: sorot membuka, seret menggeser. Sentuh: geser bawaan, ketuk membuka, ketuk lagi untuk detail.
  let drag = null, moved = false, before = 0, lastX = null, lastScroll = 0;
  scroller.addEventListener('pointerdown', e => {
    before = active; moved = false;
    if (e.pointerType === 'mouse') drag = { x: e.clientX, left: scroller.scrollLeft };
  });
  scroller.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (lastX !== null) {
      push((e.clientX - lastX) * -0.012);
      rail?.brush(e.clientX - scroller.getBoundingClientRect().left, e.clientX - lastX);
    }
    lastX = e.clientX;
    if (drag) {
      if (Math.abs(e.clientX - drag.x) > 6) moved = true;
      scroller.scrollLeft = drag.left - (e.clientX - drag.x);
    } else activate(hit(e.clientX));
    rail?.aim(((e.clientX - track.getBoundingClientRect().left - active * gap) / open - 0.5) * 0.7);
  });
  scroller.addEventListener('pointerleave', () => { lastX = null; rail?.aim(0); });
  window.addEventListener('pointerup', () => { drag = null; });
  scroller.addEventListener('scroll', () => { push((scroller.scrollLeft - lastScroll) * 0.03); lastScroll = scroller.scrollLeft; }, { passive: true });
  scroller.addEventListener('dragstart', e => e.preventDefault());
  scroller.addEventListener('click', e => {
    if (moved) return;
    if (e.detail === 0) return openPiece(active);
    const i = hit(e.clientX);
    if (i === before) openPiece(i); else activate(i, true);
  });
  track.addEventListener('keydown', e => {
    const to = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    activate((to + items.length) % items.length, true);
    pegs[active].firstChild.focus({ preventScroll: true });
  });

  // Detail
  let current, timer;
  $('piece-sizes').innerHTML = SIZES.map(s => `<label class="size"><input type="radio" name="piece-size" value="${s}"${s === 'M' ? ' checked' : ''}><span>${s}</span></label>`).join('');
  const resetAdd = () => { clearTimeout(timer); $('piece-add').textContent = 'Masukkan ke tas'; $('piece-status').textContent = ''; };
  function openPiece(i) {
    current = items[i];
    const look = looks[byId.get(current.lookId)], box = $('hang');
    const from = pegs[i].querySelector('.figure').getBoundingClientRect();
    resetAdd();
    $('piece-name').textContent = current.name;
    $('piece-material').textContent = current.material;
    $('piece-look').textContent = `Lihat look ${look.name} lengkap`;
    box.classList.toggle('is-tall', current.layer === 'luar' && look.figure.outer === 'coat');
    box.replaceChildren(hang(current));
    piece.showModal();
    piece.scrollTop = 0;
    if (rail) return rail.openPiece(keyOf(current), box);
    if (still.matches) return;
    const s = box.firstChild, to = s.querySelector('.figure').getBoundingClientRect(), k = from.width / to.width;
    const own = s.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (own.left + own.width / 2), dy = from.top - own.top - (to.top - own.top) * k;
    s.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(0deg)` },
      { transform: 'rotate(-5deg)', offset: 0.45 },
      { transform: 'rotate(3deg)', offset: 0.65 },
      { transform: 'rotate(-1.4deg)', offset: 0.83 },
      { transform: 'none' },
    ], { duration: 1500, easing: 'ease-in-out' });
  }
  $('close').addEventListener('click', () => piece.close());
  piece.addEventListener('close', () => { rail?.closePiece(); pegs[active]?.firstChild.focus({ preventScroll: true }); });
  let grab = null;
  $('hang').addEventListener('pointerdown', e => { if (rail) { grab = e.clientX; $('hang').setPointerCapture(e.pointerId); } });
  ['pointerup', 'pointercancel'].forEach(t => $('hang').addEventListener(t, () => { grab = null; }));
  piece.addEventListener('pointermove', e => {
    if (rail && grab !== null) { rail.turnBy((e.clientX - grab) * 0.008); grab = e.clientX; return; }
    if (e.pointerType !== 'mouse') return;
    if (rail) return rail.aim((e.clientX / innerWidth - 0.35) * 0.7, (e.clientY / innerHeight - 0.5) * 0.12);
    $('hang').style.setProperty('--ry', ((e.clientX / innerWidth - 0.35) * 26).toFixed(1));
    $('hang').style.setProperty('--rx', ((0.5 - e.clientY / innerHeight) * 8).toFixed(1));
  });
  $('piece-add').addEventListener('click', () => {
    const size = piece.querySelector('[name=piece-size]:checked').value;
    bag.add(`${current.lookId}/${current.layer}`, size);
    flyToBag(looks[byId.get(current.lookId)].hangs[LAYER[current.layer] - 1], $('hang').getBoundingClientRect(), piece, bag.count);
    $('piece-add').textContent = 'Sudah masuk tas';
    $('piece-status').textContent = `${current.name} ukuran ${size} masuk ke tas.`;
    clearTimeout(timer);
    timer = setTimeout(resetAdd, 2200);
  });
  $('piece-look').addEventListener('click', () => {
    piece.close();
    store.set(byId.get(current.lookId));
    document.querySelector(".model[data-pos='0']").focus({ preventScroll: true });
    jumpTo('lookbook');
  });

  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.filter); });
  new ResizeObserver(() => layout()).observe(scroller);
  show('semua');

  // Rak 3D dimuat saat bagian ini hampir terlihat; sampai siap (atau bila gagal) rak foto tetap dipakai
  const shell = scroller.parentElement;
  const soon = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    soon.disconnect();
    if (isLite()) return;
    try {
      const made = await createRail(shell, {
        items: filterItems(looks, 'semua').map(item => {
          const l = looks[byId.get(item.lookId)], n = LAYER[item.layer] - 1;
          return { key: keyOf(item), hex: l.items[n].hex, photo: l.fronts[n], back: l.backs[n], mesh: l.lights[n] };
        }),
        onMove: (i, x) => pegs[i]?.style.setProperty('--x', x.toFixed(1)),
      });
      made.scrollOf = () => scroller.scrollLeft - track.offsetLeft;
      const drop = () => {
        if (!rail) return;
        if (piece.open) piece.close();
        rail = null;
        made.destroy();
        root.classList.remove('has-cloth');
        layout();
      };
      made.canvas.addEventListener('webglcontextlost', drop);
      if (piece.open) await new Promise(r => piece.addEventListener('close', r, { once: true }));
      rail = made;
      root.classList.add('has-cloth');
      track.style.setProperty('--sway', 0);
      rail.start();
      layout(true);
      if (isLite()) drop(); else onLite(drop);
    } catch (err) { console.warn('Rak 3D tidak tersedia, memakai foto biasa.', err); }
  }, { rootMargin: '1200px 0px' });
  if (!still.matches && !isLite() && looks.every(l => l.hasPhotos)) soon.observe(shell);
}
