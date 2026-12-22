const BAG_KEY = 'lapis-bag';

export function createStore(count) {
  let index = 0;
  const subs = new Set();
  const set = i => {
    const next = ((i % count) + count) % count;
    if (next === index) return;
    index = next;
    subs.forEach(fn => fn(index));
  };
  return {
    get: () => index,
    set,
    next: () => set(index + 1),
    prev: () => set(index - 1),
    subscribe: fn => { subs.add(fn); return () => subs.delete(fn); },
  };
}

export function createBag(storage) {
  let entries = [];
  try {
    const saved = JSON.parse(storage.getItem(BAG_KEY));
    if (Array.isArray(saved)) entries = saved;
  } catch { /* storage diblokir atau isinya rusak: mulai dari kosong */ }
  return {
    count: () => entries.length,
    add(lookId, size) {
      entries.push({ lookId, size });
      try { storage.setItem(BAG_KEY, JSON.stringify(entries)); } catch { /* tetap jalan tanpa tersimpan */ }
      return entries.length;
    },
  };
}

export function filterItems(looks, category) {
  return looks
    .flatMap(l => l.items.map((item, i) => ({ ...item, lookId: l.id, image: l.hangs[i] })))
    .filter(item => category === 'semua' || item.category === category);
}
