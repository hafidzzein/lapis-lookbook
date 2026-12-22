import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSwap } from '../js/outfit.js';

const setup = () => {
  const jobs = {}, shown = [], failed = [];
  const load = s => new Promise((ok, no) => { jobs[s] = { ok, no }; });
  return { jobs, shown, failed, swap: createSwap(load, s => shown.push(s), s => failed.push(s)) };
};

test('permintaan lama tidak menimpa yang baru', async () => {
  const { jobs, shown, swap } = setup(), a = swap.request('A'), b = swap.request('B');
  jobs.B.ok(); await b; jobs.A.ok(); await a;
  assert.deepEqual(shown, ['B']);
});
test('gagal memuat mengembalikan pilihan terakhir', async () => {
  const { jobs, shown, failed, swap } = setup(), a = swap.request('A');
  jobs.A.ok(); await a;
  const b = swap.request('B');
  jobs.B.no(new Error('putus')); await b;
  assert.deepEqual([shown, failed], [['A'], ['A']]);
});
test('gagal yang sudah basi diabaikan', async () => {
  const { jobs, shown, failed, swap } = setup(), a = swap.request('A'), b = swap.request('B');
  jobs.A.no(new Error('putus')); await a; jobs.B.ok(); await b;
  assert.deepEqual([shown, failed], [['B'], []]);
});
