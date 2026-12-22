// Pindah bagian langsung (memudar sebentar), supaya tidak meluncur melewati seluruh scroll 3D.
const FADE = 200;
let pending = 0;

export function jumpTo(id) {
  const target = document.getElementById(id), main = document.querySelector('main');
  if (!target) return;
  const go = () => {
    target.scrollIntoView({ behavior: 'instant' });
    const st = window.ScrollTrigger;
    st?.update();
    st?.getAll().forEach(t => t.getTween?.()?.progress(1)); // animasi 3D langsung di posisi akhir, tidak mengejar
  };
  clearTimeout(pending);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return go();
  main.classList.add('is-jumping');
  pending = setTimeout(() => { go(); main.classList.remove('is-jumping'); }, FADE);
}

export function initJumps() {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip') || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const id = a.hash.slice(1);
    if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    jumpTo(id);
  });
}
