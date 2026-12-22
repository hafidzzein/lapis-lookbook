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
- Atasan: 5 set atasan yang sudah ada (tiga lapis sekaligus), dengan warna kedua yang sudah ada.
- Celana: 4 pilihan. Sepatu: 4 pilihan. Masing-masing 2 warna.
- Di HP, gambar orang di atas dan pilihan di bawahnya.
- Halaman Tas menampilkan satu setel sebagai satu baris berisi tiga barang beserta ukurannya.

## Urutan pengerjaan
1. **Uji coba dulu:** satu model, satu celana, satu sepatu, untuk memastikan tempelannya rapi. Kalau tidak rapi, rancangan ini dibahas lagi sebelum foto lain dibuat.
2. Celana untuk kedua model.
3. Sepatu untuk kedua model.
4. Sambungkan ke Tas.

## Cara kerja
- Orang ditampilkan sebagai tumpukan gambar datar: badan dasar, sepatu, celana, atasan. Tanpa 3D, tanpa animasi berat; pergantian cukup memudar singkat.
- Kedua model berdiri tegak dengan pose dan bingkai foto yang sama (900x1600, kaki di garis yang sama).
- Model dasar diambil dari foto yang ada: satu perempuan (Autumn) dan satu laki-laki (Harvest).
- Tiap potongan dipisahkan dari foto model tersebut yang sudah didandani, sehingga ukurannya pas di badannya. Alat pemotongnya di `tools/`.
- Gambar hanya dimuat saat dipilih. Batas: tiap lapisan maksimal sekitar 150 KB.

## Foto yang perlu dibuat (di Gemini, prompt disiapkan)
Per model: 4 foto celana dan sepatu (dengan atasan polos yang dimasukkan ke celana, supaya pinggangnya kelihatan), dan 4 foto atasan yang belum pernah dipakai model itu. Total sekitar 16 foto untuk dua model. Warna kedua dibuat dengan alat, tanpa foto tambahan.

## Bukan bagian dari ini
- Lookbook, Lapisan, dan Koleksi tidak diubah.
- Tidak ada harga atau pembayaran.
- Gaya/pose orang di Lookbook adalah pekerjaan terpisah.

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
