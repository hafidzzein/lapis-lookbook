// Data dan logika Susun Setelan, tanpa DOM. Gambarnya dibuat oleh tools/outfit_layers.py dan tools/outfit_colors.py
export const MODELS = [{ id: 'wanita', name: 'Perempuan' }, { id: 'pria', name: 'Laki-laki' }];

const item = (id, name, material, ...colors) => ({ id, name, material, colors: colors.map(([name, hex]) => ({ name, hex })) });
export const PARTS = {
  atasan: [
    item('tee', 'Boxy Tee', 'Katun tebal, potongan longgar', ['Cream', '#EFE8DA'], ['Black', '#1D1D1F']),
    item('hoodie', 'Oversized Hoodie', 'Fleece katun, saku kanguru', ['Charcoal', '#3A3A3D'], ['Sage', '#8A9A82']),
    item('trackjacket', 'Track Jacket', 'Trikot poliester, kerah tegak', ['Navy', '#1F2A4A'], ['Forest', '#1F4A38']),
    item('bomber', 'Bomber Jacket', 'Nilon, manset dan keliman rib', ['Black', '#1B1B1D'], ['Olive', '#59603F']),
    item('varsity', 'Varsity Jacket', 'Wol dengan lengan kulit sintetis', ['Navy', '#171C33'], ['Maroon', '#5A1C28']),
  ],
  celana: [
    item('jeans', 'Straight Jeans', 'Denim, potongan lurus', ['Indigo', '#26364F'], ['Washed Black', '#2F3033']),
    item('cargo', 'Cargo Pants', 'Kanvas katun, saku samping', ['Olive', '#5C6045'], ['Sand', '#B8A585']),
    item('trackpants', 'Track Pants', 'Nilon ringan, tali pinggang', ['Black', '#202023'], ['Navy', '#232D4B']),
    item('sweatpants', 'Wide Sweatpants', 'Fleece katun, kaki lebar', ['Grey', '#A9ABAE'], ['Oatmeal', '#D2C6B0']),
  ],
  sepatu: [
    item('lowsneaker', 'Low Sneakers', 'Kulit sintetis, sol karet', ['White', '#F2F2F0'], ['Black', '#232325']),
    item('runner', 'Chunky Runner', 'Jaring dan suede, sol tebal', ['Light Grey', '#D5D5D2'], ['Black', '#2A2A2C']),
    item('gum', 'Retro Gum-Sole Sneakers', 'Suede dan kulit, sol gum', ['Cream', '#E6DFD0'], ['Navy', '#2B3550']),
    item('hightop', 'High-Top Basketball', 'Kulit sintetis, kerah tinggi', ['White', '#EFEEE8'], ['Red', '#A32A2C']),
  ],
};
export const SIZES = {
  atasan: ['S', 'M', 'L'],
  celana: ['28', '30', '32', '34'],
  sepatu: ['37', '38', '39', '40', '41', '42', '43', '44'],
};
const KEYS = Object.keys(PARTS);
const pair = (atasan, celana, sepatu) => ({ atasan, celana, sepatu });
// Paduan yang sudah dikurasi; yang pertama jadi setelan awal
export const PAIRINGS = [
  pair(['tee', 0], ['trackpants', 0], ['gum', 0]),
  pair(['hoodie', 0], ['cargo', 0], ['runner', 0]),
  pair(['trackjacket', 0], ['trackpants', 1], ['lowsneaker', 0]),
  pair(['bomber', 0], ['jeans', 0], ['hightop', 0]),
  pair(['varsity', 0], ['sweatpants', 0], ['hightop', 0]),
  pair(['hoodie', 1], ['sweatpants', 1], ['lowsneaker', 0]),
  pair(['tee', 1], ['cargo', 1], ['gum', 0]),
];

export const find = (part, id) => PARTS[part].find(p => p.id === id);
export const layerSrc = (model, id, tone) => `assets/img/susun/${model}-${id}${tone ? '-2' : ''}.webp`;
// Dari belakang ke depan: sepatu, celana, atasan
export const layersOf = ({ model, picks }) => ['sepatu', 'celana', 'atasan'].map(k => layerSrc(model, picks[k].id, picks[k].tone));

