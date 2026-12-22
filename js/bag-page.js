import { LOOKS, dress } from './data.js';
import { createBag } from './state.js';

const LAYER = ['kemeja', 'tengah', 'luar'];
const safeStorage = () => { try { return window.localStorage; } catch { return null; } };
const bag = createBag(safeStorage());
const $ = n => document.querySelector(`[data-${n}]`);
const list = $('lines');

// "senja" = satu look lengkap, "senja~1" = look yang sama dengan warna kedua, "senja/luar" = satu baju
function describe(id) {
  const [who, layer] = id.split('/'), [lookId, tone = 0] = who.split('~');
  const base = LOOKS.find(l => l.id === lookId);
  if (!base?.colors[tone]) return null;
  const look = dress(base, +tone);
  if (!layer) return { name: `Look ${look.name} lengkap`, text: look.items.map(i => i.name).join(', '), image: look.images[2] };
  const n = LAYER.indexOf(layer);
  return n < 0 ? null : { name: look.items[n].name, text: look.items[n].material, image: look.hangs[n] };
}

const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls && { className: cls }, text !== undefined && { textContent: text });
const button = (label, text, act, cls) => {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.act = act;
  b.setAttribute('aria-label', label);
  return b;
};

function render() {
  const lines = bag.lines().map(l => ({ ...l, info: describe(l.lookId) })).filter(l => l.info);
  list.replaceChildren(...lines.map(({ lookId, size, qty, info }) => {
    const li = el('li'), img = el('img', 'bag-thumb'), body = el('div'), side = el('div', 'bag-side'), count = el('div', 'qty');
    li.dataset.id = lookId;
    li.dataset.size = size;
    img.src = info.image;
    img.alt = '';
    body.append(el('h2', '', info.name), el('p', '', info.text), el('p', '', `Ukuran ${size}`));
    const less = button(`Kurangi ${info.name} ukuran ${size}`, '\u2212', 'less'), more = button(`Tambah ${info.name} ukuran ${size}`, '+', 'more');
    less.disabled = qty <= 1;
    more.disabled = qty >= 99;
    count.append(less, el('output', '', qty), more);
    side.append(count, button(`Hapus ${info.name} ukuran ${size}`, 'Hapus', 'remove', 'bag-remove'));
    li.append(img, body, side);
    return li;
  }));
  const total = lines.reduce((n, l) => n + l.qty, 0);
  $('total').textContent = total ? `${total} barang` : '';
  $('empty').hidden = total > 0;
}

list.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const li = b.closest('li'), { id, size } = li.dataset, act = b.dataset.act, at = [...list.children].indexOf(li);
  const qty = +li.querySelector('output').textContent;
  bag.setQty(id, size, act === 'remove' ? 0 : qty + (act === 'more' ? 1 : -1));
  render();
  // fokus tetap di tempat yang masuk akal setelah daftar digambar ulang
  const row = list.children[Math.min(at, list.children.length - 1)];
  const next = act === 'remove' ? row?.querySelector('[data-act=remove]') : row?.querySelector(`[data-act=${act}]:not(:disabled)`) ?? row?.querySelector('[data-act]:not(:disabled)');
  (next ?? document.querySelector('h1')).focus();
  $('status').textContent = act === 'remove' ? 'Barang dihapus dari tas.' : `Jumlah diubah. Isi tas ${bag.count()} barang.`;
});

addEventListener('pageshow', render);
addEventListener('storage', render);
render();
