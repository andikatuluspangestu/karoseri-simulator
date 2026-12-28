# Panduan instalasi Studio Warna Truk

Panduan ini untuk memasang studio di komputer baru dari berkas `studio-warna-truk-next.zip`. Penjelasan fitur ada di [README.md](README.md).

## 1. Yang dibutuhkan

| Kebutuhan | Keterangan |
|---|---|
| Node.js 20.9 atau lebih baru | Sudah termasuk `npm`. Versi di bawah itu tidak bisa menjalankan Next.js 16. |
| Browser modern | Chrome, Edge, atau Firefox versi baru dengan WebGL 2 aktif. |
| Internet | Hanya saat memasang paket dan menjalankan studio pertama kali. |
| Ruang disk | Sekitar 500 MB setelah paket terpasang. |

Cek versi Node di terminal (PowerShell atau Command Prompt):

```
node -v
```

Kalau perintah itu tidak dikenal atau hasilnya di bawah `v20.9.0`, pasang Node.js versi LTS dari https://nodejs.org lalu buka ulang terminal.

## 2. Ekstrak zip

Ekstrak `studio-warna-truk-next.zip` ke folder pilihan Anda, misalnya `C:\Projects`. Hasilnya folder `studio-warna-truk` berisi `package.json`, `app`, `components`, dan `lib`.

Hindari folder yang disinkronkan OneDrive atau Google Drive, karena folder `node_modules` berisi puluhan ribu berkas kecil.

## 3. Pasang paket

Buka terminal di dalam folder `studio-warna-truk`, lalu jalankan:

```
npm install
```

Langkah ini mengunduh Next.js, React, three.js, dan TypeScript ke folder `node_modules`. Lamanya beberapa menit, tergantung koneksi.

## 4. Jalankan studio

### Cara cepat di Windows

Klik dua kali `mulai.bat`. Berkas ini memasang paket bila belum ada, menjalankan studio, dan membuka http://localhost:5173 di browser.

### Mode pengembangan

Dipakai saat masih mengubah kode. Perubahan langsung tampil tanpa perlu memulai ulang.

```
npm run dev
```

Buka http://localhost:5173. Hentikan dengan Ctrl+C di terminal.

### Mode produksi

Dipakai untuk pemakaian sehari-hari oleh sales. Lebih cepat dan lebih ringan daripada mode pengembangan.

```
npm run build
npm run start
```

`npm run build` cukup dijalankan sekali, dan diulang hanya setelah kode berubah. Selanjutnya cukup `npm run start`, lalu buka http://localhost:5173.

## 5. Membuka dari HP atau komputer lain

Selama komputer yang menjalankan studio dan perangkat lain berada di jaringan Wi-Fi yang sama:

1. Di komputer yang menjalankan studio, cari alamat IP dengan perintah `ipconfig` (baris "IPv4 Address", misalnya `192.168.1.20`).
2. Di HP, buka `http://192.168.1.20:5173` (ganti dengan alamat IP tadi).
3. Bila Windows menampilkan peringatan firewall saat studio pertama dijalankan, izinkan akses untuk jaringan pribadi.

Desain yang disimpan tetap tersimpan di browser masing-masing perangkat, tidak berpindah antar perangkat.

## 6. Deploy ke Netlify

Studio ini sepenuhnya statis (tanpa server dan database), jadi bisa dipasang di Netlify langsung dari repo GitHub.

1. Di Netlify pilih **Add new site**, lalu **Import an existing project**.
2. Hubungkan GitHub dan pilih repo proyek ini.
3. Biarkan pengaturan build apa adanya. Berkas `netlify.toml` di repo sudah mengisi perintah build (`npm run build`), folder hasil (`out`), dan versi Node (22).
4. Tekan **Deploy**. Setelah itu setiap `git push` ke cabang `main` akan ter-deploy ulang otomatis.

Cara kerjanya: Netlify mengisi variabel `NETLIFY` saat build. `next.config.ts` membaca variabel itu dan membangun situs sebagai ekspor statis ke folder `out`, yang lalu disajikan apa adanya. Di komputer sendiri variabel itu tidak ada, jadi `npm run build` dan `npm run start` tetap bekerja seperti biasa.

Yang perlu diingat:

- Situs bisa dibuka siapa saja yang tahu alamatnya.
- Desain tersimpan tetap di browser masing-masing pengunjung, tidak dibagi antar perangkat.
- Bila halaman depan menampilkan "Page not found", periksa di pengaturan build Netlify bahwa folder hasil adalah `out`, bukan `.next`.

## 7. Mengatasi masalah

| Gejala | Penyebab | Cara mengatasi |
|---|---|---|
| `npm install` gagal dengan pesan tentang versi Node, atau muncul `SyntaxError` | Node.js terlalu lama | Jalankan `node -v`. Pasang Node.js 20.9 atau lebih baru, lalu buka ulang terminal. |
| Perintah `node` menunjuk versi lama padahal versi baru sudah dipasang | Ada dua Node.js di komputer, yang lama lebih dulu di PATH | Hapus Node.js lama lewat "Add or remove programs", atau jalankan `npm` dari folder Node.js yang baru. |
| `Port 5173 is in use` | Studio sudah berjalan di jendela lain, atau port dipakai program lain | Tutup jendela terminal yang lama, atau jalankan di port lain: `npx next dev -p 3000`. |
| Pesan gagal mengambil huruf dari Google Fonts | Tidak ada internet saat pertama dijalankan | Sambungkan internet lalu jalankan ulang. Setelah berhasil sekali, huruf tersimpan dan tidak diambil lagi. |
| Muncul "Pratinjau 3D tidak bisa dijalankan di browser ini" | WebGL 2 mati atau browser terlalu lama | Perbarui browser. Di Chrome atau Edge, nyalakan "Use graphics acceleration when available" di Settings, lalu mulai ulang browser. |
| Halaman tidak bisa dibuka dari HP | Beda jaringan, atau firewall memblokir | Pastikan satu Wi-Fi, lalu izinkan Node.js di Windows Firewall untuk jaringan pribadi. |
| Tulisan di box memakai huruf yang berbeda sesaat setelah dibuka | Huruf belum selesai dimuat | Normal. Tulisan digambar ulang otomatis begitu huruf siap. |

## 8. Memperbarui ke versi baru

1. Simpan dulu desain penting dengan mengunduh lembar PNG-nya. Desain tersimpan di browser tidak hilang saat kode diganti, selama alamat dan port-nya sama.
2. Ganti isi folder dengan isi zip yang baru, kecuali folder `node_modules`.
3. Jalankan `npm install`, lalu `npm run build` bila memakai mode produksi.

## 9. Menghapus

Hapus folder `studio-warna-truk`. Studio tidak memasang apa pun di luar folder itu. Desain tersimpan bisa dibersihkan lewat pengaturan data situs untuk `localhost` di browser.
