import { dress } from './data.js';
import { renderFigure } from './figure.js';
import { createScene } from './scene3d.js';
import { createPeople } from './people3d.js';
import { createFlat } from './flat.js';
import { makeFilm } from './film.js';
import { isLite, onLite, small } from './assets3d.js';

const GSAP = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist';
const loadScript = src => new Promise((ok, no) => {
  const el = document.createElement('script');
  el.src = src;
  el.onload = ok;
  el.onerror = () => no(new Error(`Gagal memuat ${src}`));
  document.head.append(el);
});
const LABELS = ['Lapisan pertama', 'Lapisan kedua', 'Lapisan luar'];

// Dasar: tiga foto berurutan. Kalau GSAP tersedia dan animasi tidak dimatikan: film yang digerakkan scroll,
// dan baju 3D yang muncul saat bajunya diputar.
export function initLayers(root, { looks, store }) {
  const $ = n => root.querySelector(`[data-${n}]`);
  const steps = [...root.querySelectorAll('[data-step]')];
  const figs = steps.map(s => s.querySelector('[data-fig]'));
  const caps = steps.map(s => s.querySelector('[data-cap]'));

  // Kotak 9:16 di dalam bingkai final: foto dipasang rata bawah dan di tengah
  const worn = i => dress(looks[i], store.tone(i));
  const slot = (fig, look) => ({ look, el: fig });
  let people = null;

  function render(active) {
    const look = worn(active);
    root.querySelectorAll('[data-look]').forEach(n => { n.textContent = look.name; });
    look.items.forEach((item, i) => {
      figs[i].replaceChildren(renderFigure(look, i + 1, { lazy: true }));
      caps[i].innerHTML = `<p class="cap-label">${LABELS[i]}</p><h3>${item.name}</h3><p>${item.material}</p>`;
    });
    const fig = renderFigure(look, 3, { lazy: true, src: isLite() ? small(look.pose) : look.pose });
    $('final').replaceChildren(fig, ...(people ? [people.canvas] : []));
    people?.show([slot(fig, look)]).catch(() => people?.destroy());
  }
  store.subscribe(render);
  store.onTone(i => { if (i === store.get()) render(i); });
  render(store.get());

  if (looks.every(l => l.hasPhotos)) {
    loadScript(`${GSAP}/gsap.min.js`).then(() => loadScript(`${GSAP}/ScrollTrigger.min.js`)).then(enhance)
      .catch(e => console.warn('Animasi tidak tersedia, memakai foto biasa.', e));
  }

  function enhance() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      const film = makeFilm(), host = $('scene'), flat = createFlat(host, film);
      let tl, solid = null, wait, dead = false, near = false;

      // Bentuk 3D disiapkan begitu bagian ini mulai terlihat, supaya baju bisa diputar sampai belakang
      const dropSolid = () => { solid?.destroy(); solid = null; root.classList.add('is-flat'); };
      const prepare = async () => {
        if (isLite() || dead) return dropSolid();
        try {
          if (!solid) {
            const made = await createScene(host, film, on => host.classList.toggle('is-turning', on));
            if (isLite() || dead) return made.destroy();
            solid = made;
            made.canvas.addEventListener('webglcontextlost', dropSolid);
          }
          await solid.setLook(worn(store.get()));
        } catch (e) { console.warn('Baju 3D tidak tersedia, memakai foto saja.', e); dropSolid(); }
      };
      const seen = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting || near) return;
        near = true;
        prepare();
        startPeople();
      });
      if (isLite()) root.classList.add('is-flat'); else { seen.observe(root); onLite(dropSolid); }
      // Tinggi bagian ini berubah, jadi baru diaktifkan saat pengunjung belum melewati awalnya
      const activate = () => {
        if (dead || tl || root.getBoundingClientRect().top < -80) return;
        removeEventListener('scroll', activate);
        root.classList.add('is-3d');
        tl = buildTimeline(film, gsap, flat.refresh);
        ScrollTrigger.refresh();
      };
      addEventListener('scroll', activate, { passive: true });
      flat.setLook(worn(store.get())).then(activate);

      // Baju diganti setelah panggung bundar di atas selesai berputar, supaya putarannya mulus
      // Look bisa berganti sendiri di Lookbook: fotonya baru dimuat saat bagian ini benar-benar kelihatan
      let inView = false, stale = null;
      const view = new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        if (inView && stale !== null) { const i = stale; stale = null; change(i); }
      }, { rootMargin: '0px 0px -25% 0px' });
      view.observe(root);
      const change = i => {
        clearTimeout(wait);
        solid?.hide();
        if (!inView) { stale = i; return; }
        wait = setTimeout(() => { flat.setLook(worn(i)); if (near) prepare(); }, root.getBoundingClientRect().top < innerHeight * 0.5 ? 0 : 1000);
      };
      const off = store.subscribe(change), offTone = store.onTone(i => { if (i === store.get()) change(i); });
      return () => {
        dead = true;
        clearTimeout(wait);
        off();
        offTone();
        seen.disconnect();
        view.disconnect();
        removeEventListener('scroll', activate);
        tl?.scrollTrigger?.kill();
        tl?.kill();
        solid?.destroy();
        flat.destroy();
        gsap.set([$('intro'), ...caps, $('outro'), $('final'), host, $('turn-hint')], { clearProps: 'all' });
        root.classList.remove('is-3d', 'is-flat');
        ScrollTrigger.refresh();
      };
    });
  }

  // Model di akhir cerita ikut hidup
  async function startPeople() {
    if (people || isLite()) return;
    const host = $('final');
    try {
      const made = await createPeople(host, { looks, slots: [slot(host.firstChild, worn(store.get()))], onLost: () => { people = null; host.classList.remove('is-alive'); } });
      people = made;
      host.classList.add('is-alive');
      render(store.get());
    } catch (e) { console.warn('Model 3D tidak tersedia, memakai foto biasa.', e); }
  }

  function buildTimeline({ state, view }, gsap, refresh) {
    const [shirt, knit, outer] = state;
    const intro = $('intro'), outro = $('outro'), final = $('final'), scene = $('scene');
    gsap.set([...caps, outro], { autoAlpha: 0, y: 30 });
    gsap.set(final, { autoAlpha: 0 });
    const t = gsap.timeline({
      defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
      onUpdate: refresh,
    });
    const say = (i, from, to) => t.to(caps[i], { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, from).to(caps[i], { autoAlpha: 0, y: -24, duration: 0.3 }, to);
    // 1. Kemeja muncul dari gelap
    t.fromTo(shirt, { dim: 0.12 }, { dim: 1, y: 0, duration: 1.1, ease: 'power2.out' }, 0)
      .fromTo(view, { ry: -0.6 }, { ry: 0.25, duration: 2, ease: 'sine.inOut' }, 0)
      .to(intro, { autoAlpha: 0, y: -30, duration: 0.4 }, 0.6);
    say(0, 0.9, 1.95);
    // 2. Baju tengah turun membungkus kemeja
    t.to(knit, { y: 0, duration: 1.3, ease: 'power3.out' }, 1.9)
      .to(view, { step: 1, ry: -0.25, duration: 1.4 }, 2);
    say(1, 2.6, 3.65);
    // 3. Baju luar, lalu kamera mendekat ke ujung lengannya
    t.to(outer, { y: 0, duration: 1.3, ease: 'power3.out' }, 3.6)
      .to(view, { step: 2, ry: 0.2, duration: 1.4 }, 3.6)
      .to(view, { near: 1, ry: 0.5, duration: 1.4 }, 5)
      .to(view, { ry: 0.35, duration: 0.6, ease: 'none' }, 6.4);
    say(2, 4.3, 6.8);
    // 4. Mundur lagi, lalu dikenakan modelnya
    t.to(view, { near: 0, ry: 0, duration: 1.3 }, 6.9)
      .to($('turn-hint'), { autoAlpha: 0, duration: 0.3 }, 8.1)
      .to(scene, { autoAlpha: 0, duration: 0.5 }, 8.3)
      .to(final, { autoAlpha: 1, duration: 0.5 }, 8.2)
      .to(outro, { autoAlpha: 1, y: 0, duration: 0.4 }, 8.4)
      .to({}, { duration: 0.6 });
    t.fromTo($('progress'), { scaleX: 0 }, { scaleX: 1, duration: t.duration(), ease: 'none' }, 0);
    return t;
  }
}
