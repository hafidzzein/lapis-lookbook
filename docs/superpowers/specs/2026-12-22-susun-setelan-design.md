# Rancangan: Susun Setelan

## Tujuan
Pengunjung menyusun satu setel dari atas sampai bawah, supaya tidak bingung menentukan mau pakai apa. Harus tetap ringan di perangkat lemah.

## Yang dibangun
Bagian baru **Susun Setelan** di halaman utama, di antara Lookbook dan Lapisan, plus tautannya di menu.

```
   [ Perempuan | Laki-laki ]

                 Atasan  <  Camel Long Coat     >   warna o o
      [orang]    Celana  <  Charcoal Trousers   >   warna o o
                 Sepatu  <  Black Loafers       >   warna o o
                 Ukuran  baju S M L | celana 28-34 | sepatu 37-44
                 [ Masukkan setel ke tas ]
```

- Pilih model dulu (perempuan atau laki-laki); setelan yang dipilih tetap terbawa saat model diganti.
- Gayanya streetwear dan sporty, bukan klasik (permintaan pemilik). Usulan daftar, masing-masing 2 warna, tanpa logo merek asli. Semua barang memakai logo milik sendiri, LAYERS (tiga huruf L bertumpuk, `assets/logo/layers.svg`), dicap oleh `tools/brand.py`:
  - Atasan baru: Boxy Tee, Oversized Hoodie, Track Jacket, Bomber Jacket, Varsity Jacket.
  - Kemeja hanya badan sementara untuk memotong celana dan sepatu, tidak menjadi pilihan atasan. Sweater dan luaran lama juga tidak dimasukkan.
  - Padanan harus nyambung (permintaan pemilik): setelan awal dan tombol "Pilihkan setelan" memakai paduan yang sudah dikurasi, misalnya track pants dengan kaos atau track jacket, bukan kemeja.
  - Celana: Straight Jeans, Cargo Pants, Track Pants, Wide Sweatpants.
  - Sepatu: White Low Sneakers, Chunky Runner, Retro Gum-Sole Sneakers, High-Top Basketball.
- Di HP, gambar orang di atas dan pilihan di bawahnya.
- Halaman Tas menampilkan satu setel sebagai satu baris berisi tiga barang beserta ukurannya.

## Urutan pengerjaan
1. **Uji coba dulu:** satu model, satu celana, satu sepatu, untuk memastikan tempelannya rapi. Kalau tidak rapi, rancangan ini dibahas lagi sebelum foto lain dibuat.
2. Celana untuk kedua model.
3. Sepatu untuk kedua model.
4. Sambungkan ke Tas.

## Hasil uji coba (22 Desember 2026)
Lulus: jeans dan sneakers baru jatuh tepat di badan dasar (geser 0,2 piksel) dan bisa ditukar dengan celana dan sepatu lama. Tepi bawah jaket masih kasar bila warnanya mirip celana di fotonya, jadi foto atasan baru dibuat dengan celana berwarna kontras.

## Cara kerja
- Orang ditampilkan sebagai tumpukan gambar datar: sepatu, celana, atasan. Atasan memuat kepala, lengan, dan tangan, karena lengan kemeja badan dasar akan kelihatan di belakang kaos. Tanpa 3D, tanpa animasi berat; pergantian cukup memudar singkat.
- Kedua model berdiri tegak dengan pose dan bingkai foto yang sama (900x1600, kaki di garis yang sama).
- Model dasar: dua wajah baru khusus bagian ini (permintaan pemilik), satu perempuan dan satu laki-laki; bukan orang dari Lookbook.
- Tiap potongan dipisahkan dari foto model tersebut yang sudah didandani, sehingga ukurannya pas di badannya. Alat pemotongnya di `tools/`.
- Gambar hanya dimuat saat dipilih. Batas: tiap lapisan maksimal sekitar 150 KB.

## Foto yang perlu dibuat (di Gemini pemilik, dikerjakan Claude lewat browser bawaan)
Selesai dibuat 22 Desember 2026. Badan dasarnya `wanita dasar` dan `pria dasar`. Per model: 4 foto yang masing-masing memuat satu celana dan satu sepatu baru (kemeja dimasukkan, supaya pinggangnya kelihatan), dan 5 foto atasan baru. Total sekitar 18 foto untuk dua model, termasuk foto uji coba. Warna kedua dibuat dengan alat, tanpa foto tambahan.

## Bukan bagian dari ini
- Lapisan tidak diubah.
- Tidak ada harga atau pembayaran.

## Pendekatan yang dipertimbangkan
| Cara | Untung rugi |
|---|---|
| **A. Tumpuk di satu model (dipilih)** | Bebas dikombinasikan dan ringan; perlu foto baru dan penyesuaian |
| B. Papan setelan tanpa orang | Paling ringan; tidak kelihatan saat dipakai |
| C. Foto AI tiap kombinasi | Paling realistis; jumlah fotonya ratusan |

## Risiko
- Tepi tempelan di pinggang dan pergelangan kaki bisa kelihatan. Karena itu ada uji coba.
- Foto AI bisa sedikit mengubah badan atau posisi. Foto yang bergeser dibuat ulang.

## Selesai kalau
Semua kombinasi bisa dipilih di kedua model tanpa lapisan bolong atau bergeser, masuk ke Tas dengan benar, lulus `node --test`, dan lancar di browser ukuran laptop dan HP.

## Tambahan sesudahnya (22 Desember 2026, permintaan pemilik)
- Pose santai: orang Lookbook memakai foto baru (`tools/pose.py`), tidak lagi 3D; kedua model Susun difoto ulang dengan pose santai.
- Koleksi memuat 4 celana di rak (kain dari `tools/pants_cloth.py`, bentuk 3D dari `tools/blender_pants.py`) dan 4 sepatu di papan (`tools/shoes.py`), dua warna, dengan tombol "Coba di Susun Setelan".
- Foto tegak model laki-laki (`assets/raw/tegak`) tetap disimpan karena menjadi sumber kain celana di rak.
- Sepatu di detail Koleksi bisa diputar kira-kira 25 derajat ke kiri dan 20 derajat ke kanan: fotonya diberi kedalaman (`tools/shoe_depth.py`, `js/shoe3d.js`). Model 3D penuh dari AI dicoba lewat Higgsfield, tetapi ditolak karena akunnya masih masa percobaan.
