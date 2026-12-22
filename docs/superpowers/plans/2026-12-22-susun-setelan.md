# Susun Setelan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Pengunjung menyusun satu setel (atasan, celana, sepatu) di model perempuan atau laki-laki, lalu memasukkannya ke tas.

**Architecture:** Alat Python memotong 18 foto di `assets/raw/` menjadi lapisan WebP seukuran bingkai yang sama. `js/outfit.js` berisi data dan logika tanpa DOM; `js/builder.js` menumpuk tiga `<img>` dan mengurus pilihan. Tas memakai format isi yang sudah ada (`lookId`, `size`), dengan kode khusus untuk setel.

**Tech Stack:** HTML, CSS, JavaScript tanpa framework, `node --test`, Python 3.12 (Pillow, NumPy, SciPy, OpenCV).

**Spec:** `docs/superpowers/specs/2026-12-22-susun-setelan-design.md`

## Global Constraints

- Bingkai semua lapisan 900x1600; tiap berkas maksimal 150 KB (150.000 byte).
- Tanpa 3D dan tanpa animasi berat; pergantian hanya memudar singkat (200 ms), dan langsung berganti saat `prefers-reduced-motion`.
- Gambar hanya dimuat saat dipilih.
- Streetwear dan sporty, tanpa logo merek. Kemeja, sweater, dan luaran lama tidak menjadi pilihan.
- Lookbook, Lapisan, dan Koleksi tidak diubah. Tidak ada harga atau pembayaran.
- Teks antarmuka Bahasa Indonesia, nama barang Bahasa Inggris.
- `assets/raw/` tidak ikut Git. Kerja di branch `susun-setelan`.
- Skrip foto memakai paling banyak 4 proses sekaligus, dan bisa dijalankan untuk satu model atau satu barang saja.

## Penyesuaian terhadap rancangan

Ditemukan saat memeriksa ke-18 foto. Fotonya memakai dua wajah baru (`wanita dasar`, `pria dasar`); foto wajah lama ada di `assets/raw/lama`. Semuanya sejajar dengan foto dasarnya (geser 0 piksel), jadi tidak ada yang perlu difoto ulang karena bergeser.

1. **Tidak ada lapisan badan dasar berkemeja.** Lengan kemeja akan muncul di belakang lengan telanjang pada Boxy Tee. Sebagai gantinya, lapisan atasan memuat semua yang bukan celana dan sepatu: kepala, leher, lengan, tangan, dan atasannya. Urutan dari belakang: sepatu, celana, atasan.
2. **Ujung celana disamakan.** Celana yang lebih pendek akan menyisakan celah di atas sepatu rendah. Bagian kaki diregangkan ke bawah sampai garis yang sama.

Garis tiap celana ada di tabel `HEM` dalam `tools/outfit_layers.py`; semuanya disamakan ke y 1431. Sepatu dipotong di atas garis itu, jadi kerah High-Top tertutup celana.

3. **Jeans kedua model beda warna** (laki-laki biru tua, perempuan biru terang). Keduanya diwarnai ke Indigo yang sama.

## Review Focus

1. Pilihan ditekan cepat berkali-kali saat jaringan lambat: yang tampil harus pilihan terakhir (Task 4).
2. Satu gambar gagal dimuat: orang tetap utuh dengan pilihan sebelumnya, dan muncul pesan (Task 4).
3. Isi tas dari versi lama, atau kode setel yang rusak: barang lama tetap tampil, yang rusak dilewati (Task 3, Task 5).
4. Setel sama dengan ukuran berbeda: menjadi dua baris, bukan digabung (Task 3).
5. Ganti model: barang, warna, dan ukuran tidak kembali ke awal (Task 3).

---

### Task 1: Pemotong lapisan

**Files:**
- Create: `tools/outfit_layers.py`, `tools/check_layers.py`
- Create: `assets/img/susun/<model>-<id>.webp` (26 berkas)
- Modify: `docs/superpowers/specs/2026-12-22-susun-setelan-design.md` (bagian Cara kerja mengikuti penyesuaian di atas)

**Interfaces:**
- Produces: `<model>` = `wanita` atau `pria`. `<id>` atasan: `tee`, `hoodie`, `trackjacket`, `bomber`, `varsity`; celana: `jeans`, `cargo`, `trackpants`, `sweatpants`; sepatu: `lowsneaker`, `runner`, `gum`, `hightop`.
- Produces: `python tools/outfit_layers.py [model] [id ...]` dan `python tools/check_layers.py [--sheet FOLDER] [--second]`.

