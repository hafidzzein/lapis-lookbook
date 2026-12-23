// Sepatu 3D: foto sepasang sepatu dipisah jadi dua lapis yang masing-masing punya kedalaman (tools/shoe_depth.py).
// Yang terlihat hanya sisi yang difoto, jadi putarannya dibatasi sampai sebelum bentuknya tertarik.
import { keepSmooth, loadImage, loadThree } from './assets3d.js';

const W = 900, H = 620, NEAR = 60, FAR = -760, MID = -210;      // NEAR dan FAR sama dengan di shoe_depth.py
const NX = 150, NY = 104, PITCH = 25 * Math.PI / 180, LEFT = -0.2, RIGHT = 0.14, STEP = 1 / 120, FOV = 18;

const limit = v => Math.max(LEFT, Math.min(RIGHT, v));

function readZ(img) {
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height), rows = c.height / 2;
  const at = (x, y, n) => { const p = ((y + n * rows) * c.width + x) * 4; return FAR + (data[p] * 256 + data[p + 1]) / 65535 * (NEAR - FAR); };
  // u, v = 0..1 di foto; n = 0 sepatu depan, 1 sepatu belakang
  return (u, v, n) => {
    const fx = Math.max(0, Math.min(c.width - 1.001, u * c.width - 0.5)), fy = Math.max(0, Math.min(rows - 1.001, v * rows - 0.5)), x = Math.floor(fx), y = Math.floor(fy), a = fx - x, b = fy - y;
    return (at(x, y, n) * (1 - a) + at(x + 1, y, n) * a) * (1 - b) + (at(x, y + 1, n) * (1 - a) + at(x + 1, y + 1, n) * a) * b;
  };
}

export async function createShoe(host, { photo, depth }) {
  const [T, pic, map] = await Promise.all([loadThree(), loadImage(photo), loadImage(depth)]);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true }), canvas = renderer.domElement, smooth = keepSmooth(renderer);
  canvas.className = 'shoe-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 100, 9000), turn = new T.Group();
  scene.add(turn);
  const paper = img => { const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  let texture = paper(pic);
  const mat = new T.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.03, side: T.DoubleSide }), z = readZ(map);
  const cam = H / 2 / Math.tan(FOV / 2 * Math.PI / 180);
  const layers = [1, 0].map(n => {               // yang belakang digambar dulu
    const geo = new T.PlaneGeometry(W, H, NX, NY), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i), d = z(u, v, n) - MID, k = (cam - d) / cam;    // k: dari depan hasilnya persis fotonya
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, d);
      uv.setY(i, 1 - (v + n) / 2);
    }
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 1 - n;
    turn.add(mesh);
    return geo;
  });
  const axis = new T.Vector3(0, Math.cos(PITCH), Math.sin(PITCH)), side = new T.Vector3(1, 0, 0), tip = new T.Quaternion();
  let yaw = LEFT, vyaw = 0, tilt = 0, goal = 0, up = 0, held = 0, raf = 0, last = 0, dead = false;

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = cam * canvas.clientHeight / (host.clientWidth * H / W);       // foto selebar kotaknya, kanvasnya lebih longgar
    camera.updateProjectionMatrix();
    wake();
  }
  function tick(now) {
    raf = 0;
    if (dead) return;
    smooth(now);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), to = limit(goal + held);
    last = now;
    for (let t = 0; t < dt; t += STEP) { vyaw += (60 * (to - yaw) - 11 * vyaw) * STEP; yaw += vyaw * STEP; }
    tilt += (up - tilt) * Math.min(1, dt * 7);
    turn.quaternion.setFromAxisAngle(axis, yaw).premultiply(tip.setFromAxisAngle(side, tilt));
    renderer.render(scene, camera);
    if (Math.abs(vyaw) > 0.002 || Math.abs(to - yaw) > 0.001 || Math.abs(up - tilt) > 0.001) raf = requestAnimationFrame(tick);
  }
  function wake() { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  host.append(canvas);
  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  resize();
  return {
    canvas,
    aim(x, y = 0) { goal = x * 0.35; up = y * 0.5; wake(); },
    turnBy(d) { held = limit(held + d); wake(); },
    async dress(src) {
      const next = paper(await loadImage(src));
      if (dead) return next.dispose();
      texture.dispose();
      mat.map = texture = next;
      wake();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      canvas.remove();
      [...layers, mat, texture].forEach(o => o.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
