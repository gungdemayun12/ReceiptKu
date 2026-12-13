# Nota

Pembuat struk custom untuk usaha kecil di Indonesia. Isi data, lihat struknya langsung, lalu cetak ke printer thermal 58 mm atau 80 mm lewat Bluetooth, atau simpan sebagai gambar PNG.

Semua data tersimpan di perangkat pengguna (localStorage). Tidak ada akun, tidak ada server, tidak ada data yang dikirim ke mana pun.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # hasil produksi di dist/
npm run preview  # uji hasil build
npm run lint
```

## Dua panel

Aplikasi dibagi menjadi dua panel yang dipilih lewat tab di bagian atas. Tiap panel memakai lebar penuh layar, jadi tidak ada yang terpotong atau kesempitan.

**Panel 1: Input data**
Semua isian struk. Setiap kolom opsional, kosongkan bila tidak dipakai.

- Profil toko: nama, alamat multi-baris, dua nomor telepon, email, situs web, NPWP, baris tambahan, logo (PNG/JPG sampai 2 MB, 4 bentuk, 3 ukuran) atau teks logo.
- Transaksi: nomor struk dengan pembuat otomatis berbasis awalan, tanggal dan jam, kasir, jenis pesanan, nomor meja, judul struk.
- Pelanggan: nama, nomor HP (divalidasi format Indonesia), alamat.
- Barang: nama, jumlah dengan tombol tambah/kurang, satuan dari 33 pilihan terkelompok, harga satuan, potongan per barang (Rp atau %), SKU, catatan barang.
- Pembayaran: diskon nota (Rp atau %), pajak dengan nama yang bisa diubah (PPN, PB1, dan seterusnya), biaya layanan, pembulatan ke Rp100/Rp500/Rp1.000, metode bayar, uang diterima dengan tombol nominal cepat, kembalian, dan kalimat terbilang.
- Penutup: nomor antrean, poin loyalitas, media sosial, sandi WiFi, catatan, teks ucapan terima kasih.
- **Baris footer bebas**: tambah, hapus, dan urutkan baris sesuka Anda. Tiap baris bisa rata kiri, tengah, atau kanan, dan bisa ditebalkan. Cocok untuk syarat penukaran, nomor WhatsApp, atau kalimat promosi.

**Panel 2: Preview & Cetak**
Struk ditampilkan apa adanya, ditambah semua yang dibutuhkan untuk mencetak.

- Pratinjau struk seukuran kertas aslinya.
- Koneksi printer Bluetooth: hubungkan, putuskan, dan uji cetak.
- Tombol cetak ke printer dan simpan PNG.
- Ringkasan struk (ukuran kertas, jumlah barang, status QR, total) dan tombol ke pengaturan struk.

**Sebelum diisi, panel preview menampilkan contoh struk.** Jadi pengguna baru bisa langsung melihat bentuk struknya tanpa harus mengisi apa pun dulu. Begitu ada data yang diisi, pratinjau berubah memakai data pengguna.

## Cetak Bluetooth

Aplikasi mengirim perintah ESC/POS langsung ke printer thermal lewat Web Bluetooth. Tidak ada dialog cetak browser.

- Ukuran kertas 58 mm muat 32 huruf per baris, 80 mm muat 48 huruf. Angka ini berasal dari ukuran fisik kertas, bukan pilihan gaya.
- Koneksi printer disimpan selama halaman terbuka, jadi tidak perlu memasangkan ulang setiap kali mencetak.
- Penulisan data dipecah per 180 byte dengan jeda kecil, karena printer thermal diam-diam membuang kiriman yang terlalu besar dan struk jadi terpotong separuh.
- Kode QR dan barcode dikirim sebagai perintah asli printer, bukan gambar, sehingga hasilnya tajam.
- Huruf yang tidak dikenal printer (emoji, aksara lain) diganti ke bentuk ASCII terdekat atau dilewati, supaya tidak tercetak sebagai karakter sampah.

**Dukungan browser:** Web Bluetooth hanya ada di Chrome dan Edge, pada Android dan komputer. Safari di iPhone belum mendukung, dan aplikasi menjelaskan hal ini dengan bahasa sederhana alih-alih gagal diam-diam.

## Pengaturan struk (5 tab)

- Tampilan: tema aplikasi (terang, gelap, ikut perangkat), 5 huruf mono, ukuran, ketebalan, warna tinta.
- Tata letak: 4 susunan daftar barang (klasik, tabel, ringkas, tegas), 4 gaya garis pemisah.
- Isi struk: 10 sakelar bagian yang tercetak, ikon opsional dengan posisi dan warna.
- Cetak dan QR: ukuran kertas, margin, kode QR (isi, teks, ukuran, tingkat koreksi, warna, bingkai), barcode nomor struk.
- Riwayat dan data: simpan profil toko, ekspor/impor JSON, riwayat 100 struk dengan pencarian dan saringan tanggal, hapus semua data.

## Keluaran

Hanya dua, sesuai fokus aplikasi ini:

- **Printer thermal Bluetooth**: struk dikirim sebagai perintah ESC/POS. `Ctrl/Cmd + P` juga mengirim ke printer.
- **PNG**: gambar 3x dari struk apa adanya. Bisa dibuat kapan saja, termasuk saat masih menampilkan contoh struk.

## Struktur

```
src/
  App.jsx                  susunan aplikasi, state, dan semua aksi
  index.css                token desain dan lapisan dasar
  App.css                  komponen dan tata letak responsif
  lib/
    format.js              uang, tanggal, terbilang, hitungan total, validasi
    storage.js             bentuk state, bawaan, migrasi, riwayat, profil
    receipt.js             struk sebagai satu pohon data
    bluetooth.js           penulis ESC/POS dan koneksi Web Bluetooth
    output.js              PNG dan payload printer
    placeholders.js        contoh struk untuk pratinjau
  components/
    ui.jsx                 Field, TextInput, MoneyInput, Select, Check, Modal, Alert
    ReceiptPaper.jsx       satu-satunya perender struk
    ReceiptRail.jsx        panel pratinjau dan cetak
    BluetoothPanel.jsx     koneksi printer
  sections/                lima bagian formulir
  pages/SettingsPage.jsx   pengaturan