Sumber celana dan sepatu: `jeans-sneakers` = jeans + lowsneaker, `cargo-runner` = cargo + runner, `trackpants-gum` = trackpants + gum, `sweatpants-hightop` = sweatpants + hightop.

- [x] **Step 1: Siapkan alat.** Buat branch `susun-setelan`. Jalankan `python -m pip install scipy opencv-python-headless` (keduanya belum terpasang; perlu izin pemilik). Lulus kalau `python -c "import cv2, scipy"` tidak mengeluarkan galat.

- [x] **Step 2: Tulis pemeriksanya dulu** di `tools/check_layers.py`. Keluar dengan kode 1 dan menyebut nama kombinasinya bila salah satu gagal:
  - setiap berkas ada, 900x1600, RGBA, dan paling besar 150.000 byte;
  - untuk 80 kombinasi per model (5 x 4 x 4), tumpukan tidak punya piksel dengan alpha di bawah 250 di pita pinggang (dari 30 px di atas pinggang sampai y 880, x 390 sampai 510) dan di sumbu tiap kaki (lebar 40 px, y 960 sampai 1480). Letak sumbu diambil dari tengah tiap kaki celana di y 1300;
  - tidak ada piksel pink sisa celana foto (R - G > 90 dan B - G > 30) di lapisan atasan;
  - tidak ada piksel hijau (G - max(R, B) > 25) dengan alpha di atas 128 di lapisan warna pertama mana pun (warna kedua ada yang memang hijau).

  `--sheet` menyimpan lembar kontak semua kombinasi, satu gambar per model dan atasan. Hitung pada ukuran penuh hanya di pita yang diperiksa.

- [x] **Step 3: Jalankan** `python tools/check_layers.py`. Hasil yang diharapkan: gagal, berkas belum ada.

- [x] **Step 4: Tulis `tools/outfit_layers.py`.** Pakai cara penghapusan hijau dari fungsi `cut` di `tools/cutout.py`, lalu kecilkan ke 900x1600. Per jenis:
  - **Atasan:** semua yang bukan hijau, dikurangi celana pink dan sepatu. Tangan dipertahankan (kulit punya B lebih kecil dari G; pink sebaliknya). Pantulan pink di keliman dan jari dinetralkan. Beri bayangan tipis di bawah keliman.
  - **Celana:** batas atas adalah garis pinggang per foto, batas bawah garis ujung celana per foto; keduanya ditulis sebagai titik-titik di tabel dalam skrip. Tangan dan lengan dibuang, lalu bekasnya diisi dengan `cv2.inpaint`. Sisi pinggang dipangkas supaya tidak mengintip di samping jaket. Regangkan bagian y 960 ke bawah sampai garis tujuan.
  - **Sepatu:** semua di bawah garis ujung celana di fotonya, termasuk sedikit kulit pergelangan. Letaknya tidak digeser.

- [x] **Step 5: Potong satu model dulu.** `python tools/outfit_layers.py pria`, lalu buat lembar kontaknya dan periksa dengan mata pada ukuran penuh: keliman jaket, jari di atas celana, pinggang, dan pertemuan celana dengan sepatu. Bereskan tabel garis sebelum lanjut.

- [x] **Step 6: Potong model perempuan** dan periksa dengan cara yang sama. Perhatikan varsity yang terbuka di bawah dan rambut di sisi wajah.

- [x] **Step 7: Jalankan** `python tools/check_layers.py`. Harus lulus untuk 160 kombinasi. Kalau ada potongan yang tetap jelek karena fotonya, laporkan ke pemilik; jangan membuat foto baru sendiri.

- [x] **Step 8: Commit** `Lapisan baju, celana, dan sepatu untuk Susun Setelan`.

### Task 2: Warna kedua

**Files:**
- Create: `tools/outfit_colors.py`, `assets/img/susun/<model>-<id>-2.webp` (26 berkas)
- Modify: `assets/img/susun/{wanita,pria}-jeans.webp`

**Interfaces:**
- Consumes: berkas dan `check_layers.py` dari Task 1.
- Produces: akhiran `-2` untuk warna kedua, ukuran dan alpha sama persis dengan warna pertama.

