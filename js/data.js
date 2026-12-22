const files = (id, kind, ext) => [1, 2, 3].map(n => `assets/img/${id}-${kind}${n}.${ext}`);

// Ukuran tiap baju di fotonya, dalam piksel foto: [garis bahu, panjang, lebar, baris teratas foto raknya], dan letak ujung lengan baju luar.
const CUTS = {
  senja: { pieces: [[125, 853, 689, 121], [139, 842, 683, 129], [116, 1415, 722, 113]], cuff: [-320, -825] },
  malam: { pieces: [[38, 897, 777, 38], [70, 882, 765, 70], [30, 926, 788, 30]], cuff: [-330, -875] },
  kabut: { pieces: [[94, 876, 711, 94], [119, 747, 467, 117], [99, 937, 710, 98]], cuff: [-315, -800] },
  tanah: { pieces: [[57, 894, 775, 55], [79, 877, 781, 78], [55, 913, 786, 51]], cuff: [-330, -865] },
  lumut: { pieces: [[139, 839, 711, 138], [147, 837, 714, 145], [108, 923, 727, 108]], cuff: [-315, -835] },
};

// pose = orang bergaya santai di Lookbook (tools/pose.py), images = model berdiri tegak, fronts/backs = kain depan dan punggung, meshes = bentuk baju dari Blender (lights = versi ringannya), hangs = foto baju di rak, opens = sama tapi bukaannya tembus pandang,
// body = kedalaman model (semuanya dibuat oleh tools/).
// hasPhotos false = pakai ilustrasi SVG dari figure.js.
export const LOOKS = [
  {
    id: 'senja', name: 'Autumn',
    description: 'Coat unta panjang di atas rajut krem. Hangat, jatuhnya rapi, dan mudah dipadukan.',
    theme: { bg: '#D9C2A0', ink: '#2A1D12', accent: '#6B3F1D', panel: '#EBDCC3', night: '#23160D' },
    colors: [{ name: 'Camel', hex: '#B98350' }, { name: 'Espresso', hex: '#46301F', outer: 'Espresso Long Coat',
      description: 'Coat cokelat kopi panjang di atas rajut krem. Hangat, jatuhnya rapi, dan mudah dipadukan.' }],
    items: [
      { layer: 'kemeja', category: 'kemeja', name: 'White Oxford Shirt', material: 'Katun oxford, kerah kancing', hex: '#F4F1EA' },
      { layer: 'tengah', category: 'sweater', name: 'Cream Knit Sweater', material: 'Wol merino, leher bulat', hex: '#E9DCC3' },
      { layer: 'luar', category: 'jaket', name: 'Camel Long Coat', material: 'Campuran wol, potongan lurus', hex: '#B98350' },
    ],
    figure: { neck: 318, skin: '#C99873', hair: '#1E1613', hairStyle: 'bun', pants: '#35332F', shoes: '#17130F', outer: 'coat' },
    hasPhotos: true,
    pose: 'assets/img/pose/senja.webp',
    images: files('senja', '', 'webp'),
    fronts: files('senja', 'f', 'webp'),
    hangs: files('senja', 'h', 'webp'),
    backs: files('senja', 'b', 'webp'),
    body: 'assets/img/senja-p.png',
    meshes: files('senja', 'm', 'bin'),
    lights: files('senja', 'l', 'bin'),
    opens: [`assets/img/senja-h1.webp`, `assets/img/senja-o2.webp`, `assets/img/senja-o3.webp`],
    cuts: CUTS.senja,
  },
  {
    id: 'malam', name: 'Winter',
    description: 'Puffer hitam bervolume dengan lapisan abu gelap. Tegas tanpa banyak detail.',
    theme: { bg: '#1B2126', ink: '#F1EEE8', accent: '#E0B97A', panel: '#262E34', night: '#0D1115' },
    colors: [{ name: 'Black', hex: '#101214' }, { name: 'Sand', hex: '#BFAC8C', outer: 'Sand Puffer',
      description: 'Puffer warna pasir bervolume dengan lapisan abu gelap. Terang tanpa banyak detail.' }],
    items: [
      { layer: 'kemeja', category: 'kemeja', name: 'Black Poplin Shirt', material: 'Katun poplin, kancing tersembunyi', hex: '#2A2D31' },
      { layer: 'tengah', category: 'sweater', name: 'Charcoal Sweater', material: 'Rajut katun tebal', hex: '#6A7178' },
      { layer: 'luar', category: 'jaket', name: 'Black Puffer', material: 'Nilon matte, isian ringan', hex: '#0F1215' },
    ],
    figure: { neck: 258, skin: '#8A5A3C', hair: '#0E0C0B', hairStyle: 'short', pants: '#2C3238', shoes: '#D9D5CC', outer: 'puffer' },
    hasPhotos: true,
    pose: 'assets/img/pose/malam.webp',
    images: files('malam', '', 'webp'),
    fronts: files('malam', 'f', 'webp'),
    hangs: files('malam', 'h', 'webp'),
    backs: files('malam', 'b', 'webp'),
    body: 'assets/img/malam-p.png',
    meshes: files('malam', 'm', 'bin'),
    lights: files('malam', 'l', 'bin'),
    opens: [`assets/img/malam-h1.webp`, `assets/img/malam-o2.webp`, `assets/img/malam-o3.webp`],
    cuts: CUTS.malam,
  },
  {
    id: 'kabut', name: 'Spring',
    description: 'Blazer wol abu dengan kemeja biru muda. Rapi untuk kerja, santai untuk akhir pekan.',
    theme: { bg: '#CBD3D8', ink: '#1A2228', accent: '#33506A', panel: '#E0E6E9', night: '#121C25' },
    colors: [{ name: 'Grey', hex: '#8C949A' }, { name: 'Navy', hex: '#232C3D', outer: 'Navy Wool Blazer',
      description: 'Blazer wol biru tua dengan kemeja biru muda. Rapi untuk kerja, santai untuk akhir pekan.' }],
    items: [
      { layer: 'kemeja', category: 'kemeja', name: 'Light Blue Shirt', material: 'Katun chambray lembut', hex: '#A9C3DA' },
      { layer: 'tengah', category: 'sweater', name: 'Navy Knit Vest', material: 'Wol halus, kerah V', hex: '#22324A' },
      { layer: 'luar', category: 'jaket', name: 'Grey Wool Blazer', material: 'Wol flanel, bahu lembut', hex: '#8C949A' },
    ],
    figure: { neck: 292, skin: '#E0B392', hair: '#2B201A', hairStyle: 'bob', pants: '#2A3340', shoes: '#241A14', outer: 'blazer' },
    hasPhotos: true,
    pose: 'assets/img/pose/kabut.webp',
    images: files('kabut', '', 'webp'),
    fronts: files('kabut', 'f', 'webp'),
    hangs: files('kabut', 'h', 'webp'),
    backs: files('kabut', 'b', 'webp'),
    body: 'assets/img/kabut-p.png',
    meshes: files('kabut', 'm', 'bin'),
    lights: files('kabut', 'l', 'bin'),
    opens: [`assets/img/kabut-h1.webp`, `assets/img/kabut-o2.webp`, `assets/img/kabut-o3.webp`],
    cuts: CUTS.kabut,
  },
  {
    id: 'tanah', name: 'Harvest',
    description: 'Jaket suede cokelat dan rajut karat. Teksturnya makin bagus seiring dipakai.',
    theme: { bg: '#3A2219', ink: '#F6E9DC', accent: '#E8A670', panel: '#4A2E23', night: '#190D08' },
    colors: [{ name: 'Brown', hex: '#7A4A2E' }, { name: 'Black', hex: '#262120', outer: 'Black Suede Jacket',
      description: 'Jaket suede hitam dan rajut karat. Teksturnya makin bagus seiring dipakai.' }],
    items: [
      { layer: 'kemeja', category: 'kemeja', name: 'Cream Flannel Shirt', material: 'Flanel katun sikat', hex: '#EBDFC9' },
      { layer: 'tengah', category: 'sweater', name: 'Rust Knit Sweater', material: 'Wol domba, rajut rusuk', hex: '#B5552C' },
      { layer: 'luar', category: 'jaket', name: 'Brown Suede Jacket', material: 'Suede, ritsleting logam', hex: '#86532F' },
    ],
    figure: { neck: 280, skin: '#B9835C', hair: '#17110E', hairStyle: 'short', pants: '#C7B394', shoes: '#1A110C', outer: 'suede' },
    hasPhotos: true,
    pose: 'assets/img/pose/tanah.webp',
    images: files('tanah', '', 'webp'),
    fronts: files('tanah', 'f', 'webp'),
    hangs: files('tanah', 'h', 'webp'),
    backs: files('tanah', 'b', 'webp'),
    body: 'assets/img/tanah-p.png',
    meshes: files('tanah', 'm', 'bin'),
    lights: files('tanah', 'l', 'bin'),
    opens: [`assets/img/tanah-h1.webp`, `assets/img/tanah-o2.webp`, `assets/img/tanah-o3.webp`],
    cuts: CUTS.tanah,
  },
  {
    id: 'lumut', name: 'Summer',
    description: 'Jaket lapangan hijau zaitun dengan banyak saku. Ringan dan siap dipakai jalan.',
    theme: { bg: '#C3C8AE', ink: '#20261A', accent: '#46552A', panel: '#DADECB', night: '#151A0F' },
    colors: [{ name: 'Olive', hex: '#66704A' }, { name: 'Khaki', hex: '#B0946E', outer: 'Khaki Field Jacket',
      description: 'Jaket lapangan warna khaki dengan banyak saku. Ringan dan siap dipakai jalan.' }],
    items: [
      { layer: 'kemeja', category: 'kemeja', name: 'White Linen Shirt', material: 'Linen, kerah tegak', hex: '#F5F2EA' },
      { layer: 'tengah', category: 'sweater', name: 'Wheat Cardigan', material: 'Katun rajut, kancing kayu', hex: '#C49A5B' },
      { layer: 'luar', category: 'jaket', name: 'Olive Field Jacket', material: 'Kanvas katun, empat saku', hex: '#66704A' },
    ],
    figure: { neck: 318, skin: '#6F4630', hair: '#120E0C', hairStyle: 'curly', pants: '#D8CCB2', shoes: '#4A3626', outer: 'field' },
    hasPhotos: true,
    pose: 'assets/img/pose/lumut.webp',
    images: files('lumut', '', 'webp'),
    fronts: files('lumut', 'f', 'webp'),
    hangs: files('lumut', 'h', 'webp'),
    backs: files('lumut', 'b', 'webp'),
    body: 'assets/img/lumut-p.png',
    meshes: files('lumut', 'm', 'bin'),
    lights: files('lumut', 'l', 'bin'),
    opens: [`assets/img/lumut-h1.webp`, `assets/img/lumut-o2.webp`, `assets/img/lumut-o3.webp`],
    cuts: CUTS.lumut,
  },
];

// Look dengan baju luar warna lain (tone = urutan di colors). Fotonya dibuat oleh tools/recolor.py
const worn = new Map();
export function dress(look, tone) {
  const c = look.colors[tone];
  if (!tone || !c) return look;
  const key = `${look.id}~${tone}`;
  if (!worn.has(key)) {
    const swap = (list, kind) => [...list.slice(0, 2), `assets/img/warna/${look.id}-${kind}3.webp`];
    const items = [...look.items.slice(0, 2), { ...look.items[2], name: c.outer, hex: c.hex }];
    worn.set(key, {
      ...look, tone, items, description: c.description ?? look.description,
      pose: `assets/img/pose/${look.id}-2.webp`, images: swap(look.images, ''), fronts: swap(look.fronts, 'f'), backs: swap(look.backs, 'b'), hangs: swap(look.hangs, 'h'), opens: swap(look.opens, 'o'),
    });
  }
  return worn.get(key);
}
