# LAPIS Lookbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Satu halaman lookbook interaktif "LAPIS": pilih look, lihat lapisannya saat scroll, masukkan ke tas.

**Architecture:** Situs statis. Data look di `js/data.js`, logika murni di `js/state.js` (diuji dengan `node --test`), dan tiap bagian halaman punya satu modul render. Modul berkomunikasi lewat store kecil: ganti look aktif akan memberi tahu semua pelanggan.

**Tech Stack:** HTML, CSS, JavaScript ES modules, GSAP + ScrollTrigger (CDN), Node 26 `node:test`, ffmpeg (WebP), Higgsfield CLI (gambar).

**Spec:** `docs/superpowers/specs/2026-12-22-lapis-lookbook-design.md`

## Global Constraints

- Teks antarmuka berbahasa Indonesia; brand "LAPIS".
- Tanpa framework, pembayaran, akun, database, atau model 3D.
- Tepat 5 look, tiap look 3 gambar berurutan: kemeja → + lapisan tengah → lengkap. Ukuran XS, S, M, L, XL.
- Gambar WebP transparan, ukuran kanvas sama (900×1600), telapak kaki di garis yang sama.
- Tidak memakai brand, teks, atau gambar dari video referensi.
- Jalan lokal: `python -m http.server 5173`. Harus nyaman di 1440×900 dan 375×812.
- Kredit generator dipakai hanya setelah saldo dan perkiraan biaya disetujui.
- Folder ini bukan repo git, jadi tidak ada langkah commit.

## Review Focus

1. Gambar gagal atau lambat dimuat → panggung tetap rapi, nama look tampil, tidak ada ikon rusak (Task 3).
2. Panah diklik cepat berkali-kali → berakhir di look yang benar, warna dan panel cocok (Task 3).
3. Ganti look lalu scroll → bagian lapisan menampilkan look yang baru (Task 4).
4. HP diputar atau jendela diubah ukurannya saat bagian lapisan tertahan → posisi tidak rusak (Task 4).
5. `localStorage` diblokir atau isinya rusak → tas mulai dari 0, halaman tetap jalan (Task 1).

## File

```
index.html        kerangka semua bagian
css/style.css     tata letak dan variabel warna --bg --ink --accent --panel
js/data.js        LOOKS
js/state.js       store, tas, filter (tanpa DOM)
js/stage.js       panggung dan panel
js/layers.js      bongkar lapisan
js/collection.js  koleksi dan filter
js/main.js        merangkai modul, header
assets/raw/       hasil generator
assets/img/       WebP siap pakai
tests/            state.test.js, data.test.js
```

---

### Task 1: Data dan logika

**Files:** Create `js/data.js`, `js/state.js`, `tests/state.test.js`, `tests/data.test.js`, `package.json` (`{"type":"module"}`)

**Interfaces — Produces:**
- `LOOKS: Array<{id, name, description, theme:{bg,ink,accent,panel}, colors:[{name,hex}], items:[{layer:'kemeja'|'tengah'|'luar', category:'kemeja'|'sweater'|'jaket', name, material}] /* 3, urut */, images:[string,string,string] /* assets/img/<id>-1..3.webp */}>`
- `createStore(count) -> {get():number, set(i), next(), prev(), subscribe(fn(i))}`
- `createBag(storage) -> {count():number, add(lookId, size):number}` dengan kunci `lapis-bag`
- `filterItems(looks, category:'semua'|'kemeja'|'sweater'|'jaket') -> Array<item & {lookId, image}>` dengan `image` = gambar lapisan item itu

- [ ] **Step 1: Tulis test**

```js
test('index berputar', () => { const s = createStore(5); s.prev(); assert.equal(s.get(), 4); s.next(); assert.equal(s.get(), 0); });
test('pelanggan hanya dipanggil saat berubah', () => { const s = createStore(5); let n = 0; s.subscribe(() => n++); s.set(0); s.set(2); assert.equal(n, 1); });
test('tas bertambah dan tersimpan', () => { const m = mem(); createBag(m).add('a', 'M'); assert.equal(createBag(m).count(), 1); });
test('storage rusak mulai dari 0', () => { assert.equal(createBag(mem({'lapis-bag': '{x'})).count(), 0); });
test('storage diblokir tetap bisa add', () => { const bad = { getItem() { throw 1 }, setItem() { throw 1 } }; assert.equal(createBag(bad).add('a', 'M'), 1); });
test('filter jaket', () => { assert.equal(filterItems(LOOKS, 'jaket').length, 5); assert.equal(filterItems(LOOKS, 'semua').length, 15); });
test('data lengkap', () => { assert.equal(LOOKS.length, 5); for (const l of LOOKS) { assert.equal(l.images.length, 3); assert.deepEqual(l.items.map(i => i.layer), ['kemeja','tengah','luar']); } });
```
(`mem(init)` = storage tiruan berbasis objek, ditulis di file test.)

- [ ] **Step 2:** `node --test` → FAIL (modul belum ada).
- [ ] **Step 3:** Tulis `data.js` (5 look, tiap `luar` berkategori `jaket`) dan `state.js`.
- [ ] **Step 4:** `node --test` → semua PASS.

### Task 2: Gambar satu look (gerbang persetujuan)

