// Baju 3D: foto baju + peta kedalaman -> permukaan menggembung yang bisa diputar dan disinari.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js';
const UNIT = 1 / 400;                 // piksel foto -> satuan adegan
const BOX = { w: 840, h: 1550, cx: 412, cy: 560 };
const COLS = 105, ROWS = 194;
const FOV = 28, VIEW = 2 * Math.tan((FOV / 2) * Math.PI / 180);

const loadImage = src => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error(`Gagal memuat ${src}`));
  i.src = src;
});

function readDepth(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  let top = c.height, bottom = 0, left = c.width, right = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (data[(y * c.width + x) * 4 + 2] < 128) continue;
    top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x);
  }
  const k = BOX.w / c.width;
  return {
    height(u, v) {
      const fx = u * (c.width - 1), fy = v * (c.height - 1), x = Math.floor(fx), y = Math.floor(fy);
      const at = (X, Y) => { const p = (Math.min(Y, c.height - 1) * c.width + Math.min(X, c.width - 1)) * 4; return data[p] * 256 + data[p + 1]; };
      const tx = fx - x, ty = fy - y;
      const h = (at(x, y) * (1 - tx) + at(x + 1, y) * tx) * (1 - ty) + (at(x, y + 1) * (1 - tx) + at(x + 1, y + 1) * tx) * ty;
      return Math.max(0, (h / 65535 - 0.06) / 0.94);
    },
    mask() {
      const m = g.createImageData(c.width, c.height);
      for (let p = 0; p < data.length; p += 4) { m.data[p] = m.data[p + 1] = m.data[p + 2] = data[p + 2]; m.data[p + 3] = 255; }
      g.putImageData(m, 0, 0);
      return c;
    },
    h: (bottom - top) * k * UNIT,
    w: (right - left) * k * UNIT,
    mid: (BOX.cy - ((top + bottom) / 2) * k) * UNIT,
  };
}

export async function createScene(host) {
  const T = await import(THREE_URL);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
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
  const makeState = i => ({ x: 0, y: 0, z: 0, ry: 0, rx: 0, center: 0, focus: 0, dim: 1, nest: i * 0.05, slim: 1 - (2 - i) * 0.025 });
  const state = [0, 1, 2].map(makeState);
  const group = { ry: 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, spin: 0 };
  let parts = [], token = 0, visible = false, raf = 0, narrow = false, camD = 9, aspect = 1;

  const geometry = (depth, front) => {
    const geo = new T.PlaneGeometry(BOX.w * UNIT, BOX.h * UNIT, COLS, ROWS);
    geo.translate((BOX.w / 2 - BOX.cx) * UNIT, (BOX.cy - BOX.h / 2) * UNIT, 0);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, depth.height(uv.getX(i), 1 - uv.getY(i)) * front);
    geo.computeVertexNormals();
    return geo;
  };

  function dispose(list) {
    list.forEach(({ mesh }) => {
      root.remove(mesh);
      mesh.traverse(o => { if (o.isMesh) { o.geometry.dispose(); Object.values(o.material).forEach(v => v?.isTexture && v.dispose()); o.material.dispose(); } });
    });
  }

  async function setLook(look) {
    const mine = ++token;
    root.visible = false;                       // jangan tampilkan baju lama di bawah nama look baru
    let files;
    try {
      files = await Promise.all(look.garments.flatMap((g, i) => [loadImage(g), loadImage(look.depths[i])]));
    } catch (e) {
      if (mine === token) throw e;
    }
    if (mine !== token) return;                 // look sudah diganti lagi selagi memuat
    dispose(parts);
    rim.color.set(look.theme.accent).lerp(new T.Color('#fff'), 0.45);
    parts = look.items.map((item, i) => {
      const depth = readDepth(files[i * 2 + 1]);
      const map = new T.Texture(files[i * 2]);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = renderer.capabilities.getMaxAnisotropy();
      map.needsUpdate = true;
      const front = new T.Mesh(geometry(depth, 0.36 + i * 0.05), new T.MeshStandardMaterial({
        map, bumpMap: map, bumpScale: 1.6, roughness: 0.88, alphaTest: 0.45, alphaToCoverage: true, side: T.DoubleSide,
      }));
      const lining = new T.Color(item.hex).multiplyScalar(0.15);
      const back = new T.Mesh(geometry(depth, -0.2), new T.MeshStandardMaterial({
        color: lining, alphaMap: new T.CanvasTexture(depth.mask()), roughness: 1, alphaTest: 0.5, side: T.DoubleSide,
      }));
      const mesh = new T.Group();
      mesh.add(front, back);
      root.add(mesh);
      return { mesh, front, back, lining, depth };
    });
    root.visible = true;
    draw();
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
    draw();
  }

  function draw() {
    camera.position.set(pointer.x * 0.35, -0.1 - pointer.y * 0.2, camD);
    camera.lookAt(0, -0.1, 0);
    key.position.set(-3 + pointer.x * 5, 3 - pointer.y * 3, 6);
    root.rotation.y = group.ry + pointer.x * 0.16 + pointer.spin;
    const spread = narrow ? 0.3 : Math.min(1, aspect / 1.55);
    parts.forEach(({ mesh, front, back, lining, depth }, i) => {
      const s = state[i];
      const need = Math.max(depth.h / (VIEW * (narrow ? 0.52 : 0.74)), depth.w / (VIEW * aspect * (narrow ? 0.84 : 0.5)));
      const f = s.focus, away = Math.abs(s.x) > 4 ? 1 : 0;
      mesh.position.set(
        s.x * (away ? 1 : spread) * (narrow ? 1 - f : 1),
        s.y * (narrow ? 1 : 0) - depth.mid * s.center + (narrow ? 0.55 * f : 0),
        s.nest * (1 - s.center) + s.z + (camD - need) * f,
      );
      mesh.scale.x = 1 - (1 - s.slim) * (1 - s.center);   // lapisan dalam sedikit lebih ramping saat dikenakan
      mesh.rotation.set(s.rx, s.ry, 0);
      front.material.color.setScalar(s.dim);
      back.material.color.copy(lining).multiplyScalar(s.dim);
      mesh.visible = s.dim > 0.02;
    });
    renderer.render(scene, camera);
  }

  function loop() {
    raf = 0;
    if (!visible) return;
    pointer.x += (pointer.tx - pointer.x) * 0.07;
    pointer.y += (pointer.ty - pointer.y) * 0.07;
    if (!drag) pointer.spin *= 0.93;
    draw();
    raf = requestAnimationFrame(loop);
  }

  let drag = null;
  host.addEventListener('pointermove', e => {
    const r = host.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      pointer.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    }
    if (drag !== null) {
      pointer.spin = Math.max(-0.9, Math.min(0.9, pointer.spin + (e.clientX - drag) * 0.006));
      drag = e.clientX;
    }
  });
  host.addEventListener('pointerdown', e => { drag = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, () => { drag = null; }));
  host.addEventListener('pointerleave', () => { pointer.tx = pointer.ty = 0; });

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(loop);
  }).observe(host);
  resize();
  const reset = () => { state.forEach((s, i) => Object.assign(s, makeState(i))); group.ry = 0; };
  return { state, group, setLook, reset, canvas: renderer.domElement };
}
