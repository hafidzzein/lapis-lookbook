import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { MODELS, PARTS, PAIRINGS, SIZES, clothSrc, createOutfit, decode, describeOutfit, describePart, encode, layerSrc, productSrc, shoe3dSrc } from '../js/outfit.js';
import { createBag } from '../js/state.js';

const start = { model: 'wanita', picks: {
  atasan: { id: 'tee', tone: 0, size: 'M' },
  celana: { id: 'trackpants', tone: 0, size: '30' },
  sepatu: { id: 'gum', tone: 0, size: '40' } } };

test('setelan awal', () => assert.deepEqual(createOutfit().get(), start));
test('ganti model tidak mengubah pilihan', () => {
  const o = createOutfit();
  o.step('celana', 1); o.setTone('sepatu', 1); o.setSize('atasan', 'L');
  const before = o.get().picks;
  o.setModel('pria');
  assert.equal(o.get().model, 'pria');
  assert.deepEqual(o.get().picks, before);
});
test('panah berputar dan warna kembali ke yang pertama', () => {
  const o = createOutfit();
  o.setTone('atasan', 1); o.step('atasan', -1);
  assert.deepEqual(o.get().picks.atasan, { id: 'varsity', tone: 0, size: 'M' });
  o.step('atasan', 1);
  assert.equal(o.get().picks.atasan.id, 'tee');
});
test('Pilihkan setelan memakai semua paduan bergiliran, ukuran tetap', () => {
  const o = createOutfit(), seen = [];
  o.setSize('sepatu', '43');
  for (let i = 0; i < PAIRINGS.length; i++) { o.suggest(); seen.push(encode(o.get()).lookId); }
  assert.equal(new Set(seen).size, PAIRINGS.length);
  assert.equal(o.get().picks.sepatu.size, '43');
});
test('get mengembalikan salinan, set memulihkannya', () => {
  const o = createOutfit(), old = o.get();
  o.get().picks.atasan.id = 'x';
  assert.deepEqual(o.get(), start);
  o.step('sepatu', 1); o.setModel('pria'); o.set(old);
  assert.deepEqual(o.get(), start);
});
test('kode untuk tas bisa dibaca kembali', () => {
  assert.deepEqual(encode(start), { lookId: 'susun:wanita:tee.0:trackpants.0:gum.0', size: 'M/30/40' });
  assert.deepEqual(decode('susun:wanita:tee.0:trackpants.0:gum.0', 'M/30/40'), start);
});
test('kode rusak ditolak', () => {
  for (const [id, size] of [['senja', 'M'], ['susun:wanita', 'M/30/40'], ['susun:alien:tee.0:jeans.0:gum.0', 'M/30/40'],
    ['susun:pria:tee.9:jeans.0:gum.0', 'M/30/40'], ['susun:pria:tee:jeans.0:gum.0', 'M/30/40'], ['susun:pria:jeans.0:tee.0:gum.0', 'M/30/40'],
    ['susun:pria:tee.0:jeans.0:gum.0', 'M'], ['susun:pria:tee.0:jeans.0:gum.0', 'M/99/40'], ['susun:pria:tee.0:jeans.0:gum.0:x', 'M/30/40']])
    assert.equal(decode(id, size), null, `${id} ${size}`);
});
test('setel sama beda ukuran jadi dua baris', () => {
  const d = {}, bag = createBag({ getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } });
  bag.add('susun:pria:tee.0:jeans.0:gum.0', 'M/30/40');
  bag.add('susun:pria:tee.0:jeans.0:gum.0', 'M/32/40');
  assert.equal(bag.lines().length, 2);
});
test('data setelan lengkap', () => {
  assert.deepEqual(Object.values(PARTS).map(p => p.length), [5, 4, 4]);
  for (const p of Object.values(PARTS).flat()) { assert.equal(p.colors.length, 2); assert.ok(p.name && p.material); }
  for (const pair of PAIRINGS) for (const [part, [id, tone]] of Object.entries(pair)) assert.ok(PARTS[part].find(p => p.id === id)?.colors[tone], `${part} ${id}`);
  assert.deepEqual(SIZES.celana, ['28', '30', '32', '34']);
});
test('semua lapisan ada dan paling besar 150 KB', () => {
  for (const m of MODELS) for (const p of Object.values(PARTS).flat()) for (const tone of [0, 1])
    assert.ok(statSync(new URL(`../${layerSrc(m.id, p.id, tone)}`, import.meta.url)).size <= 150_000, `${m.id} ${p.id} ${tone}`);
});
test('isi setel untuk halaman Tas', () => {
  const d = describeOutfit('susun:pria:hoodie.1:cargo.0:runner.0', 'L/32/43');
  assert.equal(d.name, 'Setel Oversized Hoodie');
  assert.deepEqual(d.items, [
    { name: 'Oversized Hoodie', color: 'Sage', size: 'L' },
    { name: 'Cargo Pants', color: 'Olive', size: '32' },
    { name: 'Chunky Runner', color: 'Light Grey', size: '43' }]);
  assert.deepEqual(d.layers, ['runner', 'cargo', 'hoodie-2'].map(f => `assets/img/susun/pria-${f}.webp`));
  assert.equal(describeOutfit('senja', 'M'), null);
});
test('celana dan sepatu satuan untuk Koleksi dan Tas', () => {
  assert.deepEqual(describePart('celana/cargo~1'), { part: 'celana', id: 'cargo', tone: 1, name: 'Cargo Pants', text: 'Kanvas katun, saku samping, warna Sand', image: 'assets/img/celana/cargo-h-2.webp' });
  assert.equal(describePart('sepatu/gum').image, 'assets/img/sepatu/gum.webp');
  for (const id of ['senja/luar', 'atasan/tee', 'celana/gum', 'celana/cargo~2', 'celana/cargo~1x', 'sepatu']) assert.equal(describePart(id), null, id);
});
test('berkas celana dan sepatu untuk Koleksi ada', () => {
  const has = f => assert.ok(statSync(new URL(`../${f}`, import.meta.url)).size <= 150_000, f);
  for (const tone of [0, 1]) {
    for (const p of PARTS.celana) { has(productSrc('celana', p.id, tone)); Object.values(clothSrc(p.id, tone)).forEach(has); }
    for (const p of PARTS.sepatu) { has(productSrc('sepatu', p.id, tone)); Object.values(shoe3dSrc(p.id, tone)).forEach(has); }
  }
});
