# Proses pembuatan Studio Warna Truk

Catatan ini menjelaskan bagaimana studio dibuat, stack yang dipakai, dan alasan di balik tiap keputusan. Untuk cara menjalankan, lihat [README.md](README.md).

## 1. Kebutuhan awal

Titik berangkatnya satu foto truk box putih tampak samping kanan dan satu pertanyaan: bisakah dibuat studio 3D untuk mengubah-ubah warna body truk yang dipesan customer.

Tiga hal diputuskan sebelum menulis kode:

| Keputusan | Pilihan | Alasan |
|---|---|---|
| Arah tampilan | Katalog karoseri terang | Dipakai sales saat presentasi, latar terang mirip lantai workshop di foto |
| Jenis body versi pertama | Box saja | Paling cepat jadi, jenis lain bisa menyusul |
| Bentuk aplikasi | Halaman web statis | Bisa dibuka di laptop sales maupun HP customer tanpa instalasi |

## 2. Stack dan alasannya

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Mesin 3D | three.js r165 | Jalan langsung di browser lewat WebGL 2, satu berkas modul, lisensi MIT |
| Kontrol kamera | OrbitControls | Putar, zoom, dan putar otomatis sudah tersedia |
| Pantulan cat | RoomEnvironment + PMREM | Memberi pantulan lembut pada cat dan kaca tanpa berkas HDR |
| Model | Geometri prosedural | Tidak ada berkas model 3D yang tersedia, jadi bentuk dibangun dari kode |
| Motif, tulisan, logo | Canvas 2D sebagai `CanvasTexture` | Bebas digambar ulang seketika, tanpa unggah ke server |
| Antarmuka | HTML, CSS, JavaScript modul ES | Kontrolnya sedikit, framework hanya menambah beban |
| Proses build | Tidak ada | Node di komputer ini versi 6, terlalu lama untuk Vite atau bundler modern |
| Pustaka | Disalin ke `vendor/` | Studio tetap jalan tanpa internet |
| Penyimpanan | `localStorage` | Belum ada kebutuhan berbagi antar komputer |
| Server lokal | Python 3 `http.server` | Sudah terpasang, cukup untuk melayani berkas statis |

Kenapa bukan Unity: yang membatasi detail tampilan adalah modelnya, bukan mesin 3D-nya. Unity akan menampilkan model yang sama, dengan unduhan lebih berat dan tanpa keuntungan untuk kebutuhan ganti warna. three.js sudah cukup untuk cat, kaca, bayangan, dan pantulan.

## 3. Arsitektur

Dua modul dengan tugas terpisah:

- `js/truck.js` hanya tahu cara membangun truk. Fungsi `buildTruck()` mengembalikan grup 3D, `setPartColor(bagian, hex)`, dan `drawSides(desain, logo)`.
- `js/app.js` mengurus adegan, kamera, panel, penyimpanan, dan ekspor. Ia menyimpan satu objek `design` (warna tiap bagian, pola, tulisan, ukuran, posisi, logo) dan memanggil `applyDesign()` setiap kali ada perubahan.

Alur data satu arah: kontrol panel mengubah `design`, `applyDesign()` meneruskannya ke model, lalu `syncColorUI()` menyamakan tampilan panel.

Tiap mesh yang bisa diwarnai diberi `userData.part`. Itu yang dipakai raycaster untuk fitur klik bagian truk.

## 4. Membangun model truk

### Mengukur dari foto

Foto diukur dalam piksel lalu diubah ke meter dengan panjang box sebagai patokan (995 piksel dianggap 5,25 m):

| Ukuran | Hasil |
|---|---|
| Box | panjang 5,25 m, tinggi 2,2 m, lebar 2,15 m |
| Dasar box dari lantai | 0,8 m, hampir rata dengan puncak roda |
| Diameter roda | sekitar 0,78 m |
| Atap kabin | 2,05 m |
| Puncak deflektor | sekitar 2,7 m, sedikit di bawah atap box (3,0 m) |
| Sumbu roda belakang | 2,2 m dari ekor box |
| Jumlah alur panel | 16 |

Lebar dan semua yang tidak terlihat di foto (depan, belakang, sisi kiri) adalah perkiraan.

### Teknik per bagian

| Bagian | Teknik three.js | Catatan |
|---|---|---|
| Badan kabin | `Shape` profil samping + `ExtrudeGeometry` dengan bevel | Lengkung spakbor dipotong dengan `absarc` |
| Deflektor angin | `Shape` seperempat elips + `ExtrudeGeometry` | Sisi terbuka ditiru dengan bidang gelap |
| Rangka box | `Shape` bersudut miring dengan lubang, diekstrusi tipis | Lubangnya tempat panel bergelombang |
| Panel bergelombang | `BufferGeometry` buatan sendiri | Lembaran rata dengan alur yang melandai di ujung atas dan bawah |
| Ban dan velg | `LatheGeometry` dari profil putar | Velg depan cembung, belakang luar cekung, belakang dalam polos |
| Kaca | `ShapeGeometry` tipis di depan bodi | Bahan gelap mengilap |
| Sasis, pelindung, lampu, engsel | `BoxGeometry` dan `CylinderGeometry` | Pelindung belakang dimiringkan sedikit seperti di foto |

### Sisi box sebagai kanvas

