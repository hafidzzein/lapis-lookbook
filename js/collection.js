import { filterItems } from './state.js';
import { jumpTo } from './jump.js';
import { renderFigure } from './figure.js';
import { createRail } from './rail3d.js';
import { isLite, loadImage, onLite, small } from './assets3d.js';
import { flyToBag } from './bag-ui.js';
import { createShoe } from './shoe3d.js';
import { GUIDES, SIZES, canAdd, pickSize, priceOf, rupiah, sizeOptions } from './shop.js';
import { PARTS, SIZES as PART_SIZES, clothSrc, productSrc, shoe3dSrc } from './outfit.js';

const FILTERS = [['semua', 'Semua'], ['kemeja', 'Shirts'], ['sweater', 'Knitwear'], ['jaket', 'Outerwear'], ['celana', 'Pants'], ['sepatu', 'Shoes']];
const LAYER = { kemeja: 1, tengah: 2, luar: 3 };
const HANGER = `<svg class="hook" viewBox="0 0 200 74" aria-hidden="true"><path d="M100 46V30q0-5 5-8 8-5 6-12-3-8-11-8-9 0-11 9" fill="none" stroke="#6f6c69" stroke-width="3" stroke-linecap="round"/><path d="M100 42q9 0 20 6l66 19q5 4-1 6-46-12-85-12t-85 12q-6-2-1-6l66-19q11-6 20-6z" fill="#B98A57"/><path d="M34 65q34-9 66-9t66 9" fill="none" stroke="#8d6238" stroke-width="2"/></svg>`;
const CLIPS = `<svg class="hook" viewBox="0 0 200 74" aria-hidden="true"><path d="M100 50V30q0-5 5-8 8-5 6-12-3-8-11-8-9 0-11 9" fill="none" stroke="#6f6c69" stroke-width="3" stroke-linecap="round"/><path d="M8 51h184" stroke="#8a8783" stroke-width="5" stroke-linecap="round"/><rect x="36" y="46" width="13" height="27" rx="2" fill="#B98A57"/><rect x="151" y="46" width="13" height="27" rx="2" fill="#B98A57"/></svg>`;
// Celana dan sepatu berasal dari daftar Susun Setelan
const singles = part => PARTS[part].map(p => ({ ...p, part, category: part, key: `${part}/${p.id}`, tag: 'Pants', image: productSrc(part, p.id, 0) }));
const PANTS = singles('celana'), SHOES = singles('sepatu');
const still = matchMedia('(prefers-reduced-motion: reduce)');