| id | Warna 1 | Warna 2 |
|---|---|---|
| tee | Cream `#EFE8DA` | Black `#1D1D1F` |
| hoodie | Charcoal `#3A3A3D` | Sage `#8A9A82` |
| trackjacket | Navy `#1F2A4A` | Forest `#1F4A38` |
| bomber | Black `#1B1B1D` | Olive `#59603F` |
| varsity | Navy `#171C33` | Maroon `#5A1C28` |
| jeans | Indigo `#26364F` | Washed Black `#2F3033` |
| cargo | Olive `#5C6045` | Sand `#B8A585` |
| trackpants | Black `#202023` | Navy `#232D4B` |
| sweatpants | Grey `#A9ABAE` | Oatmeal `#D2C6B0` |
| lowsneaker | White `#F2F2F0` | Black `#232325` |
| runner | Light Grey `#D5D5D2` | Black `#2A2A2C` |
| gum | Cream `#E6DFD0` | Navy `#2B3550` |
| hightop | White `#EFEEE8` | Red `#A32A2C` |

- [x] **Step 1: Perluas `check_layers.py --second`:** 26 berkas `-2` ada, alpha sama dengan pasangannya, dan di area yang diwarnai median warnanya berjarak paling banyak 12 (Delta E, Lab) dari tabel. Jalankan; harus gagal.
- [x] **Step 2: Tulis `tools/outfit_colors.py`** dengan cara `paint` dari `tools/recolor.py` (lipatan kain dipertahankan). Yang tidak boleh berubah: kulit, rambut, tali celana, garis abu track jacket, lengan krem dan garis saku varsity, tali sepatu, dan sol gum. Samakan juga jeans warna pertama ke Indigo.
- [x] **Step 3: Jalankan** `python tools/check_layers.py --second`, harus lulus. Lihat lembar kontaknya; bayangan tidak boleh menjadi hitam rata dan putih tidak boleh terlihat kotor.
- [x] **Step 4: Commit** `Warna kedua untuk Susun Setelan`.

### Task 3: Data dan logika setel

**Files:**
- Create: `js/outfit.js`
- Test: `tests/outfit.test.js`

**Interfaces:**
- Produces:
  - `MODELS`: `[{ id: 'wanita', name: 'Perempuan' }, { id: 'pria', name: 'Laki-laki' }]`
  - `PARTS`: `{ atasan, celana, sepatu }`, masing-masing daftar `{ id, name, material, colors: [{ name, hex }, { name, hex }] }` dengan warna dari tabel Task 2.
  - `SIZES`: `{ atasan: ['S','M','L'], celana: ['28','30','32','34'], sepatu: ['37','38','39','40','41','42','43','44'] }`
  - `PAIRINGS`: daftar `{ atasan: [id, tone], celana: [id, tone], sepatu: [id, tone] }`
  - `layerSrc(model, id, tone) -> string`
  - `createOutfit() -> { get(), setModel(id), step(part, dir), setTone(part, tone), setSize(part, size), suggest() }`. `get()` mengembalikan salinan `{ model, picks: { [part]: { id, tone, size } } }`.
  - `encode(state) -> { lookId, size }` dan `decode(lookId, size) -> state | null`

Nama barang: Boxy Tee, Oversized Hoodie, Track Jacket, Bomber Jacket, Varsity Jacket; Straight Jeans, Cargo Pants, Track Pants, Wide Sweatpants; White Low Sneakers, Chunky Runner, Retro Gum-Sole Sneakers, High-Top Basketball. Karena punya warna hitam, `White Low Sneakers` ditulis `Low Sneakers`.

Paduan, berurutan (angka = urutan warna; yang pertama adalah setelan awal):

| Atasan | Celana | Sepatu |
|---|---|---|
| tee 0 | trackpants 0 | gum 0 |
| hoodie 0 | cargo 0 | runner 0 |
| trackjacket 0 | trackpants 1 | lowsneaker 0 |
| bomber 0 | jeans 0 | hightop 0 |
| varsity 0 | sweatpants 0 | hightop 0 |
| hoodie 1 | sweatpants 1 | lowsneaker 0 |
| tee 1 | cargo 1 | gum 0 |

Ukuran awal: M, 30, 40.

- [x] **Step 1: Tulis tes yang gagal** di `tests/outfit.test.js`:

