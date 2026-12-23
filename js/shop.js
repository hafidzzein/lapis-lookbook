// Harga, stok, dan panduan ukuran, tanpa DOM. SEMUA ANGKA DI SINI CONTOH; ganti di file ini kalau sudah ada angka aslinya.
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

const PRICES = {
  'senja/kemeja': 449000, 'senja/tengah': 629000, 'senja/luar': 1899000,
  'malam/kemeja': 469000, 'malam/tengah': 599000, 'malam/luar': 1649000,
  'kabut/kemeja': 429000, 'kabut/tengah': 549000, 'kabut/luar': 1799000,
  'tanah/kemeja': 489000, 'tanah/tengah': 679000, 'tanah/luar': 2199000,
  'lumut/kemeja': 519000, 'lumut/tengah': 649000, 'lumut/luar': 1299000,
  'celana/jeans': 699000, 'celana/cargo': 649000, 'celana/trackpants': 499000, 'celana/sweatpants': 549000,
  'sepatu/lowsneaker': 899000, 'sepatu/runner': 1199000, 'sepatu/gum': 1099000, 'sepatu/hightop': 1349000,
};
export const priceOf = key => PRICES[key];
export const rupiah = n => `Rp${n.toLocaleString('id-ID')}`;

// Hanya ukuran yang habis (0) atau hampir habis yang ditulis; sisanya dianggap banyak. "~1" = warna kedua, sama seperti di tas
export const STOCK = {
  'senja/luar': { XS: 0, M: 2, XL: 1, XXL: 0 }, 'senja~1/luar': { S: 1, XXL: 0 }, 'senja/tengah': { L: 3 },
  'malam/luar': { S: 2, XXL: 0 }, 'malam~1/luar': { XS: 0, L: 1 }, 'malam/kemeja': { XS: 0 },
  'kabut/luar': { XS: 0, L: 2 }, 'kabut~1/luar': { M: 1, XXL: 0 }, 'kabut/tengah': { XXL: 0 },
  'tanah/luar': { XS: 0, S: 1, XXL: 0 }, 'tanah~1/luar': { M: 0, L: 2 }, 'tanah/tengah': { XL: 2 },
  'lumut/luar': { M: 3, XXL: 0 }, 'lumut~1/luar': { XS: 0, XL: 1 }, 'lumut/kemeja': { S: 2 },
  'celana/jeans': { 28: 0, 32: 2 }, 'celana/jeans~1': { 34: 1 }, 'celana/cargo': { 34: 0 }, 'celana/cargo~1': { 30: 2 },
  'celana/trackpants': { 28: 1 }, 'celana/sweatpants': { 32: 3 }, 'celana/sweatpants~1': { 30: 0, 28: 2 },
  'sepatu/lowsneaker': { 37: 0, 40: 2, 44: 0 }, 'sepatu/lowsneaker~1': { 42: 1 }, 'sepatu/runner': { 38: 0, 41: 2 },
  'sepatu/runner~1': { 40: 0, 43: 1 }, 'sepatu/gum': { 37: 0, 42: 2 }, 'sepatu/gum~1': { 39: 1, 44: 0 },
  'sepatu/hightop': { 44: 0, 41: 1 }, 'sepatu/hightop~1': { 37: 0, 38: 0, 40: 3 },
};
// key memakai penulisan yang sama dengan isi tas. Satu look lengkap ("senja" atau "senja~1") mengikuti barangnya yang paling sedikit
export function stockOf(key, size) {
  if (key.startsWith('susun:')) return Infinity;
  if (!key.includes('/')) {
    const id = key.split('~')[0];
    return Math.min(...[`${id}/kemeja`, `${id}/tengah`, `${key}/luar`].map(k => stockOf(k, size)));
  }
  return STOCK[key]?.[size] ?? Infinity;
}
// Ukuran yang diinginkan, atau yang terdekat kalau habis
export function pickSize(key, sizes, wanted) {
  const at = sizes.indexOf(wanted);
  return sizes.filter(s => stockOf(key, s) > 0).sort((a, b) => Math.abs(sizes.indexOf(a) - at) - Math.abs(sizes.indexOf(b) - at))[0];
}
export const sizeOptions = (name, key, sizes, chosen) => sizes.map(s => {
  const left = stockOf(key, s), note = left === 0 ? 'Habis' : left < Infinity ? `Sisa ${left}` : '';
  return `<label class="size"><input type="radio" name="${name}" value="${s}"${s === chosen ? ' checked' : ''}${left ? '' : ' disabled'}><span><b>${s}</b>${note && `<small>${note}</small>`}</span></label>`;
}).join('');
// Masih boleh ditambah ke tas?
export const canAdd = (bag, key, size) => (bag.lines().find(l => l.lookId === key && l.size === size)?.qty ?? 0) < stockOf(key, size);

const TOP = { note: 'Ukuran badan dalam cm. Di antara dua ukuran? Ambil yang lebih besar.', head: ['Ukuran', 'Dada', 'Pinggang', 'Lengan'],
  rows: [['XS', '82–86', '68–72', '58'], ['S', '87–92', '73–78', '60'], ['M', '93–98', '79–84', '62'], ['L', '99–104', '85–90', '64'], ['XL', '105–111', '91–97', '65'], ['XXL', '112–118', '98–104', '66']] };
export const GUIDES = {
  baju: TOP,
  celana: { note: 'Ukuran badan dalam cm.', head: ['Ukuran', 'Pinggang', 'Pinggul', 'Panjang kaki'], rows: [['28', '71–74', '88–91', '76'], ['30', '76–79', '93–96', '78'], ['32', '81–84', '98–101', '80'], ['34', '86–89', '103–106', '81']] },
  sepatu: { note: 'Ukur dari tumit ke ujung jari terpanjang, dalam cm.', head: ['Ukuran', 'Panjang kaki'], rows: [['37', '23,5'], ['38', '24'], ['39', '24,5'], ['40', '25'], ['41', '26'], ['42', '26,5'], ['43', '27'], ['44', '28']] },
};

const LIKE_KEY = 'lapis-suka';
export function createLikes(storage) {
  let keys = [];
  try { const saved = JSON.parse(storage.getItem(LIKE_KEY)); if (Array.isArray(saved)) keys = saved.filter(k => typeof k === 'string'); } catch { /* storage diblokir atau rusak */ }
  return {
    has: key => keys.includes(key),
    toggle(key) {
      keys = keys.includes(key) ? keys.filter(k => k !== key) : [...keys, key];
      try { storage.setItem(LIKE_KEY, JSON.stringify(keys)); } catch { /* tetap diingat selama halaman terbuka */ }
      return keys.includes(key);
    },
  };
}
