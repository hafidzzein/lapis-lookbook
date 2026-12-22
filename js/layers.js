import { renderFigure } from './figure.js';
import { createScene } from './scene3d.js';
import { createPeople } from './people3d.js';

const GSAP = 'https://cdn.jsdelivr.net/npm/gsap@3.13.0/dist';
const loadScript = src => new Promise((ok, no) => {
  const el = document.createElement('script');
  el.src = src;
  el.onload = ok;
  el.onerror = () => no(new Error(`Gagal memuat ${src}`));
  document.head.append(el);
});
const LABELS = ['Lapisan pertama', 'Lapisan kedua', 'Lapisan luar'];

// Dasar: tiga foto berurutan. Kalau GSAP + WebGL tersedia dan animasi tidak dimatikan: panggung 3D.
export function initLayers(root, { looks, store }) {
  const $ = n => root.querySelector(`[data-${n}]`);
  const steps = [...root.querySelectorAll('[data-step]')];
  const figs = steps.map(s => s.querySelector('[data-fig]'));
  const caps = steps.map(s => s.querySelector('[data-cap]'));

  // Kotak 9:16 di dalam bingkai final: foto dipasang rata bawah dan di tengah
  const slot = (fig, look) => ({ look, el: fig });
  let people = null;

  function render(active) {
    const look = looks[active];
    root.querySelectorAll('[data-look]').forEach(n => { n.textContent = look.name; });
    look.items.forEach((item, i) => {
      figs[i].replaceChildren(renderFigure(look, i + 1, { lazy: true }));
      caps[i].innerHTML = `<p class="cap-label">${LABELS[i]}</p><h3>${item.name}</h3><p>${item.material}</p>`;
    });
    const fig = renderFigure(look, 3, { lazy: true });
    $('final').replaceChildren(fig, ...(people ? [people.canvas] : []));
    people?.show([slot(fig, look)]).catch(() => people?.destroy());
  }
  store.subscribe(render);
  render(store.get());

  if (looks.every(l => l.hasPhotos)) {
    loadScript(`${GSAP}/gsap.min.js`).then(() => loadScript(`${GSAP}/ScrollTrigger.min.js`)).then(enhance)
      .catch(e => console.warn('Animasi tidak tersedia, memakai foto biasa.', e));
  }

  function enhance() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    let scenePromise;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      let tl, scene, unsubscribe, dead = false;
      const stop = () => {
        if (dead) return;
        dead = true;
        unsubscribe?.();
        scene?.canvas.removeEventListener('webglcontextlost', stop);
        removeEventListener('scroll', activate);
        tl?.scrollTrigger?.kill();
        tl?.kill();
        scene?.reset();
        gsap.set([$('intro'), ...caps, $('outro'), $('final'), $('scene'), $('turn-hint')], { clearProps: 'all' });
        root.classList.remove('is-3d');
        ScrollTrigger.refresh();
      };
      // Tinggi bagian ini berubah, jadi baru diaktifkan saat pengunjung belum melewati awalnya
      const activate = () => {
        if (dead || tl || root.getBoundingClientRect().top < -80) return;
        removeEventListener('scroll', activate);
        root.classList.add('is-3d');
        tl = buildTimeline(scene, gsap);
        ScrollTrigger.refresh();
      };
      scenePromise ??= createScene($('scene'));
      scenePromise.then(async s => {
        if (dead) return;
        scene = s;
        scene.canvas.addEventListener('webglcontextlost', stop);
        // Baju diganti setelah panggung bundar di atas selesai berputar, supaya putarannya mulus
        let wait;
        const off = store.subscribe(i => { clearTimeout(wait); scene.hide(); wait = setTimeout(() => scene.setLook(looks[i]).catch(stop), root.getBoundingClientRect().top < innerHeight * 0.5 ? 0 : 1000); });
        unsubscribe = () => { clearTimeout(wait); off(); };
        await scene.setLook(looks[store.get()]);
        startPeople();
        addEventListener('scroll', activate, { passive: true });
        activate();
      }).catch(e => { console.warn('Panggung 3D tidak tersedia, memakai foto biasa.', e); stop(); });
      return stop;
    });
  }

  // Model di akhir cerita ikut hidup
  async function startPeople() {
    if (people) return;
    const host = $('final');
    try {
      const made = await createPeople(host, { looks, slots: [slot(host.firstChild, looks[store.get()])], onLost: () => { people = null; host.classList.remove('is-alive'); } });
      people = made;
      host.classList.add('is-alive');
      render(store.get());
    } catch (e) { console.warn('Model 3D tidak tersedia, memakai foto biasa.', e); }
  }

  function buildTimeline({ state, group }, gsap) {
    const [shirt, knit, outer] = state;
    const intro = $('intro'), outro = $('outro'), final = $('final'), scene = $('scene');
    gsap.set([...caps, outro], { autoAlpha: 0, y: 36 });
    gsap.set(final, { autoAlpha: 0 });
    const t = gsap.timeline({
      defaults: { ease: 'power2.inOut', duration: 1 },
      scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.8 },
    });
    // 1. Utuh, berputar pelan ke depan
    t.fromTo(group, { ry: -0.5 }, { ry: 0, duration: 1.3, ease: 'power1.out' }, 0);
    // 2. Pecah jadi tiga
    t.to(shirt, { x: -2.35, y: 1.15, z: -0.5, ry: 0.5, center: 1 }, 1.1)
      .to(knit, { x: 0, y: 0, z: 0, ry: 0.12, center: 1 }, 1.1)
      .to(outer, { x: 2.35, y: -1.05, z: 0.4, ry: -0.5, center: 1 }, 1.1)
      .to(intro, { autoAlpha: 0, y: -36, duration: 0.45 }, 0.95);
    // 3. Satu per satu maju ke depan sambil berputar
    const park = [-6.5, 6.5, 7.5], at = [2.6, 4.4, 6.2];
    state.forEach((s, i) => {
      t.to(s, { x: -0.95, y: 0, z: 0, focus: 1, dim: 1 }, at[i])
        .to(s, { ry: -0.55, duration: 0.9 }, at[i])
        .to(s, { ry: 0.5, duration: 1, ease: 'sine.inOut' }, at[i] + 0.9)
        .to(caps[i], { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power2.out' }, at[i] + 0.55)
        .to(caps[i], { autoAlpha: 0, y: -36, duration: 0.3 }, at[i] + 1.75);
      if (i < 2) t.to(s, { x: park[0], focus: 0, ry: 1.1, dim: 0.4 }, at[i] + 1.8);
    });
    t.to(knit, { x: park[1], ry: -1, dim: 0.4 }, at[0]).to(outer, { x: park[2], ry: -1, dim: 0.4 }, at[0]);
    // 4. Menyatu lagi, lalu dikenakan modelnya
    state.forEach(s => t.to(s, { x: 0, y: 0, z: 0, ry: 0, focus: 0, center: 0, dim: 1, duration: 1.1 }, 8.1));
    t.to(scene, { autoAlpha: 0, duration: 0.5 }, 9.3)
      .to(final, { autoAlpha: 1, duration: 0.5 }, 9.2)
      .to($('turn-hint'), { autoAlpha: 0, duration: 0.3 }, 9.1)
      .to(outro, { autoAlpha: 1, y: 0, duration: 0.4 }, 9.4)
      .to({}, { duration: 0.6 });
    t.fromTo($('progress'), { scaleX: 0 }, { scaleX: 1, duration: t.duration(), ease: 'none' }, 0);
    return t;
  }
}
