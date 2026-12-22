// Rak 3D: tiap baju punya volume dari peta kedalaman, dan kain bagian bawah menyusul gerakan gantungannya.
import { keepSmooth, BOX, clamp, loadCloth, loadMesh, loadThree, pause } from './assets3d.js';
import { buildCloth } from './cloth.js';

const FOV = 20, SIDE = 1.16, STEP = 1 / 120;      // SIDE: sudut baju saat menyamping (radian)

export async function createRail(host, { items, onMove }) {
  const T = await loadThree();
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  const smooth = keepSmooth(renderer);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 10, 9000);
  scene.add(new T.HemisphereLight(0xffffff, 0xb9a894, 1.9));
  const key = new T.DirectionalLight(0xfffaf2, 1.75);
  key.position.set(-3, 3, 5);
  const fill = new T.DirectionalLight(0xffffff, 0.6);
  fill.position.set(5, 1, 2);
  scene.add(key, fill);

  // Gantungan dipakai bersama
  const wood = new T.MeshStandardMaterial({ color: 0xb98a57, roughness: 0.55 });
  const steel = new T.MeshStandardMaterial({ color: 0x77736f, roughness: 0.4, metalness: 0.3 });
  const tube = (pts, r, n) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, 10);
  const barGeo = tube([[-190, -52, 0], [-110, -4, 0], [-40, 38, 0], [0, 48, 0], [40, 38, 0], [110, -4, 0], [190, -52, 0]], 11, 40);
  // celana dijepit dua penjepit di palang lurus
  const rodGeo = tube([[-215, 40, 0], [0, 40, 0], [215, 40, 0]], 6, 4), clipGeo = new T.BoxGeometry(28, 84, 54);
  const hookGeo = tube([[0, 50, 0], [0, 96, 0], [10, 112, 0], [26, 128, 0], [24, 156, 0], [0, 168, 0], [-23, 156, 0], [-26, 140, 0]], 3.6, 40);

  function build(item, photo, back, mesh) {
    const { group: cloth, uniforms, textures } = buildCloth(T, { photo, back, mesh, hex: item.hex });
    // Bayangan di dinding: titik-titik baju digambar kecil lalu diperbesar, jadi lembut dengan sendirinya
    const soft = document.createElement('canvas');
    soft.width = 34; soft.height = 58;
    const g = soft.getContext('2d');
    g.fillRect(0, 0, 34, 58);
    g.fillStyle = '#fff';
    g.globalAlpha = 0.035;
    for (let i = 0; i < mesh.pos.length; i += 3) g.fillRect(3 + (mesh.pos[i] + BOX.cx) / 35, 3 + (mesh.top - mesh.pos[i + 1]) / 32.3, 4, 4);
    const shade = new T.Mesh(new T.PlaneGeometry(BOX.w * 34 / 24, BOX.h * 58 / 48), new T.MeshBasicMaterial({ color: 0x3a2412, alphaMap: new T.CanvasTexture(soft), transparent: true, opacity: 0.17, depthWrite: false }));
    shade.geometry.translate(BOX.w / 2 - BOX.cx, mesh.top - BOX.h / 2, 0);
    shade.renderOrder = -1;
    const turn = new T.Group(), swing = new T.Group();
    turn.add(cloth, new T.Mesh(hookGeo, steel));
    if (item.clips) {
      turn.add(new T.Mesh(rodGeo, steel));
      [-150, 150].forEach(x => { const c = new T.Mesh(clipGeo, wood); c.position.set(x, 2, 0); turn.add(c); });
    } else turn.add(new T.Mesh(barGeo, wood));
    turn.position.y = -150;                      // titik ayun ada di pengait
    swing.add(turn);
    const root = new T.Group();
    root.add(shade, swing);
    root.visible = false;
    scene.add(root);
    return { item, textures, root, swing, turn, shade, cloth, uniforms, on: false, x: 0, vx: 0, tx: 0, yaw: SIDE, vyaw: 0, low: SIDE, vlow: 0, a: 0, va: 0, b: 0, vb: 0, drop: 0, vdrop: 0, seed: Math.random() * 9 };
  }

  const parts = new Map();
  let queue = Promise.resolve();
  await Promise.all(items.map(async item => {
    const [photo, back, mesh] = await Promise.all([loadCloth(item.photo, true), loadCloth(item.back, true), loadMesh(item.mesh)]);
    await (queue = queue.then(async () => {      // satu baju per giliran, supaya halaman tidak tersendat
      await pause();
      const p = build(item, photo, back, mesh);
      parts.set(item.key, p);
      renderer.initTexture(p.textures[0]);
      await pause();
      renderer.initTexture(p.textures[1]);
    }));
  }));

  let order = [], active = -1, open = 300, w = 1, h = 1, camD = 1000, scroll = 0, vscroll = 0, solo = null, box = host;
  let raf = 0, last = 0, time = 0, visible = false, dead = false, busy = 0, look = 0, spin = 0, tilt = 0;

  // Di rak kainnya kecil; begitu detailnya dibuka, kain tajam menggantikannya
  async function sharpen(p) {
    if (p.sharp) return;
    p.sharp = true;
    const src = p.item.photo;
    try {
      const big = await Promise.all([loadCloth(p.item.photo), loadCloth(p.item.back)]);
      if (dead || src !== p.item.photo) return;
      p.textures.forEach((t, i) => { t.dispose(); t.image = big[i]; t.needsUpdate = true; });
    } catch { if (src === p.item.photo) p.sharp = false; }
  }

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camD = h / 2 / Math.tan((FOV / 2) * Math.PI / 180);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (raf) draw();
  }

  function step(p, dt, target) {
    const before = p.vx - vscroll;
    p.vx += (90 * (p.tx - p.x) - 17 * p.vx) * dt;
    p.x += p.vx * dt;
    const pull = clamp(((p.vx - vscroll) - (p.lastV ?? before)) / dt / open, 60);
    p.lastV = p.vx - vscroll;
    p.vyaw += (62 * (target - p.yaw) - 9 * p.vyaw) * dt;
    p.yaw += p.vyaw * dt;
    p.vlow += (46 * (p.yaw - p.low) - 4.6 * p.vlow) * dt;
    p.low += p.vlow * dt;
    p.va += (-34 * p.a - 3 * p.va - pull * 0.55) * dt;
    p.a = clamp(p.a + p.va * dt, 0.3);
    p.vb += (40 * (p.a - p.b) - 4 * p.vb - pull * 0.5) * dt;
    p.b = clamp(p.b + p.vb * dt, 0.55);
    p.vdrop += (70 * -p.drop - 11 * p.vdrop) * dt;
    p.drop += p.vdrop * dt;
  }

  function place(p, x, top, size, z) {
    const k = size / BOX.w, u = p.uniforms, breeze = Math.sin(time * 0.9 + p.seed);
    p.root.visible = Math.abs(x) < w / 2 + size;
    p.root.scale.setScalar(k);
    p.root.position.set(x, h / 2 - top + p.drop, z);
    p.swing.position.y = 150;
    p.swing.rotation.z = p.a + breeze * 0.006;
    p.turn.rotation.set(tilt * (solo ? 1 : 0), p.yaw, 0);
    // baju yang tergantung menyamping lebih pipih, dan mengembang saat dibuka
    p.cloth.scale.z = solo ? 0.9 : 0.55 + 0.3 * Math.max(0, Math.cos(p.yaw * 1.3));
    u.uTime.value = time + p.seed;
    u.uTwist.value = clamp(p.low - p.yaw, 0.9) + breeze * 0.035;
    const bend = clamp(p.b - p.a, 0.32) + Math.sin(time * 1.1 + p.seed * 2) * 0.008;
    u.uBend.value.set(Math.cos(p.yaw) * bend, Math.sin(p.yaw) * bend);
    u.uRipple.value = 5 + Math.min(22, Math.abs(p.vlow) * 5 + Math.abs(p.vb) * 14);
    p.shade.position.set(60, -50, -260);
    p.shade.scale.x = Math.max(0.3, Math.abs(Math.cos(p.low)));
    p.shade.rotation.z = p.b;
  }

  function draw() {
    camera.position.set(0, 0, camD);
    if (solo) {
      parts.forEach(p => { p.root.visible = false; });
      place(solo, 0, 30 + box.clientWidth * 0.2, box.clientWidth, 0);
    } else {
      parts.forEach(p => { if (!p.on) p.root.visible = false; });
      order.forEach((p, i) => {
        place(p, p.x - scroll - w / 2, 28 + open * 0.2, open, i === active ? open * 0.16 : 0);
        onMove(i, p.x - open / 2);
      });
    }
    renderer.render(scene, camera);
  }

  function tick(now) {
    raf = 0;
    if (dead || !(visible || solo)) return;
    raf = requestAnimationFrame(tick);
    smooth(now);
    const s = api.scrollOf();
    if (dead || (now > busy && s === scroll && now - last < 30)) return;      // diam: cukup 30 gambar per detik
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    vscroll = solo ? 0 : vscroll * 0.6 + ((s - scroll) / dt) * 0.4;
    scroll = s;
    for (let t = 0; t < dt; t += STEP) {
      if (solo) step(solo, STEP, look + spin);
      else order.forEach((p, i) => step(p, STEP, i === active ? look : SIDE - Math.atan((p.x - scroll - w / 2) / camD)));
    }
    if (solo || Math.abs(vscroll) > 2 || order.some(p => Math.abs(p.vx) > 2 || Math.abs(p.vyaw) > 0.03 || Math.abs(p.vdrop) > 2 || Math.abs(p.vb) > 0.06)) busy = now + 200;
    draw();
  }
  const wake = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  const sizes = new ResizeObserver(resize);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });

  const api = {
    canvas,
    scrollOf: () => 0,
    start() { host.append(canvas); sizes.observe(canvas); seen.observe(host); scroll = api.scrollOf(); resize(); wake(); },
    // fresh: susunan baru, baju dijatuhkan ke rel satu per satu
    arrange(keys, centers, on, size, fresh) {
      parts.forEach(p => { p.on = false; });
      open = size;
      active = on;
      order = keys.map((k, i) => {
        const p = parts.get(k);
        p.on = true;
        p.tx = centers[i];
        if (fresh) Object.assign(p, { x: centers[i], vx: 0, lastV: undefined, drop: 60 + i * 26, vdrop: 0, va: (i % 2 ? 1 : -1) * 0.9, vlow: 2 });
        return p;
      });
    },
    // Tangan menyapu kain: baju di dekat kursor ikut terdorong
    brush(x, dx) {
      order.forEach(p => {
        const near = 1 - Math.abs(p.x - scroll - x) / 110;
        if (near <= 0) return;
        const f = clamp(dx, 40) * near;
        p.vb += f * 0.035; p.va += f * 0.008; p.vlow += f * 0.05;
      });
    },
    aim(yaw, up = 0) { busy = performance.now() + 400; look = yaw; tilt = up; },
    // warna lain untuk satu barang: bentuknya tetap, kainnya diganti
    dress(key, { photo, back }) {
      const p = parts.get(key);
      if (!p || p.item.photo === photo) return;
      Object.assign(p.item, { photo, back });
      p.sharp = false;
      sharpen(p);
    },
    turnBy(d) { spin += d; if (solo) solo.vlow -= d * 2; },
    openPiece(key, target) {
      solo = parts.get(key);
      sharpen(solo);
      box = target;
      look = spin = tilt = 0;
      Object.assign(solo, { yaw: -0.75, vyaw: 3, low: -1.1, drop: 40, vdrop: 0, a: 0.1, b: 0.25 });
      target.append(canvas);
      resize(); wake();
    },
    closePiece() { solo = null; look = spin = tilt = 0; host.append(canvas); resize(); wake(); },
    destroy() { dead = true; cancelAnimationFrame(raf); sizes.disconnect(); seen.disconnect(); canvas.remove(); renderer.dispose(); },
  };
  return api;
}