```js
const start = { model: 'wanita', picks: {
  atasan: { id: 'tee', tone: 0, size: 'M' },
  celana: { id: 'trackpants', tone: 0, size: '30' },
  sepatu: { id: 'gum', tone: 0, size: '40' } } };

test('setelan awal', () => assert.deepEqual(createOutfit().get(), start));
test('ganti model tidak mengubah pilihan', () => {
  const o = createOutfit();
  o.step('celana', 1); o.setTone('sepatu', 1); o.setSize('atasan', 'L');
  const before = o.get().picks;
  o.setModel('pria');
  assert.equal(o.get().model, 'pria');
  assert.deepEqual(o.get().picks, before);
});
test('panah berputar dan warna kembali ke yang pertama', () => {
  const o = createOutfit();
  o.setTone('atasan', 1); o.step('atasan', -1);
  assert.deepEqual(o.get().picks.atasan, { id: 'varsity', tone: 0, size: 'M' });
  o.step('atasan', 1);
  assert.equal(o.get().picks.atasan.id, 'tee');
});
test('Pilihkan setelan memakai semua paduan bergiliran, ukuran tetap', () => {
  const o = createOutfit(), seen = [];
  o.setSize('sepatu', '43');
  for (let i = 0; i < PAIRINGS.length; i++) { o.suggest(); seen.push(encode(o.get()).lookId); }
  assert.equal(new Set(seen).size, PAIRINGS.length);
  assert.equal(o.get().picks.sepatu.size, '43');
});
test('kode untuk tas bisa dibaca kembali', () => {
  assert.deepEqual(encode(start), { lookId: 'susun:wanita:tee.0:trackpants.0:gum.0', size: 'M/30/40' });
  assert.deepEqual(decode('susun:wanita:tee.0:trackpants.0:gum.0', 'M/30/40'), start);
});
test('kode rusak ditolak', () => {
  for (const [id, size] of [['senja', 'M'], ['susun:wanita', 'M/30/40'], ['susun:alien:tee.0:jeans.0:gum.0', 'M/30/40'],
    ['susun:pria:tee.9:jeans.0:gum.0', 'M/30/40'], ['susun:pria:jeans.0:tee.0:gum.0', 'M/30/40'], ['susun:pria:tee.0:jeans.0:gum.0', 'M']])
    assert.equal(decode(id, size), null, `${id} ${size}`);
});
test('setel sama beda ukuran jadi dua baris', () => {
  const d = {}, bag = createBag({ getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } });
  bag.add('susun:pria:tee.0:jeans.0:gum.0', 'M/30/40');
  bag.add('susun:pria:tee.0:jeans.0:gum.0', 'M/32/40');
  assert.equal(bag.lines().length, 2);
});
test('semua lapisan ada dan paling besar 150 KB', () => {
  for (const m of MODELS) for (const p of Object.values(PARTS).flat()) for (const tone of [0, 1])
    assert.ok(statSync(new URL(`../${layerSrc(m.id, p.id, tone)}`, import.meta.url)).size <= 150_000, `${m.id} ${p.id} ${tone}`);
});
```

- [x] **Step 2: Jalankan** `node --test tests/outfit.test.js`. Harus gagal karena modulnya belum ada.
- [x] **Step 3: Tulis `js/outfit.js`** sesuai Interfaces. Tanpa DOM. `suggest()` maju satu paduan dari yang terakhir disarankan.
- [x] **Step 4: Jalankan** `node --test`. Semua tes lulus, termasuk yang lama.
- [x] **Step 5: Commit** `Data dan logika Susun Setelan`.

### Task 4: Bagian Susun Setelan

**Files:**
- Create: `js/builder.js`
- Modify: `index.html` (tautan menu `Susun` ke `#susun`; `<section id="susun">` di antara `#lookbook` dan `#lapisan`), `js/main.js`, `css/style.css`
- Test: `tests/builder.test.js`

**Interfaces:**
- Consumes: semua ekspor `js/outfit.js`; `loadImage(src)` dari `js/assets3d.js`; `flyToBag(src, from, scope, count)` dari `js/bag-ui.js`; `bag.add(lookId, size)`.
- Produces: `initBuilder(root, { bag })` dan `createSwap(load, show, fail)`. `createSwap` mengembalikan `request(state) -> Promise<void>`; `show(state)` dipanggil hanya untuk permintaan terakhir setelah ketiga gambarnya siap, `fail(lastShown)` hanya kalau permintaan terakhir gagal. Taruh `createSwap` di `js/outfit.js` supaya bisa dites tanpa browser.

- [x] **Step 1: Tulis tes yang gagal** untuk `createSwap` dengan `load` tiruan yang selesai saat diperintah:
  - `permintaan lama tidak menimpa yang baru`: minta A lalu B, selesaikan B lalu A; `show` terpanggil sekali, dengan B.
  - `gagal memuat mengembalikan pilihan terakhir`: A tampil, B gagal; `fail` menerima A dan `show` tidak menerima B.
  - `gagal yang sudah basi diabaikan`: minta A lalu B, A gagal, B selesai; `fail` tidak terpanggil.
