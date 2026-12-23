// Pemuat bersama untuk semua panggung 3D.
export const loadThree = () => import('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js');
export const BOX = { w: 840, h: 1550, cx: 412, cy: 560 };     // ukuran foto baju dan sumbu badannya
export const isLight = () => matchMedia('(max-width: 900px), (pointer: coarse)').matches;
export const clamp = (v, m) => Math.max(-m, Math.min(m, v));

// Versi ringan: tanpa 3D, hanya foto yang digeser. Dipakai di perangkat lemah atau mode hemat data,
// dan otomatis kalau 3D terbukti berat. Bisa dipaksa lewat alamat: ?versi=ringan atau ?versi=penuh
const asked = new URLSearchParams(location.search).get('versi');
let lite = asked === 'ringan' || (asked !== 'penuh' && (remembered() || navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 2 || !!navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType)));
const mark = () => document.documentElement.classList.toggle('is-lite', lite);
mark();
const waiting = new Set();
function remembered() { try { return sessionStorage.getItem('ringan') === '1'; } catch { return false; } }
export const isLite = () => lite;
export const onLite = fn => waiting.add(fn);
function goLite() {
  if (lite || asked === 'penuh') return;
  lite = true;
  mark();
  try { sessionStorage.setItem('ringan', '1'); } catch { /* tidak apa-apa, diukur lagi nanti */ }
  waiting.forEach(fn => fn());
}

// Dipanggil di setiap gambar. Kalau berat, ketajaman 3D diturunkan bertahap; kalau tetap berat, pindah ke versi ringan
export function keepSmooth(renderer) {
  let ratio = Math.min(devicePixelRatio, 1.5), n = 0, sum = 0, last = 0, slow = 0, start = 0;
  const least = Math.min(ratio, 1);
  renderer.setPixelRatio(ratio);
  return now => {
    const dt = now - last;
    last = now;
    if (dt > 700 || dt <= 0) { start = now; n = sum = slow = 0; return; }     // baru mulai atau baru terlihat lagi
    if (now - start < 800) return;
    sum += dt;
    if (++n < 40 && sum < 900) return;
    const mean = sum / n;
    n = sum = 0;
    if (mean <= 22) { slow = 0; return; }
    if (mean > 60 && ++slow > 1) return goLite();           // terlalu berat, tidak perlu dicoba bertahap
    if (ratio > least) renderer.setPixelRatio(ratio = Math.max(least, ratio * 0.8));
    else if (mean > 40 && mean <= 60 && ++slow > 1) goLite();
  };
}
export const pause = () => new Promise(r => setTimeout(r, 24));     // beri napas supaya halaman tidak tersendat

// Foto versi kecil (tools/small_photos.py), untuk yang memang tampil kecil atau perangkat ringan
export const small = src => src.replace('assets/img/', 'assets/img/kecil/');

export const loadImage = src => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => no(new Error(`Gagal memuat ${src}`));
  i.src = src;
});

// Kain untuk baju 3D, dibuka di latar belakang supaya animasi lain tidak tersendat
export async function loadCloth(src, tiny = false) {
  const r = await fetch(tiny ? small(src) : src);
  if (!r.ok) throw new Error(`Gagal memuat ${src}`);
  return createImageBitmap(await r.blob(), {
    imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
    ...(tiny && { resizeWidth: 420, resizeHeight: 775, resizeQuality: 'high' }),
  });
}

// Baju dari Blender: jumlah titik, jumlah indeks, baris bahu, letak dua ujung kerah, lalu posisi (1/8 piksel foto) dan segitiga
export async function loadMesh(src) {
  const r = await fetch(src);
  if (!r.ok) throw new Error(`Gagal memuat ${src}`);
  const buf = await r.arrayBuffer(), [n, m, top, neck] = new Uint32Array(buf, 0, 4);
  const raw = new Int16Array(buf, 16, n * 3), pos = new Float32Array(n * 3);
  let low = 0, wide = 0;
  for (let i = 0; i < pos.length; i++) pos[i] = raw[i] / 8;
  for (let i = 0; i < pos.length; i += 3) { low = Math.min(low, pos[i + 1]); wide = Math.max(wide, Math.abs(pos[i])); }
  return { pos, index: new Uint16Array(buf, 16 + Math.ceil(n * 6 / 4) * 4, m), top, neck: [neck & 0xffff, neck >>> 16], len: -low, wide: wide * 2 };
}

// R/G = kedalaman 16 bit, B = topeng
export function readDepth(img) {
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
    top: top * k, len: (bottom - top) * k, wide: (right - left) * k,       // piksel foto
  };
}
