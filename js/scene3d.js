// Panggung lapisan: tiga baju kain yang disusun, dipecah, dan bisa diputar penuh dengan jari atau mouse.
import { keepSmooth, BOX, clamp, isLight, loadCloth, loadMesh, loadThree } from './assets3d.js';
import { buildCloth } from './cloth.js';

const UNIT = 1 / 400;                 // piksel foto -> satuan adegan
const FOV = 28, VIEW = 2 * Math.tan((FOV / 2) * Math.PI / 180), STEP = 1 / 120;

export async function createScene(host) {
  const T = await loadThree();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const smooth = keepSmooth(renderer);
  host.append(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 60);
  scene.add(new T.HemisphereLight(0xffffff, 0x8a8a8c, 2.2));
  const key = new T.DirectionalLight(0xfffaf4, 2.2);
  key.position.set(-3, 3, 6);
  const rim = new T.DirectionalLight(0xffffff, 4);
  rim.position.set(4, 2.5, -3);
  scene.add(key, rim);
  const root = new T.Group();
  scene.add(root);

  // Nilai yang digerakkan timeline
  const makeState = i => ({ x: 0, y: 0, z: 0, ry: 0, rx: 0, center: 0, focus: 0, dim: 1, nest: 0, slim: 1 - (2 - i) * 0.045 });
  const state = [0, 1, 2].map(makeState);
  const group = { ry: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, spin: 0, v: 0 };
  let parts = [], token = 0, visible = false, raf = 0, narrow = false, camD = 9, aspect = 1, time = 0, last = 0, drag = null, settle = false;

  async function setLook(look) {
    const mine = ++token;
    root.visible = false;                       // jangan tampilkan baju lama di bawah nama look baru
    let files;
    try {
      files = await Promise.all(look.fronts.flatMap((f, i) => [loadCloth(f, isLight()), loadCloth(look.backs[i]), loadMesh(look.meshes[i])]));
    } catch (e) {
      if (mine === token) throw e;
    }
    if (mine !== token) return;                 // look sudah diganti lagi selagi memuat
    parts.forEach(p => { root.remove(p.mesh); p.cloth.dispose(); });
    rim.color.set(look.theme.accent).lerp(new T.Color('#fff'), 0.45);
    parts = look.items.map((item, i) => {
      const shape = files[i * 3 + 2];
      const cloth = buildCloth(T, { photo: files[i * 3], back: files[i * 3 + 1], mesh: shape, hex: item.hex });
      const mesh = new T.Group();
      cloth.group.scale.setScalar(UNIT);
      cloth.group.position.y = (BOX.cy - shape.top) * UNIT;
      mesh.add(cloth.group);
      root.add(mesh);
      return {
        mesh, cloth, h: shape.len * UNIT, w: shape.wide * UNIT, mid: (BOX.cy - shape.top - shape.len / 2) * UNIT,
        yaw: null, low: 0, vlow: 0, x: 0, bend: 0, vbend: 0,
      };
    });
    root.visible = true;
    draw(0);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    aspect = w / h;
    narrow = aspect < 0.9;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camD = Math.max(9, 2.2 / (VIEW * aspect * 0.86));
    camera.updateProjectionMatrix();
    draw(0);
  }

  function draw(dt) {
    camera.position.set(pointer.x * 0.35, -0.1 - pointer.y * 0.2, camD);
    camera.lookAt(0, -0.1, 0);
    key.position.set(-3 + pointer.x * 5, 3 - pointer.y * 3, 6);
    root.rotation.y = group.ry + pointer.x * 0.16;
    const spread = narrow ? 0.3 : Math.min(1, aspect / 1.55);
    parts.forEach((p, i) => {
      const { mesh, cloth } = p, s = state[i], u = cloth.uniforms;
      const need = Math.max(p.h / (VIEW * (narrow ? 0.52 : 0.74)), p.w / (VIEW * aspect * (narrow ? 0.84 : 0.5)));
      const f = s.focus, away = Math.abs(s.x) > 4 ? 1 : 0, nest = s.nest * (1 - s.center), yaw = s.ry + pointer.spin;
      const x = s.x * (away ? 1 : spread) * (narrow ? 1 - f : 1);
      mesh.position.set(
        x + Math.sin(yaw) * nest,
        s.y * (narrow ? 1 : 0) - p.mid * s.center + (narrow ? 0.55 * f : 0),
        Math.cos(yaw) * nest + s.z + (camD - need) * f,
      );
      mesh.scale.x = 1 - (1 - s.slim) * (1 - s.center);
      mesh.scale.z = 1 - (1 - s.slim) * 4 * (1 - s.center);   // lapisan dalam sedikit lebih ramping saat dikenakan
      mesh.rotation.set(s.rx, yaw, 0);
      cloth.dim(s.dim);
      mesh.visible = s.dim > 0.02;

      // Kain menyusul: ujung bawah telat berputar dan telat bergeser
      const total = yaw + root.rotation.y;
      if (p.yaw === null) { p.low = total; p.x = x; }
      p.yaw = total;
      const speed = dt ? clamp((x - p.x) / dt, 9) : 0;
      p.x = x;
      for (let t = 0; t < dt; t += STEP) {
        p.vlow += (48 * (total - p.low) - 5 * p.vlow) * STEP;
        p.low += p.vlow * STEP;
        p.vbend += (36 * (-speed * 0.045 - p.bend) - 4.2 * p.vbend) * STEP;
        p.bend += p.vbend * STEP;
      }
      const loose = 0.35 + 0.65 * s.center;               // saat dikenakan bertumpuk, gerakannya lebih kecil
      u.uTime.value = time + i * 2.4 * s.center;
      u.uTwist.value = (clamp(p.low - total, 0.8) + Math.sin(time * 0.9 + i * 2) * 0.05 * s.center) * loose;
      const bend = clamp(p.bend, 0.3) * loose + Math.sin(time * 1.1) * 0.01;
      u.uBend.value.set(Math.cos(total) * bend, Math.sin(total) * bend);
      u.uRipple.value = (6 + Math.min(20, Math.abs(p.vlow) * 5 + Math.abs(p.vbend) * 14)) * loose;
    });
    renderer.render(scene, camera);
  }

  function loop(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    smooth(dt);
    pointer.x += (pointer.tx - pointer.x) * 0.07;
    pointer.y += (pointer.ty - pointer.y) * 0.07;
    if (drag === null) {
      pointer.spin += pointer.v;
      pointer.v *= 0.94;
      // Putaran dibiarkan di tempatnya; begitu scroll dilanjutkan, baju kembali menghadap depan
      if (settle) pointer.spin += (Math.round(pointer.spin / (2 * Math.PI)) * 2 * Math.PI - pointer.spin) * 0.07;
    }
    draw(dt);
    raf = requestAnimationFrame(loop);
  }

  host.addEventListener('pointermove', e => {
    const r = host.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
    if (drag !== null) {
      const d = (e.clientX - drag) * 0.0085;
      pointer.spin += d;
      pointer.v = pointer.v * 0.5 + d * 0.5;
      drag = e.clientX;
    }
  });
  host.addEventListener('pointerdown', e => { drag = e.clientX; pointer.v = 0; settle = false; });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => { drag = null; }));
  host.addEventListener('pointerleave', () => { pointer.tx = pointer.ty = 0; });
  window.addEventListener('scroll', () => { settle = true; }, { passive: true });

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }).observe(host);
  resize();
  const reset = () => { state.forEach((s, i) => Object.assign(s, makeState(i))); group.ry = 0; };
  const hide = () => { token++; root.visible = false; };
  return { state, group, setLook, hide, reset, canvas: renderer.domElement };
}
