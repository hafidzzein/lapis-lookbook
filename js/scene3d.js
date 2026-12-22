// Baju 3D untuk bagian Lapisan. Hanya tampil selama baju diputar dengan jari atau mouse.
import { keepSmooth, BOX, clamp, isLight, loadCloth, loadMesh, loadThree, pause } from './assets3d.js';
import { buildCloth } from './cloth.js';
import { covered, FOV, frame, UNIT } from './film.js';

const STEP = 1 / 120;

export async function createScene(host, { state, view }, onTurn) {
  const T = await loadThree();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const smooth = keepSmooth(renderer), canvas = renderer.domElement;
  host.append(canvas);

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.1, 60);
  scene.add(new T.HemisphereLight(0xfff4e4, 0x4a423c, 1.5));
  const key = new T.DirectionalLight(0xffe9cc, 3);
  key.position.set(-3, 3, 6);
  const rim = new T.DirectionalLight(0xffffff, 5);
  rim.position.set(4, 2.5, -3);
  const root = new T.Group();
  scene.add(key, rim, root);

  const turn = { spin: 0, v: 0 };
  let look = null, parts = [], token = 0, shown = false, dead = false, raf = 0, aspect = 1, time = 0, last = 0, drag = null, settle = false;

  async function setLook(next) {
    const mine = ++token;
    look = null;
    let files;
    try {
      files = await Promise.all(next.fronts.flatMap((f, i) => [loadCloth(f, isLight()), loadCloth(next.backs[i], isLight()), loadMesh((isLight() ? next.lights : next.meshes)[i])]));
    } catch (e) {
      if (mine === token) throw e;
    }
    if (mine !== token || dead) return;         // look sudah diganti lagi selagi memuat
    parts.forEach(p => { root.remove(p.mesh); p.cloth.dispose(); });
    parts = [];
    rim.color.set(next.theme.accent).lerp(new T.Color('#fff'), 0.45);
    const made = [];
    for (const [i, item] of next.items.entries()) {
      const shape = files[i * 3 + 2], cloth = buildCloth(T, { photo: files[i * 3], back: files[i * 3 + 1], mesh: shape, hex: item.hex }), mesh = new T.Group();
      cloth.group.scale.setScalar(UNIT);
      cloth.group.position.y = (BOX.cy - shape.top) * UNIT;
      mesh.add(cloth.group);
      made.push({ mesh, cloth, low: 0, vlow: 0 });
      for (const t of cloth.textures) { renderer.initTexture(t); await pause(); }       // naik ke kartu grafis sedikit demi sedikit
      if (mine !== token || dead) { made.forEach(p => p.cloth.dispose()); return; }
    }
    look = next;
    parts = made;
    parts.forEach(p => root.add(p.mesh));
    draw(0);
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    draw(0);
  }

  function draw(dt) {
    if (!look || dead) return;
    const cam = frame(look.cuts, view, aspect);
    camera.position.set(cam.x, cam.y, cam.d);
    camera.lookAt(cam.x, cam.y, 0);
    const yaw = view.ry * 0.4 + turn.spin;
    parts.forEach((p, i) => {
      const { mesh, cloth } = p, s = state[i], u = cloth.uniforms;
      mesh.visible = s.dim > 0.01 && s.y < 6.5;
      mesh.position.y = s.y;
      mesh.scale.set(s.slim, 1, 1 - (2 - i) * 0.16);          // lapisan dalam sedikit lebih ramping
      mesh.rotation.y = yaw;
      cloth.dim(s.dim);
      // Kain menyusul: ujung bawah telat berputar
      for (let t = 0; t < dt; t += STEP) {
        p.vlow += (48 * (yaw - p.low) - 5 * p.vlow) * STEP;
        p.low += p.vlow * STEP;
      }
      u.uTime.value = time;
      u.uTuck.value = covered(look.cuts, state, i) > 0.5 ? 1 : 0;
      u.uTwist.value = clamp(p.low - yaw, 0.8) * 0.45;
      u.uRipple.value = 2 + Math.min(12, Math.abs(p.vlow) * 3);
    });
    renderer.render(scene, camera);
  }

  // Muncul hanya selama baju diputar; begitu kembali menghadap depan, foto aslinya tampil lagi
  const show = on => { if (on !== shown) { shown = on; onTurn(on); } };
  function loop(now) {
    raf = 0;
    if (dead || !shown) return;
    smooth(now);
    if (dead) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), ease = 1 - Math.exp(-dt * 6), front = Math.round(turn.spin / (2 * Math.PI)) * 2 * Math.PI;
    last = now;
    time += dt;
    if (drag === null) {
      turn.spin += turn.v * dt * 60;
      turn.v *= Math.exp(-dt * 3.7);
      if (settle) turn.spin += (front - turn.spin) * ease;
      if (settle && Math.abs(front - turn.spin) < 0.03) { turn.spin = turn.v = 0; draw(dt); show(false); return; }
    }
    draw(dt);
    raf = requestAnimationFrame(loop);
  }

  host.addEventListener('pointermove', e => {
    if (drag === null || !look || dead) return;
    const d = (e.clientX - drag) * 0.0085;
    if (!shown) {
      if (Math.abs(e.clientX - drag) < 6) return;
      parts.forEach(p => { p.low = 0; p.vlow = 0; });
      show(true);
      last = performance.now();
      raf ||= requestAnimationFrame(loop);
    }
    turn.spin += d;
    turn.v = turn.v * 0.5 + d * 0.5;
    drag = e.clientX;
  });
  host.addEventListener('pointerdown', e => { drag = e.clientX; turn.v = 0; settle = false; });
  const drop = () => {
    drag = null;
    if (Math.abs(turn.spin) < 0.25) settle = true;       // cuma tergeser sedikit: langsung kembali
  };
  const scrolled = () => { settle = true; };
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, drop));
  window.addEventListener('scroll', scrolled, { passive: true });

  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  resize();
  return {
    canvas, setLook,
    hide() { token++; look = null; turn.spin = turn.v = 0; show(false); },
    destroy() {
      if (dead) return;
      dead = true;
      token++;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      show(false);
      ['pointerup', 'pointercancel'].forEach(t => window.removeEventListener(t, drop));
      window.removeEventListener('scroll', scrolled);
      canvas.remove(); renderer.dispose();
    },
  };
}
