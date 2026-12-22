import { MODELS, PARTS, SIZES, createOutfit, createSwap, encode, find, layersOf } from './outfit.js';
import { loadImage } from './assets3d.js';
import { flyToBag } from './bag-ui.js';

const LABEL = { atasan: 'Atasan', celana: 'Celana', sepatu: 'Sepatu' };
const ARROW = { '-1': 'M20 12H4m6-6-6 6 6 6', 1: 'M4 12h16m-6-6 6 6-6 6' };
const arrow = (part, dir) => `<button type="button" data-step="${dir}" aria-label="${LABEL[part]} ${dir < 0 ? 'sebelumnya' : 'berikutnya'}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="${ARROW[dir]}"/></svg></button>`;

export function initBuilder(root, { bag }) {
  const $ = n => root.querySelector(`[data-${n}]`);
  const figure = $('figure'), status = $('status'), add = $('add'), outfit = createOutfit();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let near = false, images = [], addedTimer;

  $('models').innerHTML = MODELS.map((m, i) =>
    `<label class="size"><input type="radio" name="susun-model" value="${m.id}"${i ? '' : ' checked'}><span>${m.name}</span></label>`).join('');
  $('parts').innerHTML = Object.keys(PARTS).map(k => `
    <fieldset class="part" data-part="${k}">
      <legend>${LABEL[k]}</legend>
      <div class="part-pick">${arrow(k, -1)}<p aria-live="polite"><strong data-item></strong><span data-material></span></p>${arrow(k, 1)}</div>
      <div class="part-options">
        <div class="row" role="group" aria-label="Warna ${LABEL[k].toLowerCase()}" data-tones></div>
        <div class="row part-sizes" role="group" aria-label="Ukuran ${LABEL[k].toLowerCase()}">${SIZES[k].map(s =>
          `<label class="size"><input type="radio" name="susun-${k}" value="${s}"><span>${s}</span></label>`).join('')}</div>
      </div>
    </fieldset>`).join('');
  const rows = Object.fromEntries(Object.keys(PARTS).map(k => [k, root.querySelector(`[data-part=${k}]`)]));

  // Tulisan dan tombol langsung mengikuti pilihan; gambarnya menyusul begitu siap
  function describe() {
    const { model, picks } = outfit.get();
    root.querySelector(`[name=susun-model][value=${model}]`).checked = true;
    for (const [k, row] of Object.entries(rows)) {
      const { id, tone, size } = picks[k], it = find(k, id);
      row.querySelector('[data-item]').textContent = it.name;
      row.querySelector('[data-material]').textContent = it.material;
      row.querySelector(`[value="${size}"]`).checked = true;
      const tones = row.querySelector('[data-tones]');
      if (tones.dataset.id !== id) {
        tones.dataset.id = id;
        tones.innerHTML = it.colors.map((c, i) =>
          `<label class="swatch"><input type="radio" name="susun-warna-${k}" value="${i}"><span style="--dot:${c.hex}"></span><b class="sr">${c.name}</b></label>`).join('');
      }
      tones.querySelector(`[value="${tone}"]`).checked = true;
    }
  }

  const swap = createSwap(async state => { state.images = await Promise.all(layersOf(state).map(loadImage)); }, state => {
    // tampilan lama memudar di atas yang baru, jadi orangnya tidak pernah hilang
    const old = figure.firstElementChild;
    const stack = document.createElement('div');
    stack.className = 'outfit-stack';
    images = state.images;
    images.forEach(i => { i.alt = ''; });
    stack.append(...images);
    figure.prepend(stack);
    figure.querySelectorAll('.outfit-stack').forEach(s => { if (s !== stack && s !== old) s.remove(); });
    if (old && !calm.matches) old.animate({ opacity: [1, 0] }, { duration: 200, easing: 'ease-out' }).finished.catch(() => {}).then(() => old.remove());
    else old?.remove();
    const names = Object.keys(PARTS).map(k => { const it = find(k, state.picks[k].id); return `${it.name} ${it.colors[state.picks[k].tone].name}`; });
    figure.setAttribute('aria-label', `Model ${MODELS.find(m => m.id === state.model).name.toLowerCase()} memakai ${names.join(', ')}`);
    figure.removeAttribute('aria-busy');
  }, last => {
    figure.removeAttribute('aria-busy');
    status.textContent = 'Gambarnya gagal dimuat. Coba pilih lagi.';
    if (!last) return;
    // kembali ke yang tampil, tetapi ukuran yang sudah dipilih tidak ikut mundur
    const now = outfit.get(), back = { model: last.model, picks: structuredClone(last.picks) };
    for (const k of Object.keys(PARTS)) back.picks[k].size = now.picks[k].size;
    outfit.set(back);
    describe();
  });

  function refresh() {
    describe();
    resetAdd();
    if (!near) return;
    figure.setAttribute('aria-busy', 'true');
    swap.request(outfit.get());
  }
  function resetAdd() {
    clearTimeout(addedTimer);
    add.textContent = 'Masukkan setel ke tas';
    status.textContent = '';
  }

  root.addEventListener('click', e => {
    const step = e.target.closest('[data-step]');
    if (!step) return;
    outfit.step(step.closest('[data-part]').dataset.part, +step.dataset.step);
    refresh();
  });
  root.addEventListener('change', e => {
    const { name, value } = e.target, part = e.target.closest('[data-part]')?.dataset.part;
    if (name === 'susun-model') outfit.setModel(value);
    else if (name === `susun-${part}`) { outfit.setSize(part, value); return resetAdd(); }
    else if (part) outfit.setTone(part, +value);
    refresh();
  });
  $('suggest').addEventListener('click', () => { outfit.suggest(); refresh(); });

  add.addEventListener('click', () => {
    const state = outfit.get(), { lookId, size } = encode(state);
    bag.add(lookId, size);
    const canvas = Object.assign(document.createElement('canvas'), { width: 360, height: 640 }), pen = canvas.getContext('2d');
    images.forEach(i => pen.drawImage(i, 0, 0, 360, 640));
    flyToBag(canvas.toDataURL(), figure.getBoundingClientRect(), null, bag.count);
    resetAdd();
    add.textContent = 'Sudah masuk tas';
    status.textContent = `Setel ${find('atasan', state.picks.atasan.id).name}, ukuran ${size.split('/').join(', ')}, masuk ke tas.`;
    addedTimer = setTimeout(resetAdd, 2200);
  });

  describe();
  // bagian ini tepat di bawah layar pertama: gambarnya baru dimuat begitu digulir atau dituju
  new IntersectionObserver(([e], watch) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    near = true;
    refresh();
  }, { rootMargin: '-1px' }).observe(root);

  return {
    // dari Koleksi: kenakan satu barang tanpa mengubah yang lain
    wear(part, id, tone) {
      const state = outfit.get();
      Object.assign(state.picks[part], { id, tone });
      outfit.set(state);
      refresh();
    },
  };
}
