# Roadmap

- [x] Lacak pencarian ruangan tanpa merekam teks pencarian.
- [x] Lacak penggunaan filter ketersediaan.
- [x] Lacak pengajuan peminjaman yang berhasil.
- [x] Daftarkan dan validasi ketiga peristiwa analitik.
- [ ] Uji penerimaan ketiga peristiwa analitik di data kunjungan: menunggu publikasi karena aktivitas preview tidak masuk laporan analitik.

## Audit menyeluruh ROOMIFY (tanpa perubahan aplikasi)

- [x] Tampilkan audit lengkap dengan tabel Nama Fitur, Kondisi, Masalah, dan Rekomendasi; jangan mengubah kode atau memperbaiki tanpa persetujuan.

- [x] Periksa tampilan publik dan halaman login admin di laptop serta HP.
- [x] Uji pencarian, ketersediaan, dan ringkasan formulir; periksa bukti pengujian serta kode nomor pengajuan dan cek status.
- [x] Periksa kode persetujuan, penolakan, ruangan, kalender, pemeliharaan, dan laporan admin.
- [x] Periksa koneksi database serta penyimpanan data pengajuan yang sudah ada.
- [x] Baca hasil pemeriksaan keamanan dan nilai kesiapan publikasi; pemeriksaan database oleh pemindai masih tidak lengkap.
- [x] Susun laporan kondisi, kekurangan, dan urutan perbaikan dalam bahasa sederhana.
- [x] Uji dashboard setelah login menggunakan sesi pengelola pada HP dan laptop.
- [x] Uji kirim pengajuan, cek status nomor baru, dan perubahan admin pada data pengujian; data lama tidak dihapus.

## Perbaikan terbatas hasil audit ROOMIFY

- [x] Batasi data dan foto ruangan publik, pemeriksaan role admin, ekspor CSV, dan pembatasan cek status.
- [x] Verifikasi 11 percobaan cek nomor yang sama tetap dibatasi meskipun header forwarding berubah.
- [x] Samakan aturan ketersediaan pada daftar, kalender, dan formulir; segarkan data publik setelah perubahan admin.
- [x] Wajibkan alasan penolakan dan catatan Perlu Perbaikan di antarmuka serta backend; pertahankan pengajuan menunggu sebagai non-booking.
- [x] Tolak jadwal pemeliharaan yang bertabrakan dengan peminjaman disetujui dan berikan penanganan yang jelas.
- [x] Tambahkan serta jalankan 29 pengujian aturan yang berubah.
- [x] Uji alur pengajuan, nomor pengajuan, cek status, keputusan admin, dan perubahan ketersediaan tanpa menghapus data lama.
- [x] Periksa tampilan pengguna dan dashboard admin di HP serta laptop; perbaiki luapan tabel admin di HP.
