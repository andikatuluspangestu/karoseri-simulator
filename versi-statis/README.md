# Studio Warna Truk

Studio 3D berbasis browser untuk mencoba warna body truk box sesuai pesanan customer, lalu mengunduh lembar persetujuan warnanya.

Proses pembuatan dan alasan tiap keputusan teknis ada di [PROSES-PEMBUATAN.md](PROSES-PEMBUATAN.md).

## Fitur

- Truk box 3D yang bisa diputar, diperbesar, dan dilihat dari lima sudut (serong, kanan, depan, kiri, belakang) atau diputar otomatis.
- Warna per bagian: box, kabin, sasis, lis pelindung samping, velg. Pilih dari 12 warna armada, pemilih warna bebas, atau kode hex.
- Klik bagian truk di pratinjau untuk langsung memilih bagian yang diwarnai.
- Motif box: polos, strip, dua warna, miring.
- Tulisan dan logo customer di kedua sisi box, dengan pengatur ukuran dan posisi.
- Simpan desain per customer di browser, buka lagi atau hapus kapan saja.
- Unduh lembar persetujuan PNG (1600 x 1160) berisi gambar truk, nama customer, nomor pesanan, tanggal, dan kode warna tiap bagian.

## Cara menjalankan

Kebutuhan: Python 3 dan browser modern dengan WebGL 2 (Chrome, Edge, atau Firefox versi baru). Tidak perlu internet dan tidak perlu instalasi paket.

Windows: klik dua kali `mulai.bat`. Browser terbuka di http://localhost:5173.

Manual, dari folder proyek:

```
python server.py 5173
```

Lalu buka http://localhost:5173. Hentikan server dengan Ctrl+C.

Studio harus dibuka lewat server lokal. Membuka `index.html` langsung dari Explorer tidak akan jalan, karena browser menolak modul JavaScript dari alamat `file://`.

## Stack

| Lapisan | Yang dipakai | Catatan |
|---|---|---|
| Mesin 3D | three.js r165 (WebGL 2) | Disalin ke `vendor/`, jalan tanpa internet |
| Kontrol kamera | OrbitControls (addon three.js) | Putar, zoom, putar otomatis |
| Pencahayaan pantul | RoomEnvironment (addon three.js) | Dibuat saat jalan, tanpa berkas HDR |
| Model truk | Geometri prosedural di `js/truck.js` | Tanpa berkas model eksternal |
| Motif, tulisan, logo | Canvas 2D sebagai tekstur | Digambar ulang tiap ada perubahan |
| Antarmuka | HTML, CSS, JavaScript modul ES murni | Tanpa framework, tanpa proses build |
| Penyimpanan desain | `localStorage` browser | Hanya di komputer dan browser yang sama |
| Ekspor | Canvas 2D ke PNG | Render 3D ditempel ke lembar |
| Server lokal | Python 3 `http.server` (`server.py`) | Hanya melayani 127.0.0.1 |

## Struktur folder

```
index.html              Halaman dan susunan panel
css/studio.css          Tampilan: warna, tata letak, responsif
js/truck.js             Model truk 3D dan gambar sisi box
js/app.js               Adegan, kamera, panel, simpan, ekspor
server.py               Server lokal
mulai.bat               Pintasan Windows: jalankan server dan buka browser
vendor/three/           three.js r165 beserta lisensinya (MIT)
README.md               Berkas ini
PROSES-PEMBUATAN.md     Proses pembuatan dan keputusan teknis
```

## Mengubah isi studio

| Yang ingin diubah | Tempatnya |
|---|---|
| Daftar warna pilihan | `PALET` di `js/app.js` |
| Warna awal truk | `DEFAULT_DESIGN` di `js/app.js` |
| Daftar bagian yang bisa diwarnai | `PARTS` di `js/app.js` dan `setPartColor` di `js/truck.js` |
| Ukuran box (panjang, tinggi, lebar) | `BOX` di `js/truck.js` |
| Posisi sumbu roda, ukuran kabin | `FRONT_AXLE_X`, `REAR_AXLE_X`, `CAB` di `js/truck.js` |
| Jumlah alur panel box | Argumen ketiga `corrugatedGeometry` di `buildBox` |
| Pola motif | `drawSide` di `js/truck.js` dan pilihan radio di `index.html` |
| Isi lembar unduhan | `downloadSheet` di `js/app.js` |
| Warna dan huruf antarmuka | Variabel di awal `css/studio.css` |

## Batasan

- Modelnya truk box generik buatan kode. Proporsi mengikuti satu foto tampak samping kanan, jadi sisi depan, belakang, dan kiri adalah perkiraan.
- Warna di layar hanya pendekatan. Kode yang tampil adalah hex layar, bukan kode cat pabrik. Cocokkan dengan kartu warna cat sebelum produksi.
- Desain tersimpan hanya ada di browser komputer itu. Logo berukuran besar tidak ikut tersimpan.
- Baru ada satu jenis body (box). Bak dan wing box belum dibuat.

## Lisensi pihak ketiga

three.js memakai lisensi MIT. Naskah lisensinya ada di `vendor/three/LICENSE`.
