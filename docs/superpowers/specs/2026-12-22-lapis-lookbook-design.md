# Desain: LAPIS, lookbook outfit interaktif

Tanggal: 22 Desember 2026. Status: menunggu persetujuan.

Tanda **[usulan]** berarti keputusan yang aku isi sendiri. Silakan koreksi.

## Tujuan
Web baju (kemeja, sweater, jaket, coat) yang terlihat benar-benar bagus dan gampang dipakai.
Ceritanya: **pilih gaya, lihat lapisannya, ambil**.

- **[usulan]** Dipakai sebagai karya/portofolio, bukan toko sungguhan.
- **[usulan]** Nama brand sementara "LAPIS". Teks antarmuka berbahasa Indonesia.

## Sasaran
- Dalam beberapa detik pengunjung sudah bisa ganti look tanpa diajari.
- Ada satu momen "wah": outfit terbuka per lapis saat di-scroll.
- Nyaman di laptop dan HP.

## Bukan sasaran
Pembayaran, akun, database, panel admin, dan model 3D.

## Yang dianggap gagal
- Model terlihat tempelan (cahaya, ukuran, atau pose tidak seragam).
- Wajah atau baju berubah mencolok antar lapisan.
- Ada layar kosong menunggu aset, atau patah-patah di HP.
- Terlihat menyalin brand, teks, atau gambar dari video referensi.

## Pendekatan yang dipertimbangkan
| | Isi | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Panggung model interaktif + bagian lapisan saat scroll | Mudah dipakai, tetap ada momen wah | Butuh gambar per lapisan |
| B | Gelap dan sinematik, film scroll jadi utama | Paling memukau | Aset paling susah, berat di HP |
| C | Panggung model saja | Paling cepat jadi | Kurang berkesan |

A dipilih karena enak dipakai sekaligus berkesan.

## Isi halaman (satu halaman)
1. **Header:** nama brand, menu (Lookbook, Lapisan, Koleksi), ikon tas dengan jumlah.
2. **Panggung look:** 5 model berjajar. Yang tengah aktif, sisanya lebih kecil dan pudar.
   Ganti lewat panah, klik model, geser jari, atau tombol keyboard.
   Warna seluruh halaman ikut berubah halus mengikuti look.
   Panel samping (di HP pindah ke bawah): nama, deskripsi, warna, ukuran XS–XL,
   tiga item penyusun, tombol "Masukkan look ke tas".
3. **Bongkar lapisan:** layar tertahan saat di-scroll. Look yang sedang aktif tampil
   bertahap: kemeja, lalu lapisan tengah, lalu jaket/coat, dengan keterangan bahan.
4. **Koleksi:** kartu item dengan filter Semua / Kemeja / Sweater / Jaket & Coat.
5. **Penutup:** kalimat brand dan footer.

```
[LAPIS]        Lookbook  Lapisan  Koleksi        [tas 0]
┌───────────────────────────────────┬──────────────┐
│    o      o      O      o     o   │ Nama look    │
│                 MODEL             │ warna  ukuran│
│            ←  02 / 05  →          │ [Masukkan]   │
└───────────────────────────────────┴──────────────┘
        ↓ scroll: kemeja → sweater → coat
        ↓ koleksi → footer
```

## Perilaku
- "Masukkan look ke tas" hanya menambah angka di ikon tas dan diingat di browser. **[usulan]**
- Pilihan warna di panel mengganti titik warna dan namanya saja, gambar tidak berubah,
  karena tiap warna tambahan berarti gambar tambahan. **[usulan]**
- Kalau pengunjung mematikan animasi di perangkatnya, transisi jadi instan dan
  bagian lapisan tampil sebagai tiga gambar berurutan.

## Aset (dibuat AI)
- 5 look, model beragam, pose berdiri menghadap depan, cahaya dan ukuran sama,
  latar dihapus.
- Tiap look 3 gambar (kemeja → + lapisan tengah → lengkap), total 15.
  Dibuat dari satu gambar dasar yang diedit, supaya orang dan posenya tetap sama.
- Urutan kerja: buat **satu look dulu** (3 gambar), kamu nilai, baru sisanya.
- Gambar koleksi memakai potongan dari 15 gambar tadi.
- Pembuatan gambar memakai kredit akun generator. Sebelum mulai, saldo dan
  perkiraan biayanya kutunjukkan dan menunggu persetujuanmu.

## Teknis **[usulan]**
- HTML, CSS, dan JavaScript biasa, tanpa framework. Animasi scroll pakai GSAP ScrollTrigger.
- Data look disimpan dalam satu file, jadi ganti nama, warna, atau gambar cukup di situ.
- Gambar dikompres (WebP), dan gambar pertama dimuat lebih dulu.
- Dijalankan lokal di laptopmu. Hosting online belum termasuk.

## Cara memastikan hasilnya benar
Dicoba di browser ukuran laptop dan HP: ganti semua look, warna halaman ikut,
bagian lapisan jalan naik-turun, filter bekerja, angka tas bertambah,
dan tidak ada error di console.

## Diserahkan ke pembuat
Palet warna tiap look, jenis huruf, teks, detail animasi, dan susunan file.
