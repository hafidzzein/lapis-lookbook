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