- [x] **Step 2: Jalankan** `node --test tests/builder.test.js`, harus gagal. Tulis `createSwap`, jalankan lagi, harus lulus.
- [x] **Step 3: Tulis HTML dan `js/builder.js`.**
  - Judul `Susun setelanmu`. Pilihan model berupa radio. Tiap bagian: tombol panah kiri dan kanan (`aria-label` misalnya `Celana berikutnya`), nama barang dengan `aria-live="polite"`, bahan, dan dua warna.
  - Ukuran memakai gaya `.size` yang ada; ukuran sepatu boleh turun ke baris kedua.
  - Tombol `Pilihkan setelan` dan `Masukkan setel ke tas`. Sesudah masuk, teksnya `Sudah masuk tas` selama 2,2 detik seperti di Lookbook.
  - Pesan gagal: `Gambarnya gagal dimuat. Coba pilih lagi.` Pilihan dikembalikan ke yang sedang tampil.
  - Orang: tiga `<img>` bertumpuk dengan urutan sepatu, celana, atasan; `alt` hanya pada pembungkusnya (`role="img"`, menyebut model dan ketiga barang).
  - Gambar pertama dimuat lewat `IntersectionObserver` begitu bagian ini mulai terlihat (letaknya tepat di bawah layar pertama).
  - Untuk animasi masuk tas, gabungkan tiga lapisan ke kanvas 360x640 dan kirim `toDataURL()` ke `flyToBag`.
- [x] **Step 4: Tulis gayanya.** Laptop: orang di kiri dan panel di kanan. Di bawah 900 px: orang di atas, pilihan di bawah. Warna mengikuti `--bg`, `--ink`, `--panel` yang ada. Empat tautan menu harus muat di lebar 360 px. Target sentuh minimal 44 px.
- [x] **Step 5: Periksa di browser bawaan** (server di `.claude/launch.json`), pada 1366x768 dan 375x812:
  - tidak ada galat di konsol dan tidak ada geser ke samping;
  - tidak ada berkas `assets/img/susun/` yang diminta sebelum bagian ini didekati, lalu hanya yang dipilih;
  - ganti model mempertahankan pilihan; semua kontrol bisa dipakai dengan papan ketik;
  - Lookbook, Lapisan, dan Koleksi tetap berjalan seperti sebelumnya.
- [x] **Step 6: Jalankan** `node --test`, lalu commit `Bagian Susun Setelan di halaman utama`.

### Task 5: Setel di halaman Tas

**Files:**
- Modify: `js/bag-page.js`, `js/outfit.js`, `css/style.css`
- Test: `tests/outfit.test.js`

**Interfaces:**
- Consumes: `decode`, `layerSrc`, `PARTS`.
- Produces: `describeOutfit(lookId, size) -> { name, items: [{ name, color, size }], layers: [string, string, string] } | null` di `js/outfit.js`; `layers` berurutan sepatu, celana, atasan.

- [x] **Step 1: Tulis tes yang gagal:**

```js
test('isi setel untuk halaman Tas', () => {
  const d = describeOutfit('susun:pria:hoodie.1:cargo.0:runner.0', 'L/32/43');
  assert.equal(d.name, 'Setel Oversized Hoodie');
  assert.deepEqual(d.items, [
    { name: 'Oversized Hoodie', color: 'Sage', size: 'L' },
    { name: 'Cargo Pants', color: 'Olive', size: '32' },
    { name: 'Chunky Runner', color: 'Light Grey', size: '43' }]);
  assert.deepEqual(d.layers, ['runner', 'cargo', 'hoodie-2'].map(f => `assets/img/susun/pria-${f}.webp`));
  assert.equal(describeOutfit('senja', 'M'), null);
});
```

- [x] **Step 2: Jalankan** `node --test tests/outfit.test.js`, harus gagal. Tulis `describeOutfit`, jalankan lagi, harus lulus.
- [x] **Step 3: Sambungkan ke `js/bag-page.js`.** Satu setel menjadi satu baris: gambar kecil dari tiga lapisan, dan daftar tiga barang seperti `Cargo Pants, Olive, ukuran 32`. Label tombol memakai `ukuran L, 32, 43`. Satu setel dihitung satu barang. Look dan baju lama tetap lewat `describe` yang ada; kode rusak dilewati.
- [x] **Step 4: Periksa di browser bawaan**, laptop dan HP. Isi tas dengan satu look lama, satu baju, dua setel yang sama, satu setel beda ukuran, dan satu kode rusak. Harus muncul empat baris dan total 5 barang. Tambah, kurangi, dan hapus harus bekerja.
- [x] **Step 5: Pemeriksaan akhir.** `node --test`, `check_layers.py`, dan `check_layers.py --second` bisa dijalankan bersamaan; semuanya harus lulus. Lalu commit `Setel tampil di halaman Tas`.
