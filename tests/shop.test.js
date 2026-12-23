import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS } from '../js/data.js';
import { PARTS, SIZES as PART_SIZES } from '../js/outfit.js';
import { createBag } from '../js/state.js';
import { GUIDES, SIZES, STOCK, canAdd, createLikes, pickSize, priceOf, rupiah, sizeOptions, stockOf } from '../js/shop.js';

const mem = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const singles = [
  ...LOOKS.flatMap(l => l.items.map(i => [`${l.id}/${i.layer}`, SIZES])),
  ...['celana', 'sepatu'].flatMap(p => PARTS[p].map(i => [`${p}/${i.id}`, PART_SIZES[p]])),
];
const known = new Map([...singles, ...LOOKS.map(l => [`${l.id}~1/luar`, SIZES]), ...singles.slice(-8).map(([k, s]) => [`${k}~1`, s])]);

test('semua barang punya harga', () => { for (const [k] of singles) assert.ok(priceOf(k) > 0, k); assert.equal(rupiah(1899000), 'Rp1.899.000'); });
test('daftar stok hanya memuat barang dan ukuran yang ada', () => {
  for (const [k, sizes] of Object.entries(STOCK)) { assert.ok(known.has(k), k); for (const s of Object.keys(sizes)) assert.ok(known.get(k).includes(s), `${k} ${s}`); }
});
test('setiap barang dan look masih punya ukuran yang bisa dibeli', () => {
  for (const [k, sizes] of [...known, ...LOOKS.flatMap(l => [[l.id, SIZES], [`${l.id}~1`, SIZES]])]) assert.ok(pickSize(k, sizes, sizes[2]), k);
});
test('stok look mengikuti barang yang paling sedikit', () => {
  assert.equal(stockOf('senja', 'L'), 3);
  assert.equal(stockOf('senja', 'XS'), 0);
  assert.equal(stockOf('senja~1', 'XS'), Infinity);
  assert.equal(stockOf('susun:pria:tee.0:jeans.0:gum.0', 'M/28/37'), Infinity);
});
test('ukuran habis diganti yang terdekat', () => {
  assert.equal(pickSize('senja/luar', SIZES, 'M'), 'M');
  assert.equal(pickSize('senja/luar', SIZES, 'XS'), 'S');
  assert.equal(pickSize('sepatu/lowsneaker', PART_SIZES.sepatu, '44'), '43');
});
test('pilihan ukuran menandai habis dan sisa', () => {
  const html = sizeOptions('u', 'senja/luar', SIZES, 'M');
  assert.equal(html.match(/ disabled/g).length, 2);
  assert.match(html, /value="M" checked><span><b>M<\/b><small>Sisa 2</);
});
test('tas tidak bisa melebihi stok', () => {
  const bag = createBag(mem());
  bag.add('senja/luar', 'M'); assert.ok(canAdd(bag, 'senja/luar', 'M'));
  bag.add('senja/luar', 'M'); assert.ok(!canAdd(bag, 'senja/luar', 'M'));
  assert.ok(canAdd(bag, 'senja/luar', 'L'));
});
test('panduan memuat semua ukuran', () => {
  for (const [k, sizes] of [['baju', SIZES], ['celana', PART_SIZES.celana], ['sepatu', PART_SIZES.sepatu]]) assert.deepEqual(GUIDES[k].rows.map(r => r[0]), sizes);
});
test('favorit tersimpan', () => {
  const m = mem(); assert.equal(createLikes(m).toggle('a'), true); assert.ok(createLikes(m).has('a'));
  assert.equal(createLikes(m).toggle('a'), false); assert.ok(!createLikes(m).has('a'));
  assert.equal(createLikes(null).toggle('a'), true);
});