export function createOutfit() {
  let model = MODELS[0].id, turn = 0;
  let picks = { atasan: { size: 'M' }, celana: { size: '30' }, sepatu: { size: '40' } };
  const wear = n => KEYS.forEach(k => { const [id, tone] = PAIRINGS[n][k]; Object.assign(picks[k], { id, tone }); });
  wear(0);
  return {
    get: () => structuredClone({ model, picks }),
    set: state => { ({ model, picks } = structuredClone(state)); },
    setModel: id => { model = id; },
    step(part, dir) {
      const list = PARTS[part], at = list.findIndex(p => p.id === picks[part].id);
      Object.assign(picks[part], { id: list[(at + dir + list.length) % list.length].id, tone: 0 });
    },
    setTone: (part, tone) => { picks[part].tone = tone; },
    setSize: (part, size) => { picks[part].size = size; },
    suggest() { turn = (turn + 1) % PAIRINGS.length; wear(turn); },
  };
}

// Satu setel di tas: lookId "susun:wanita:tee.0:trackpants.0:gum.0", size "M/30/40"
export const encode = ({ model, picks }) => ({
  lookId: ['susun', model, ...KEYS.map(k => `${picks[k].id}.${picks[k].tone}`)].join(':'),
  size: KEYS.map(k => picks[k].size).join('/'),
});
export function decode(lookId, size) {
  const [kind, model, ...codes] = lookId.split(':'), sizes = size.split('/');
  if (kind !== 'susun' || !MODELS.some(m => m.id === model) || codes.length !== KEYS.length || sizes.length !== KEYS.length) return null;
  const picks = {};
  for (const [i, k] of KEYS.entries()) {
    const [, id, tone] = /^(\w+)\.([01])$/.exec(codes[i]) ?? [];
    if (!find(k, id) || !SIZES[k].includes(sizes[i])) return null;
    picks[k] = { id, tone: +tone, size: sizes[i] };
  }
  return { model, picks };
}
export function describeOutfit(lookId, size) {
  const state = decode(lookId, size);
  if (!state) return null;
  const items = KEYS.map(k => { const p = state.picks[k], it = find(k, p.id); return { name: it.name, color: it.colors[p.tone].name, size: p.size }; });
  return { name: `Setel ${items[0].name}`, items, layers: layersOf(state) };
}

// Celana dan sepatu satuan di Koleksi. Gambarnya dibuat oleh tools/pants_cloth.py, blender_pants.py, dan shoes.py
const tail = tone => (tone ? '-2' : '');
export const productSrc = (part, id, tone) => part === 'celana' ? `assets/img/celana/${id}-h${tail(tone)}.webp` : `assets/img/sepatu/${id}${tail(tone)}.webp`;
export const clothSrc = (id, tone) => ({ photo: `assets/img/celana/${id}-f${tail(tone)}.webp`, back: `assets/img/celana/${id}-b${tail(tone)}.webp`, mesh: `assets/img/celana/${id}-l.bin` });
export const shoe3dSrc = (id, tone) => ({ photo: `assets/img/sepatu/${id}${tail(tone)}-3d.webp`, depth: `assets/img/sepatu/${id}-z.png` });
// Di tas: "celana/cargo" atau "celana/cargo~1" untuk warna kedua
export function describePart(key) {
  const [, part, id, second] = /^(celana|sepatu)\/(\w+)(~1)?$/.exec(key) ?? [];
  const it = part && find(part, id), tone = second ? 1 : 0;
  return it ? { part, id, tone, name: it.name, text: `${it.material}, warna ${it.colors[tone].name}`, image: productSrc(part, id, tone) } : null;
}

// Hanya permintaan terakhir yang ditampilkan; kalau gagal, kembali ke yang sedang tampil
export function createSwap(load, show, fail) {
  let latest = 0, shown = null;
  return {
    async request(state) {
      const mine = ++latest;
      try { await load(state); } catch { if (mine === latest) fail(shown); return; }
      if (mine === latest) show(shown = state);
    },
  };
}