Panel bergelombang diberi koordinat UV yang membentang satu kali di seluruh sisi. Warna dasar, motif, tulisan, dan logo digambar ke kanvas 2048 x 752 lalu dipakai sebagai tekstur. Dengan begitu gambar ikut melekuk mengikuti alur panel.

Ada dua kanvas, kanan dan kiri. Motif dicerminkan di sisi kiri supaya arahnya sama terhadap kabin, sedangkan tulisan tetap terbaca normal di kedua sisi.

## 5. Adegan, cahaya, dan kamera

- Lampu utama (matahari) dengan bayangan lembut, lampu pengisi dari arah berlawanan, cahaya langit, dan pantulan ruangan.
- `NeutralToneMapping` dipilih supaya warna cat tidak bergeser seperti pada tone mapping sinematik.
- Lantai memakai `ShadowMaterial`: hanya menampung bayangan, warnanya menyatu dengan latar halaman.
- Garis petak parkir di lantai memberi skala dan pijakan.
- Jarak kamera dihitung dari arah pandang dan rasio layar (`fitPosition`), sehingga truk selalu muat di layar lebar maupun HP.
- Perpindahan sudut pandang dianimasikan di koordinat bola supaya kamera mengitari truk. Animasi dilewati bila pengguna mengaktifkan kurangi gerakan.

## 6. Antarmuka

Arah desain: katalog karoseri terang. Kertas hangat, tinta gelap, satu aksen oranye yang diambil dari reflektor truk. Huruf judul Bahnschrift (keluarga DIN, huruf pelat dan marka kendaraan) dengan huruf sistem untuk isi.

Susunan panel mengikuti urutan kerja sales: pesanan, warna, motif, tulisan dan logo, simpan dan unduh.

Yang dijaga selama pengerjaan:

- Semua kontrol memakai elemen asli (`button`, `input`, `label`) dan bisa dipakai dengan keyboard. Kanvas 3D bisa diputar dengan tombol panah.
- Pilihan aktif tidak ditandai dengan warna saja: ada tanda centang, garis tepi, dan huruf tebal.
- Ada keadaan memuat, kosong, dan galat: pesan saat model disiapkan, daftar desain kosong, kode hex salah, berkas logo bukan gambar, penyimpanan penuh, dan WebGL tidak tersedia.
- Tombol minimal 44 piksel dan tidak ada luapan horizontal di layar 375 piksel.
- Tidak ada angka, testimoni, atau klaim karangan. Catatan warna hanya pendekatan ditulis terang-terangan.

## 7. Lembar persetujuan

Saat tombol unduh ditekan:

1. Adegan dirender sekali pada 1600 x 900 dengan kamera dirapatkan ke truk, tanpa mengubah sudut yang sedang dipilih.
2. Hasilnya ditempel ke kanvas 2D 1600 x 1160.
3. Pita bawah diisi judul, nama customer, nomor pesanan, tanggal, dan keping warna tiap bagian beserta kode hex.
4. Kanvas diubah menjadi PNG dan diunduh dengan nama `warna-truk-<customer>.png`.

## 8. Pengujian

Studio dijalankan di browser dan tiap kontrol diklik satu per satu: pilih bagian, palet, warna bebas, kode hex benar dan salah, empat pola motif, tulisan, unggah dan lepas logo, lima sudut pandang, putar otomatis, putar lewat keyboard, simpan, buka, hapus, kembalikan ke awal, dan unduh lembar. Tata letak diperiksa di lebar desktop dan 375 piksel, dan konsol diperiksa dari galat.

Yang belum diukur: kecepatan muat dan kinerja di HP kelas bawah.

## 9. Masalah yang ditemui dan perbaikannya

| Masalah | Penyebab | Perbaikan |
|---|---|---|
| Modul JavaScript bisa ditolak browser di Windows | Registry kadang memetakan `.js` ke `text/plain` | `server.py` menetapkan tipe MIME sendiri |
| Halaman punya dua batang gulir | Elemen tersembunyi diposisikan terhadap body | Panel dijadikan acuan posisi, body tidak ikut bergulir di desktop |
| Truk tampak kecil di lembar unduhan | Jarak kamera mengikuti rasio layar, bukan rasio lembar | Kamera dirapatkan khusus saat render lembar |
| Sisi belakang box putih tampak abu-abu | Hanya diterangi satu lampu dari depan | Ditambah lampu pengisi rendah dari arah berlawanan |
| Putar otomatis nyaris diam | Laju dihitung per bingkai, bukan per detik | Laju dihitung dari selisih waktu |
| Tombol sudut pandang menutupi truk di HP | Tombol melayang di atas kanvas | Dipindah ke bilah tersendiri di bawah pratinjau |
| Tombol yang difokus tersembunyi di balik pratinjau (HP) | Pratinjau menempel di atas | `scroll-padding-top` setinggi pratinjau |
| Klik ban tidak memilih apa-apa | Ban tidak punya penanda bagian | Ban ikut memilih velg |
| Model kurang mirip foto | Proporsi awal hanya perkiraan | Diukur ulang dari foto, box, kabin, sasis, dan roda dibangun ulang |

## 10. Pengembangan lanjutan

- Memuat model 3D asli berformat GLB (dari Blender atau model beli) lewat GLTFLoader, untuk tampilan setara foto.
- Jenis body lain: bak dan wing box.
- Ukuran box yang bisa diatur per pesanan.
- Palet berdasarkan kode cat nyata dari pemasok cat.
- Berbagi desain antar komputer lewat tautan atau penyimpanan di server.