scripts/make-icons.mjs     membuat ikon PWA dari favicon.svg
```

Satu pohon data struk (`buildReceipt`) dipakai oleh pratinjau, penulis ESC/POS, dan PNG. Itulah sebabnya apa yang terlihat di pratinjau sama dengan yang keluar dari printer: keduanya dibangun dari deskripsi yang sama, bukan dua kode yang mirip.

## Hitungan

Subtotal dihitung dari harga baris setelah potongan barang. Lalu diskon nota, biaya layanan, dan pajak dihitung dari harga setelah diskon. Pembulatan diterapkan paling akhir, dan baris pembulatan ikut tercetak. Jumlah semua baris selalu sama dengan total yang tampil.

Pajak mulai dari 0, bukan 11%. Struk custom tidak boleh menambahkan biaya yang tidak diminta.

## Uji manual

- Buka aplikasi pertama kali: semua kolom kosong, tidak ada placeholder berisi contoh nilai.
- Buka tab "Preview & Cetak" tanpa mengisi apa pun: muncul contoh struk dan keterangan bahwa itu contoh.
- Tekan "Cetak ke printer" saat masih kosong: muncul pesan "Isi dulu data struk sebelum mencetak" dan kembali ke panel input.
- Isi nama toko, kembali ke preview: contoh struk berganti memakai data yang diisi, keterangan contoh hilang.
- Tambah baris footer, isi teksnya, pindah ke preview: baris itu muncul di struk. Naikkan/turunkan urutannya dan ubah perataannya, hasilnya ikut berubah.
- Tekan "Simpan gambar PNG": file PNG terunduh, juga saat masih menampilkan contoh.
- Ubah jumlah barang: total di bilah atas dan di pratinjau berubah bersamaan.
- Aktifkan pembulatan Rp100: baris "Pembulatan" muncul di struk dan total ikut dibulatkan.
- Hubungkan printer lewat Bluetooth, tekan "Uji cetak": kertas uji keluar dari printer.
- Simpan struk, buka Pengaturan, tab Riwayat: struk muncul dan bisa dibuka kembali.
- Muat ulang halaman: isian terakhir dipulihkan.