**Files:** Create `assets/raw/`, `assets/img/<id>-{1,2,3}.webp`, `assets/README.md` (model, prompt, dan pengaturan yang dipakai)

**Interfaces — Consumes:** `LOOKS[0]` dari Task 1. **Produces:** resep prompt yang dipakai ulang di Task 6.

- [ ] **Step 1:** Muat skill `higgsfield-generate`; cek saldo dan biaya per gambar. Tampilkan perkiraan untuk 3 gambar dan 15 gambar, lalu **tunggu persetujuan**.
- [ ] **Step 2:** Buat gambar lengkap (lapisan 3): satu badan penuh, menghadap depan, latar polos, cahaya studio lembut.
- [ ] **Step 3:** Edit gambar itu menjadi lapisan 2 (tanpa lapisan luar) dan lapisan 1 (hanya kemeja); orang, pose, dan bingkai tetap.
- [ ] **Step 4:** Hapus latar, samakan kanvas 900×1600, ubah ke WebP (ffmpeg), target di bawah 200 KB per gambar.
- [ ] **Step 5:** Tumpuk ketiganya untuk cek pergeseran dan wajah, kirim ke user, **tunggu penilaian** sebelum lanjut.

### Task 3: Kerangka dan panggung look

**Files:** Create `index.html`, `css/style.css`, `js/stage.js`, `js/main.js`, `.claude/launch.json` (server `lapis`, port 5173)

**Interfaces — Consumes:** `LOOKS`, `createStore`, `createBag`. **Produces:** `initStage(root, {looks, store, bag, onBagChange(count)})`; `main.js` memegang satu `store` untuk semua modul.

- [ ] **Step 1:** Header (menu Lookbook, Lapisan, Koleksi, tas) dan panggung 5 model: aktif di tengah, lainnya kecil dan pudar; di ≤768px panel pindah ke bawah.
- [ ] **Step 2:** Ganti look lewat panah, klik model, geser jari, tombol ←/→. Variabel warna di `:root` diganti dengan transisi 600ms; animasi baru menimpa yang lama.
- [ ] **Step 3:** Panel: nama, deskripsi, warna (hanya titik dan nama), ukuran (default M), 3 item, "Masukkan look ke tas".
- [ ] **Step 4:** Look yang belum punya gambar atau gagal dimuat memakai siluet SVG pengganti dengan nama look.
- [ ] **Step 5:** Verifikasi di browser 1440×900 dan 375×812: keempat cara ganti bekerja; 10 klik panah cepat berakhir di "01 / 05" dengan panel cocok; blokir satu gambar → siluet tampil; tambah ke tas lalu muat ulang → angka tetap; console bersih.

### Task 4: Bongkar lapisan

**Files:** Create `js/layers.js`; modify `index.html`, `css/style.css`, `js/main.js`

**Interfaces — Consumes:** `LOOKS`, `store.subscribe`. **Produces:** `initLayers(root, {looks, store})`

- [ ] **Step 1:** Bagian tertahan (ScrollTrigger pin + scrub, panjang 300% viewport): gambar 1 → 2 → 3 dengan keterangan `name` dan `material`, plus garis kemajuan.
- [ ] **Step 2:** Saat look aktif berganti, ganti gambar dan teks, lalu `ScrollTrigger.refresh()`.
- [ ] **Step 3:** `prefers-reduced-motion: reduce` atau GSAP gagal dimuat → tanpa pin, tiga gambar berurutan; transisi panggung instan.
- [ ] **Step 4:** Verifikasi: scroll naik-turun mulus di dua ukuran; pilih look 3 lalu scroll → look 3; ubah ukuran saat tertahan → tidak bergeser; mode reduce menampilkan tiga gambar.

### Task 5: Koleksi dan penutup

**Files:** Create `js/collection.js`; modify `index.html`, `css/style.css`, `js/main.js`

**Interfaces — Consumes:** `filterItems`, `store.set`. **Produces:** `initCollection(root, {looks, store})`

- [ ] **Step 1:** Grid kartu item (lazy load), filter Semua / Kemeja / Sweater / Jaket & Coat.
- [ ] **Step 2:** Klik kartu → pilih look-nya dan scroll ke panggung.
- [ ] **Step 3:** Kalimat penutup dan footer.
- [ ] **Step 4:** Verifikasi: jumlah kartu 15 / sesuai filter; klik kartu membuka look yang benar.

### Task 6: Gambar 4 look sisanya

**Files:** Create `assets/img/<id>-{1,2,3}.webp` untuk `LOOKS[1..4]`; modify `js/data.js` (warna tema mengikuti gambar)

**Interfaces — Consumes:** resep di `assets/README.md`.

- [ ] **Step 1:** Ulangi Task 2 langkah 2–4 untuk 4 look dengan model beragam dan cahaya sama.
- [ ] **Step 2:** Buat lembar kontak 15 gambar; samakan tinggi dan garis kaki; kirim ke user.

### Task 7: Pemeriksaan akhir

- [ ] **Step 1:** `node --test` → semua PASS.
- [ ] **Step 2:** Jalankan seluruh daftar "Cara memastikan hasilnya benar" di spec pada dua ukuran layar; console tanpa error.
- [ ] **Step 3:** Kirim screenshot laptop dan HP ke user.
