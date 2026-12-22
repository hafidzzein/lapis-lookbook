// Orang hidup: foto model diberi volume, lalu bernapas, dan badannya sedikit mengikuti kursor.
// Letak dan ukurannya mengikuti elemen halaman, jadi susunan CSS tetap yang mengatur.
import { keepSmooth, clamp, isLite, loadImage, loadThree, onLite, pause, readDepth } from './assets3d.js';

const W = 900, H = 1600, FEET = 1552, FOV = 16, STEP = 1 / 120;
const HEAD = `
uniform float uTurn, uNeck, uLean, uBreath, uHip, uArm, uTime, uHem;
float upT(vec3 p) { return clamp(p.y / 1480.0, 0.0, 1.0); }
float bodyTurn(vec3 p) { return uTurn * mix(0.3, 1.0, smoothstep(0.0, 0.62, upT(p))); }
mat2 bodyRot(vec3 p) { float a = bodyTurn(p); return mat2(cos(a), -sin(a), sin(a), cos(a)); }`;
const NORMAL = `#include <beginnormal_vertex>
objectNormal.xz = bodyRot(position) * objectNormal.xz;`;
const VERTEX = `#include <begin_vertex>
{ vec3 p = position; float t = upT(p);
  float chest = smoothstep(780.0, 1010.0, p.y) * (1.0 - smoothstep(uNeck - 60.0, uNeck, p.y));
  transformed.z += chest * uBreath * 9.0;
  transformed.x += p.x * chest * uBreath * 0.012;
  transformed.y += smoothstep(700.0, 1150.0, p.y) * uBreath * 5.0;
  float arm = smoothstep(125.0, 205.0, abs(p.x)) * smoothstep(1150.0, 640.0, p.y) * smoothstep(480.0, 640.0, p.y);
  transformed.z += arm * uArm * sign(p.x) * 70.0;
  transformed.x += arm * (sin(uTime * 1.3 + sign(p.x)) * 3.0 + uLean * 60.0);
  float hem = smoothstep(980.0, 560.0, p.y) * smoothstep(400.0, 560.0, p.y);
  transformed.z += hem * sin(p.x * 0.022 + p.y * 0.012 + uTime * 1.7) * uHem;
  transformed.xz = bodyRot(p) * transformed.xz;
  transformed.x += uLean * 1480.0 * pow(t, 1.6) + uHip * sin(t * 3.14159) ; }`;

