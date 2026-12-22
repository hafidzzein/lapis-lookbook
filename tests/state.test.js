import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createBag, filterItems } from '../js/state.js';
import { LOOKS } from '../js/data.js';

const mem = (init = {}) => {
  const d = { ...init };
  return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } };
};

test('index berputar', () => { const s = createStore(5); s.prev(); assert.equal(s.get(), 4); s.next(); assert.equal(s.get(), 0); });
test('pelanggan hanya dipanggil saat berubah', () => { const s = createStore(5); let n = 0; s.subscribe(() => n++); s.set(0); s.set(2); assert.equal(n, 1); });
test('tas bertambah dan tersimpan', () => { const m = mem(); createBag(m).add('a', 'M'); assert.equal(createBag(m).count(), 1); });
test('storage rusak mulai dari 0', () => {
  assert.equal(createBag(mem({ 'lapis-bag': '{x' })).count(), 0);
  assert.equal(createBag(mem({ 'lapis-bag': '{"a":1}' })).count(), 0);
});
test('storage diblokir tetap bisa add', () => { const bad = { getItem() { throw 1; }, setItem() { throw 1; } }; assert.equal(createBag(bad).add('a', 'M'), 1); });
test('filter kategori', () => {
  assert.equal(filterItems(LOOKS, 'semua').length, 15);
  const j = filterItems(LOOKS, 'jaket');
  assert.equal(j.length, 5);
  assert.equal(j[0].image, LOOKS[0].hangs[2]);
  assert.equal(j[0].lookId, LOOKS[0].id);
});
test('tas digabung per baju dan ukuran', () => {
  const b = createBag(mem()); b.add('a', 'M'); b.add('b', 'S'); b.add('a', 'M'); b.add('a', 'L');
  assert.deepEqual(b.lines(), [{ lookId: 'a', size: 'M', qty: 2 }, { lookId: 'b', size: 'S', qty: 1 }, { lookId: 'a', size: 'L', qty: 1 }]);
});
test('jumlah bisa diubah dan dihapus, urutan tetap', () => {
  const m = mem(), b = createBag(m); b.add('a', 'M'); b.add('b', 'S');
  b.setQty('a', 'M', 3); assert.equal(b.count(), 4); assert.equal(b.lines()[0].lookId, 'a');
  b.setQty('a', 'M', 0); assert.deepEqual(createBag(m).lines(), [{ lookId: 'b', size: 'S', qty: 1 }]);
});
test('perubahan dari halaman lain ikut terbaca', () => {
  const m = mem(), one = createBag(m), two = createBag(m); two.add('a', 'M');
  assert.equal(one.count(), 1); one.add('b', 'S'); assert.equal(two.count(), 2);
});
test('isi tas yang tidak valid diabaikan', () => assert.equal(createBag(mem({ 'lapis-bag': '[null,1,{"lookId":"a","size":"M"}]' })).count(), 1));
test('warna diingat per look', () => {
  const s = createStore(5), seen = []; s.onTone(i => seen.push(i));
  s.setTone(1, 1); s.setTone(1, 1); s.next(); s.next();
  assert.deepEqual([s.tone(0), s.tone(1), seen], [0, 1, [1]]);
});
