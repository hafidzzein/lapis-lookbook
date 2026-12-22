const BAG_KEY = 'lapis-bag';

export function createStore(count) {
  let index = 0;
  const subs = new Set(), toneSubs = new Set(), tones = Array(count).fill(0);     // tones = pilihan warna tiap look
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
    tone: i => tones[i],
    setTone(i, tone) {
      if (tones[i] === tone) return;
      tones[i] = tone;
      toneSubs.forEach(fn => fn(i));
    },
    onTone: fn => { toneSubs.add(fn); return () => toneSubs.delete(fn); },
    subscribe: fn => { subs.add(fn); return () => subs.delete(fn); },
  };
}

export function createBag(storage) {
  let entries = [], saving = true;
  // Dibaca ulang setiap kali, supaya perubahan dari halaman Tas atau tab lain ikut terlihat
  const load = () => {
    if (saving) try {
      const saved = JSON.parse(storage.getItem(BAG_KEY));
      entries = Array.isArray(saved) ? saved.filter(e => typeof e?.lookId === 'string' && typeof e.size === 'string') : [];
    } catch { /* storage diblokir atau isinya rusak: pakai yang ada di memori */ }
    return entries;
  };
  const save = () => { try { storage.setItem(BAG_KEY, JSON.stringify(entries)); } catch { saving = false; } };
  const same = (lookId, size) => e => e.lookId === lookId && e.size === size;
  return {
    count: () => load().length,
    add(lookId, size) {
      load().push({ lookId, size });
      save();
      return entries.length;
    },
    // Satu baris per baju dan ukuran, urut sesuai pertama kali dimasukkan
    lines() {
      const out = [];
      for (const e of load()) {
        const line = out.find(same(e.lookId, e.size));
        if (line) line.qty++; else out.push({ lookId: e.lookId, size: e.size, qty: 1 });
      }
      return out;
    },
    setQty(lookId, size, qty) {
      const match = same(lookId, size), at = load().findIndex(match);
      if (at < 0) return;
      entries = entries.filter(e => !match(e));
      entries.splice(at, 0, ...Array.from({ length: Math.max(0, Math.min(99, qty)) }, () => ({ lookId, size })));
      save();
    },
  };
}

export function filterItems(looks, category) {
  return looks
    .flatMap(l => l.items.map((item, i) => ({ ...item, lookId: l.id, image: l.hangs[i] })))
    .filter(item => category === 'semua' || item.category === category);
}
