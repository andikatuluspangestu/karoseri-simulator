# Studio Warna Truk

Studio 3D berbasis browser untuk mencoba warna body truk (box, bak, atau wing box) sesuai pesanan customer, lalu mengunduh lembar persetujuan warnanya. Versi ini dibangun dengan Next.js dan memakai tampilan showroom gelap dengan langkah bertahap.

Versi statis sebelumnya (tanpa Next.js) disimpan utuh di folder `versi-statis/`, lengkap dengan dokumennya.

## Cara menjalankan

Kebutuhan: Node.js 20.9 atau lebih baru dan browser modern dengan WebGL 2.

Windows: klik dua kali `mulai.bat`. Berkas ini memakai Node 26 dari Zefaro bila terpasang, memasang paket bila belum ada, lalu membuka http://localhost:5173.

Manual:

```
npm install
npm run dev
```

Untuk dipakai sehari-hari tanpa mode pengembang:

```
npm run build
npm run start
```

Catatan: di komputer ini `node` pada PATH adalah versi 6, terlalu lama untuk Next.js. Pakai `mulai.bat`, atau jalankan `npm` lewat `%USERPROFILE%\.config\zefaro\bin\npm.bat`.

Huruf Barlow diambil dari Google Fonts saat `npm run dev` pertama atau `npm run build`, lalu disajikan dari server sendiri. Jadi internet hanya perlu saat memasang paket dan build pertama.

## Alur pakai

| Langkah | Isi |
|---|---|
| 1. Unit | Jenis kendaraan (Truk atau Trailer), jenis body (Box, Bak, Wing box), jenis kabin (Standar, Sleeper, Moncong), jumlah ban (truk: 4, 6, 10; trailer: 14, 18, 22), dan sembilan aksesori yang bisa dinyalakan satu per satu. Sayap wing box bisa dibuka dan ditutup. |
| 2. Warna | Pilih bagian (body, kabin, sasis, lis pelindung samping, velg) lalu warnanya. Bagian juga bisa dipilih dengan mengklik truk. |
| 3. Motif | 14 pola (polos, strip, strip ganda, pita atas, dua warna, bingkai, miring, garis laju, panah, gelombang, sapuan, zigzag, gradasi, catur) beserta warna motifnya. |
| 4. Tulisan | Tulisan dan logo customer di kedua sisi body. Keduanya diseret langsung di truk untuk mengatur posisi, atau lewat penggeser untuk pengguna keyboard. |
| 5. Selesai | Data pesanan, ringkasan unit dan warna, simpan desain, dan unduh lembar persetujuan PNG. |

Pindah langkah ikut menggeser kamera ke sudut yang relevan: serong untuk unit dan warna, samping untuk motif dan tulisan.

Aksesori yang tersedia: deflektor angin, visor kaca depan, lampu sorot atap, klakson angin, bullbar depan, lampu marker, tangga belakang, kotak perkakas, dan ban serep. Deflektor, lampu marker, dan tangga belakang tidak dipasang pada bak.

## Stack

| Lapisan | Yang dipakai |
|---|---|
| Kerangka | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Mesin 3D | three.js r165 (WebGL 2) dengan OrbitControls dan RoomEnvironment |
| Model truk | Geometri prosedural di `lib/truck.ts` |
| Motif, tulisan, logo | Canvas 2D sebagai tekstur |
| Gaya | CSS biasa di `app/globals.css`, tanpa pustaka UI |
| Huruf | Barlow dan Barlow Semi Condensed lewat `next/font` |
| Penyimpanan desain | `localStorage` browser |
| Ekspor | Canvas 2D ke PNG |

## Struktur folder

```
app/layout.tsx          Kerangka HTML, metadata, huruf
app/page.tsx            Halaman studio
app/globals.css         Seluruh tampilan
components/Studio.tsx   Panggung 3D, langkah bertahap, simpan, unduh
components/ColorPicker.tsx  Keping warna, warna bebas, kode hex
components/PatternSwatch.tsx  Pratinjau kecil tiap pola
lib/design.ts           Tipe data desain, daftar bagian, palet, pola, kabin, ban, aksesori
lib/patterns.ts         Gambar ke-14 pola motif
lib/truck.ts            Model truk 3D (3 body, 3 kabin, susunan ban, aksesori) dan gambar sisi body
lib/scene.ts            Adegan showroom, cahaya, kamera, seret tulisan dan logo, render lembar
lib/sheet.ts            Penyusun lembar persetujuan PNG
lib/storage.ts          Simpan dan baca desain di browser
lib/fonts.ts            Pengaturan huruf
versi-statis/           Versi lama tanpa Next.js
```

## Mengubah isi studio

| Yang ingin diubah | Tempatnya |
|---|---|
| Daftar warna pilihan | `PALET` di `lib/design.ts` |
| Warna awal truk | `DEFAULT_DESIGN` di `lib/design.ts` |
| Urutan dan teks langkah | `STEPS` di `components/Studio.tsx` |
| Pola motif | `POLA` di `lib/design.ts` dan `drawPattern` di `lib/patterns.ts` |
| Bentuk tiap jenis kabin | `CAB_SPECS` di `lib/truck.ts` |
| Bentuk tiap jenis body | `buildBoxBody`, `buildBakBody`, `buildWingBody` di `lib/truck.ts` |
| Ukuran body truk dan semi trailer | `BOX` dan `TRAILER` di `lib/truck.ts` |
| Kepala penarik dan rangka semi trailer | `buildTractorChassis`, `buildTrailerChassis`, dan `TRACTOR_SCALE` di `lib/truck.ts` |
| Daftar aksesori | `ACCESSORIES` di `lib/design.ts`, bentuknya di `lib/truck.ts` |
| Ukuran box, sumbu roda, kabin | `BOX`, `FRONT_AXLE_X`, `REAR_AXLE_X`, `CAB` di `lib/truck.ts` |
| Cahaya, lantai, sudut kamera | `lib/scene.ts` |
| Isi lembar unduhan | `lib/sheet.ts` |
| Warna antarmuka | Variabel di awal `app/globals.css` (`--stage` harus sama dengan `STAGE_COLOR` di `lib/scene.ts`) |

## Batasan

- Modelnya truk box generik buatan kode. Proporsi mengikuti satu foto tampak samping kanan, jadi sisi depan, belakang, dan kiri adalah perkiraan.
- Warna di layar hanya pendekatan. Kode yang tampil adalah hex layar, bukan kode cat pabrik.
- Desain tersimpan hanya ada di browser komputer itu. Logo berukuran besar tidak ikut tersimpan.
- Bak dan wing box adalah bentuk generik; ukurannya memakai panjang dan lebar yang sama dengan box.
- Trailer berbentuk generik dengan body 9,6 m. Kepala penariknya adalah kabin yang sama, diperbesar 1,25 kali, bukan model tractor head merek tertentu.
- Trailer selalu tampil lurus dan tergandeng; belum bisa dilepas atau dibelokkan.
- Sayap wing box membuka tanpa silinder hidrolik atau engsel yang digambar.
- Kabin Sleeper dan Moncong adalah bentuk generik, tidak mengikuti merek atau tipe tertentu.
- Aksesori berwarna tetap (hitam atau baja), kecuali deflektor yang mengikuti warna kabin.

## Lisensi pihak ketiga

Next.js, React, dan three.js memakai lisensi MIT. Huruf Barlow memakai SIL Open Font License.