export function initCollection(root, { looks, store, bag, likes, wear }) {
  const $ = n => root.querySelector(`[data-${n}]`);
  const bar = $('filters'), scroller = $('rail'), track = $('track'), piece = $('piece'), shelf = $('shelf'), shell = scroller.parentElement;
  const byId = new Map(looks.map((l, i) => [l.id, i]));
  let items = [], pegs = [], active = 0, gap = 60, open = 330, rail = null;
  const keyOf = item => item.key ?? `${item.lookId}/${item.layer}`;

  bar.innerHTML = FILTERS.map(([v, t]) => `<button type="button" data-filter="${v}">${t}</button>`).join('');

  // tiny = di rak: foto kecil yang baru dimuat saat hampir terlihat
  const hang = (item, tiny) => {
    const swing = document.createElement('span'), turn = document.createElement('span');
    swing.className = 'swing';
    turn.className = 'turn';
    turn.innerHTML = item.part ? CLIPS : HANGER;
    if (item.part) {
      const figure = document.createElement('span');
      figure.className = 'figure figure--garment';
      figure.append(Object.assign(new Image(), { src: item.image, alt: '', draggable: false }));
      turn.append(figure);
    } else turn.append(renderFigure(looks[byId.get(item.lookId)], LAYER[item.layer], { garment: true }));
    const img = tiny && turn.querySelector('.figure img');
    if (img) { img.loading = 'lazy'; img.src = small(item.image); }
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
    shelf.hidden = category !== 'semua' && category !== 'sepatu';
    shell.hidden = $('info').hidden = category === 'sepatu';
    root.classList.toggle('is-shoes', category === 'sepatu');
    window.ScrollTrigger?.refresh();
    if (category === 'sepatu') return;
    items = [...filterItems(looks, category), ...(category === 'semua' || category === 'celana' ? PANTS : [])];
    active = Math.min(2, items.length - 1);
    pegs = items.map((item, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      li.className = 'peg';
      li.style.setProperty('--k', (0.75 + ((i * 37) % 10) / 18).toFixed(2));
      li.setAttribute('role', 'none');
      b.type = 'button';
      b.setAttribute('aria-label', `${item.name}, lihat detail`);
      const s = hang(item, true);
      s.insertAdjacentHTML('beforeend', `<span class="tag">${item.tag ?? looks[byId.get(item.lookId)].name}</span>`);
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
    if (e.detail === 0) return openPiece(Math.max(0, pegs.findIndex(p => p.contains(e.target))));      // keyboard dan pembaca layar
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
  let current, timer, opener, tone = 0, shoe = null, visit = 0, wanted = 'M';
  const guide = $('guide');
  const bagKey = () => keyOf(current) + (tone ? '~1' : '');
  const sizesOf = item => item.part ? PART_SIZES[item.part] : SIZES;
  const in3d = () => rail && current?.part !== 'sepatu';
  const imageOf = item => item.part ? productSrc(item.part, item.id, tone) : item.image;
  const resetAdd = () => { clearTimeout(timer); $('piece-add').textContent = 'Masukkan ke tas'; $('piece-status').textContent = ''; };
  // Stok tiap warna berbeda, jadi pilihan ukurannya digambar ulang saat warna diganti
  function describeSizes() {
    const size = pickSize(bagKey(), sizesOf(current), wanted);
    $('piece-sizes').innerHTML = sizeOptions('piece-size', bagKey(), sizesOf(current), size);
    $('piece-size').textContent = size;
  }
  $('piece-sizes').addEventListener('change', e => { wanted = $('piece-size').textContent = e.target.value; resetAdd(); });
  $('piece-like').addEventListener('click', () => {
    const on = likes.toggle(keyOf(current));
    $('piece-like').setAttribute('aria-pressed', String(on));
    if (on && !still.matches) $('piece-like').firstElementChild.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
  });
  $('guide-open').addEventListener('click', () => {
    const { note, head, rows } = GUIDES[current.part] ?? GUIDES.baju, size = $('piece-size').textContent;
    $('guide-note').textContent = note;
    $('guide-table').innerHTML = `<thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(([s, ...cells]) =>
      `<tr${s === size ? ' class="is-picked"' : ''}><th scope="row">${s}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
    guide.showModal();
  });
  $('guide-close').addEventListener('click', () => guide.close());
  guide.addEventListener('click', e => { if (e.target === guide) guide.close(); });      // klik di luar kotaknya
  function describePiece() {
    wanted = { celana: '30', sepatu: '40' }[current.part] ?? 'M';
    $('piece-name').textContent = current.name;
    $('piece-price').textContent = rupiah(priceOf(keyOf(current)));
    $('piece-material').textContent = current.material;
    $('piece-look-title').textContent = current.part ? 'Coba di Susun Setelan' : `Lihat look ${looks[byId.get(current.lookId)].name} lengkap`;
    $('piece-look-text').textContent = current.part ? 'Padukan dengan atasan dan barang lain' : 'Tiga lapisan yang dipakai bersama';
    $('piece-like').setAttribute('aria-pressed', String(likes.has(keyOf(current))));
    $('piece-sizes').classList.toggle('is-four', Boolean(current.part));
    describeSizes();
    $('piece-colors').hidden = !current.part;
    if (!current.part) return;
    $('piece-tones').innerHTML = current.colors.map((c, i) => `<label class="swatch"><input type="radio" name="piece-tone" value="${i}"${i === tone ? ' checked' : ''}><span style="--dot:${c.hex}"></span><b class="sr">${c.name}</b></label>`).join('');
    $('piece-color').textContent = current.colors[tone].name;
  }
  // Warna lain: fotonya ditunggu dulu supaya barangnya tidak sempat kosong
  $('piece-tones').addEventListener('change', async e => {
    const item = current, next = +e.target.value, src = productSrc(item.part, item.id, next);
    try { await loadImage(src); } catch {
      if (current === item) { describePiece(); $('piece-status').textContent = 'Warnanya gagal dimuat. Coba pilih lagi.'; }
      return;
    }
    if (current !== item || +piece.querySelector('[name=piece-tone]:checked').value !== next) return;
    tone = next;
    resetAdd();
    $('piece-color').textContent = item.colors[tone].name;
    describeSizes();
    $('hang').querySelector('.figure img').src = src;
    if (in3d()) rail.dress(item.key, clothSrc(item.id, tone));
    shoe?.dress(shoe3dSrc(item.id, tone).photo).catch(() => dropShoe());
  });
  // Fotonya tampil dulu; versi 3D menggantikannya begitu siap, dan foto kembali kalau 3D-nya gagal
  function dropShoe() {
    visit++;
    shoe?.destroy();
    shoe = null;
    piece.classList.remove('has-shoe');
  }
  async function liftShoe(item, figure) {
    if (isLite() || still.matches) return;
    const mine = ++visit;
    try {
      const made = await createShoe(figure, shoe3dSrc(item.id, 0));
      if (mine !== visit) return made.destroy();
      shoe = made;
      made.canvas.addEventListener('webglcontextlost', () => { if (shoe === made) dropShoe(); });
      piece.classList.add('has-shoe');
      if (tone) made.dress(shoe3dSrc(item.id, tone).photo).catch(() => dropShoe());
    } catch (e) { console.warn('Sepatu 3D tidak tersedia, memakai foto biasa.', e); }
  }
  function openShoe(item, button) {
    dropShoe();
    current = item; opener = button; tone = 0;
    const box = $('hang'), img = Object.assign(new Image(), { src: item.image, alt: '', draggable: false }), figure = document.createElement('span');
    figure.className = 'figure shoe-view';
    figure.append(img);
    resetAdd();
    describePiece();
    piece.classList.add('is-shoe');
    box.classList.remove('is-tall');
    box.replaceChildren(figure);
    piece.showModal();
    piece.scrollTop = 0;
    $('turn-hint-piece').textContent = 'Geser sepatunya untuk memutar.';
    liftShoe(item, figure);
    if (!still.matches) figure.animate([{ transform: 'translateY(40px) scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  function openPiece(i) {
    current = items[i];
    opener = null;
    tone = 0;
    const look = looks[byId.get(current.lookId)], box = $('hang');
    const from = pegs[i].querySelector('.figure').getBoundingClientRect();
    resetAdd();
    describePiece();
    piece.classList.remove('is-shoe');
    $('turn-hint-piece').textContent = 'Geser bajunya untuk melihat sampai belakang.';
    if (rail && current.part) rail.dress(current.key, clothSrc(current.id, 0));
    box.classList.toggle('is-tall', current.part === 'celana' || (current.layer === 'luar' && look.figure.outer === 'coat'));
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
  piece.addEventListener('close', () => { if (piece.open) return; if (in3d()) rail.closePiece(); dropShoe(); (opener ?? pegs[active]?.firstChild)?.focus({ preventScroll: true }); });
  let grab = null;
  $('hang').addEventListener('pointerdown', e => { if (in3d() || shoe) { grab = e.clientX; $('hang').setPointerCapture(e.pointerId); } });
  ['pointerup', 'pointercancel'].forEach(t => $('hang').addEventListener(t, () => { grab = null; }));
  piece.addEventListener('pointermove', e => {
    if (shoe && grab !== null) { shoe.turnBy((e.clientX - grab) * 0.005); grab = e.clientX; return; }
    if (in3d() && grab !== null) { rail.turnBy((e.clientX - grab) * 0.008); grab = e.clientX; return; }
    if (e.pointerType !== 'mouse') return;
    if (shoe) return shoe.aim((e.clientX / innerWidth - 0.35) * 0.7, (e.clientY / innerHeight - 0.5) * 0.3);
    if (in3d()) return rail.aim((e.clientX / innerWidth - 0.35) * 0.7, (e.clientY / innerHeight - 0.5) * 0.12);
    $('hang').style.setProperty('--ry', ((e.clientX / innerWidth - 0.35) * 26).toFixed(1));
    $('hang').style.setProperty('--rx', ((0.5 - e.clientY / innerHeight) * 8).toFixed(1));
  });
  $('piece-add').addEventListener('click', () => {
    const size = piece.querySelector('[name=piece-size]:checked').value;
    if (!canAdd(bag, bagKey(), size)) {
      $('piece-add').textContent = $('piece-status').textContent = `Semua stok ${size} sudah di tas`;
      clearTimeout(timer);
      timer = setTimeout(resetAdd, 2600);
      return;
    }
    bag.add(bagKey(), size);
    flyToBag(imageOf(current), $('hang').getBoundingClientRect(), piece, bag.count);
    $('piece-add').textContent = 'Sudah masuk tas';
    $('piece-status').textContent = `${current.name} ukuran ${size} masuk ke tas.`;
    clearTimeout(timer);
    timer = setTimeout(resetAdd, 2200);
  });
  $('piece-look').addEventListener('click', () => {
    piece.close();
    if (current.part) { wear(current.part, current.id, tone); return jumpTo('susun'); }
    store.set(byId.get(current.lookId));
    document.querySelector(".model[data-pos='0']").focus({ preventScroll: true });
    jumpTo('lookbook');
  });

  shelf.append(...SHOES.map(item => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<img src="${small(item.image)}" alt="" loading="lazy" width="900" height="620"><span class="board" aria-hidden="true"></span><strong>${item.name}</strong><span>${item.material}</span>`;
    b.addEventListener('click', () => openShoe(item, b));
    li.append(b);
    return li;
  }));

  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.filter); });
  new ResizeObserver(() => { if (!shell.hidden) layout(); }).observe(scroller);
  show('semua');

  // Rak 3D dimuat saat bagian ini hampir terlihat; sampai siap (atau bila gagal) rak foto tetap dipakai
  const soon = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    soon.disconnect();
    if (isLite()) return;
    try {
      const made = await createRail(shell, {
        items: [...filterItems(looks, 'semua'), ...PANTS].map(item => {
          if (item.part) return { key: item.key, hex: item.colors[0].hex, clips: true, ...clothSrc(item.id, 0) };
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
