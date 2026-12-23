import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LOOKS, dress } from '../js/data.js';
import { PARTS, clothSrc, productSrc } from '../js/outfit.js';

const lum = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test('data lengkap', () => {
  assert.equal(LOOKS.length, 5);
  assert.equal(new Set(LOOKS.map(l => l.id)).size, 5);
  for (const l of LOOKS) {
    assert.deepEqual(l.images, [1, 2, 3].map(n => `assets/img/${l.id}-${n}.webp`));
    assert.deepEqual(l.items.map(i => i.layer), ['kemeja', 'tengah', 'luar']);
  }
});
test('semua berkas gambar ada', () => {
  for (const l of LOOKS.flatMap(l => l.colors.map((_, i) => dress(l, i)))) for (const f of [l.pose, ...l.images, ...l.fronts, ...l.hangs, ...l.backs, l.body, ...l.meshes, ...l.lights, ...l.opens]) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
});
test('kontras teks minimal 4.5', () => {
  for (const { id, theme: t } of LOOKS)
    for (const [a, b] of [[t.ink, t.bg], [t.ink, t.panel], [t.accent, t.bg], [t.accent, t.panel]])
      assert.ok(contrast(a, b) >= 4.5, `${id} ${a} di atas ${b}: ${contrast(a, b).toFixed(2)}`);
});
test('warna kedua hanya mengganti baju luar', () => {
  for (const l of LOOKS) {
    const d = dress(l, 1);
    assert.equal(dress(l, 0), l);
    assert.deepEqual(d.items.slice(0, 2), l.items.slice(0, 2));
    assert.notEqual(d.items[2].name, l.items[2].name);
    assert.equal(l.pose, `assets/img/pose/${l.id}.webp`);
    assert.equal(d.pose, `assets/img/pose/${l.id}-2.webp`);
    assert.equal(d.images[2], `assets/img/warna/${l.id}-3.webp`);
    assert.equal(d.items[2].hex, l.colors[1].hex);
  }
});
test('foto versi kecil ada', () => {
  const small = f => f.replace('assets/img/', 'assets/img/kecil/');
  const looks = LOOKS.flatMap(l => l.colors.map((_, i) => dress(l, i)));
  const files = [...looks.flatMap(l => [l.pose, ...l.fronts, ...l.backs, ...l.hangs, ...l.opens]),
    ...[0, 1].flatMap(t => [...PARTS.celana.flatMap(p => [productSrc('celana', p.id, t), clothSrc(p.id, t).photo, clothSrc(p.id, t).back]), ...PARTS.sepatu.map(p => productSrc('sepatu', p.id, t))])];
  for (const f of files) assert.ok(existsSync(new URL(`../${small(f)}`, import.meta.url)), small(f));
});