export async function createPeople(host, { slots, looks, pull = 1, onLost }) {
  const T = await loadThree(), still = 34;      // saat tidak ada yang bergerak cukup 30 gambar per detik
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: true });
  const smooth = keepSmooth(renderer);
  const canvas = renderer.domElement;
  canvas.className = 'people';
  canvas.setAttribute('aria-hidden', 'true');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 10, 20000);
  const sun = new T.DirectionalLight(0xffffff, 1.7);
  scene.add(new T.AmbientLight(0xffffff, 1.95), sun);

  const cache = new Map();
  let queue = Promise.resolve();                   // foto naik ke kartu grafis satu per satu
  const upload = async photo => {
    const map = new T.Texture(photo);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    map.needsUpdate = true;
    await (queue = queue.then(pause).then(() => renderer.initTexture(map)));
    return map;
  };
  // Ganti warna baju: orangnya sama, hanya fotonya yang ditukar
  async function recolor(look) {
    const p = await cache.get(look.id), src = look.images[2];
    if (!p || p.src === src) return;
    p.src = src;
    const map = await upload(await loadImage(src));
    if (p.src !== src || dead) return map.dispose();
    p.mat.map.dispose();
    p.mat.map = map;
  }
  const load = look => {
    if (!cache.has(look.id)) cache.set(look.id, (async () => {
      const [photo, map16] = await Promise.all([loadImage(look.images[2]), loadImage(look.body)]);
      const depth = readDepth(map16);
      const uniforms = Object.fromEntries(['uTurn', 'uLean', 'uBreath', 'uHip', 'uArm', 'uTime', 'uHem'].map(n => [n, { value: 0 }]));
      uniforms.uNeck = { value: FEET - look.figure.neck };
      const geo = new T.PlaneGeometry(W, H, 72, 128);
      geo.translate(0, FEET - H / 2, 0);
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) pos.setZ(i, depth.height(uv.getX(i), 1 - uv.getY(i)) * 92);
      geo.computeVertexNormals();
      const map = await upload(photo);
      const mat = new T.MeshStandardMaterial({ map, roughness: 1, transparent: true, alphaTest: 0.03 });
      mat.customProgramCacheKey = () => 'orang';
      mat.onBeforeCompile = s => {
        Object.assign(s.uniforms, uniforms);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${HEAD}`)
          .replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', VERTEX);
      };
      const mesh = new T.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      return { src: look.images[2], mesh, mat, uniforms, seed: Math.random() * 20, turn: 0, vturn: 0, arm: 0, varm: 0, x: null, v: 0 };
    })());
    return cache.get(look.id);
  };

  let shown = [], w = 1, h = 1, camD = 1000, raf = 0, last = 0, time = 0, visible = false, dead = false, version = 0, busy = 0;
  const mouse = { x: null, y: 0 };
  const onMouse = e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; busy = performance.now() + 400; } };

  async function show(entries) {
    const mine = ++version;
    const people = await Promise.all(entries.map(e => load(e.look)));
    await Promise.all(entries.map(e => recolor(e.look)));
    if (mine !== version || dead) return;
    cache.forEach(async p => { (await p).mesh.visible = false; });
    shown = people.map((p, i) => ({ p, el: entries[i].el }));
  }

  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camD = h / 2 / Math.tan((FOV / 2) * Math.PI / 180);
    camera.position.z = camD;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const spring = (o, key, target, stiff, damp) => { o[`v${key}`] += (stiff * (target - o[key]) - damp * o[`v${key}`]) * STEP; o[key] += o[`v${key}`] * STEP; };

  function tick(now) {
    raf = 0;
    if (dead || !visible) return;
    raf = requestAnimationFrame(tick);
    smooth(now);
    if (dead || (now > busy && now - last < still - 4)) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    const base = canvas.getBoundingClientRect();
    for (const { p, el } of shown) {
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, k = r.height / H;
      const speed = p.x === null ? 0 : clamp((cx - p.x) / dt / r.height, 3);       // tinggi badan per detik
      p.x = cx;
      p.v += (speed - p.v) * 0.25;
      if (Math.abs(p.v) > 0.02) busy = now + 250;
      const idle = Math.sin(time * 0.45 + p.seed), off = clamp((cx - base.left - base.width / 2) / base.width, 0.5);
      const gaze = mouse.x === null ? idle * 0.3 : clamp((mouse.x - cx) / innerWidth * 1.7, 1);
      for (let t = 0; t < dt; t += STEP) {
        spring(p, 'turn', pull * gaze * 0.06 - off * 0.04 + idle * 0.012, 34, 7.5);
        spring(p, 'arm', p.v * 0.12 + p.vturn * 0.3, 30, 4.5);
      }
      const u = p.uniforms;
      u.uTurn.value = clamp(p.turn, 0.09);      // sedikit saja: badannya foto bervolume tipis, diputar jauh wajahnya terhimpit
      u.uLean.value = Math.sin(time * 0.6 + p.seed) * 0.0035   // tetap tegak saat berpindah;
      u.uBreath.value = Math.sin(time * 1.55 + p.seed);
      u.uHip.value = Math.sin(time * 0.6 + p.seed) * 7;
      u.uArm.value = clamp(p.arm, 0.9) + Math.sin(time * 0.9 + p.seed) * 0.1;
      u.uHem.value = 3 + Math.min(16, Math.abs(p.v) * 2 + Math.abs(p.vturn) * 8);
      u.uTime.value = time + p.seed;
      const opacity = +getComputedStyle(el).opacity;
      p.mat.opacity = opacity;
      p.mesh.visible = opacity > 0.01 && r.width > 0;
      p.mesh.renderOrder = r.height;
      p.mesh.position.set(cx - base.left - w / 2, h / 2 - (r.bottom - base.top) + (H - FEET) * k, r.height * 0.2 - h * 0.2);
      p.mesh.scale.setScalar(k * (camD - p.mesh.position.z) / camD);
      p.mesh.position.x *= (camD - p.mesh.position.z) / camD;
      p.mesh.position.y *= (camD - p.mesh.position.z) / camD;
    }
    sun.position.set(mouse.x === null ? -0.5 : (mouse.x / innerWidth - 0.5) * 1.6, 0.6, 2);
    renderer.render(scene, camera);
  }

  await show(slots.map(s => ({ el: s.el, look: s.look ?? looks[0] })));
  host.append(canvas);
  const sizes = new ResizeObserver(resize), seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  });
  resize();
  sizes.observe(canvas);
  seen.observe(host);
  addEventListener('pointermove', onMouse, { passive: true });
  const destroy = () => {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    sizes.disconnect(); seen.disconnect();
    removeEventListener('pointermove', onMouse);
    canvas.remove(); renderer.dispose();
    onLost?.();
  };
  canvas.addEventListener('webglcontextlost', destroy);
  if (isLite()) destroy(); else onLite(destroy);
  return { canvas, show, recolor, destroy };
}
