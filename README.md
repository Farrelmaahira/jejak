# JEJAK

JEJAK membantu pemerintah desa dan penyedia menyusun serta meninjau kontrak, lalu memberi warga cara untuk melihat informasi dan perkembangan pekerjaan. Proyek ini dibuat oleh tim **Kami ikut lomba karena ingin service ac** untuk Techcomfest di Politeknik Negeri Jakarta.

## Tentang proyek

Proses kontrak sering melibatkan banyak dokumen dan pihak. JEJAK menyatukan alur penyusunan, peninjauan, pencatatan tanda tangan, dan pemantauan pekerjaan dalam satu aplikasi. Warga juga dapat melihat kontrak yang dipublikasikan dan mengirim laporan jika menemukan hal yang tidak sesuai.

Fitur pemeriksaan AI berfungsi sebagai pemeriksaan awal, bukan audit hukum resmi. Pada prototipe ini, tanda tangan elektronik dan meterai elektronik masih berupa simulasi.

## Fitur utama

1. Membantu menyusun draf kontrak dari informasi yang dimasukkan pengguna.
2. Memeriksa draf untuk menemukan klausul yang belum lengkap.
3. Mendukung peninjauan kontrak dan pencatatan revisi.
4. Mencatat simulasi tanda tangan dan segel dokumen berbasis hash.
5. Menampilkan kontrak yang dipublikasikan beserta informasi perkembangan pekerjaan.
6. Menyediakan kanal laporan warga dan pemantauan tindak lanjut.

## Teknologi

Antarmuka web menggunakan Next.js, React, dan Tailwind CSS.

Backend menyediakan API dengan Go serta menyimpan data di PostgreSQL. Redis digunakan untuk cache.

Layanan AI menggunakan Python, FastAPI, dan gRPC. Layanan ini mendukung pemrosesan teks dan pemeriksaan kontrak.

## Struktur proyek

Kode proyek terdiri dari aplikasi web, backend API, layanan AI, definisi komunikasi gRPC, dan dokumentasi.

## Persiapan

Cara paling ringkas untuk menjalankan seluruh layanan adalah dengan Docker Compose. Pasang Docker Desktop atau Docker Engine yang sudah menyediakan Docker Compose.

Periksa instalasi dengan perintah berikut:

```bash
docker compose version
```

## Instalasi dan menjalankan aplikasi

1. Ambil proyek dan masuk ke direktorinya.

   ```bash
   git clone https://github.com/Farrelmaahira/jejak.git
   cd jejak
   ```

2. Jika ingin menggunakan layanan model Gemini, buat berkas `.env` di direktori utama proyek dan isi dengan kunci API milik sendiri.

   ```env
   GEMINI_API_KEY=isi_dengan_kunci_api
   ```

   Kunci ini bersifat opsional. Tanpanya, layanan yang memerlukan model Gemini tidak dapat digunakan.

3. Bangun layanan.

   ```bash
   docker compose build
   ```

4. Jalankan aplikasi.

   ```bash
   docker compose up
   ```

   Saat pertama kali dijalankan, Docker Compose menyiapkan basis data dan data awal. Tunggu sampai layanan selesai dimulai sebelum membuka aplikasi.

5. Buka alamat berikut di peramban.

   1. Aplikasi web: [http://localhost:3000](http://localhost:3000)
   2. Pemeriksaan backend: [http://localhost:8080/healthz](http://localhost:8080/healthz)
   3. Dokumentasi layanan AI: [http://localhost:8000/docs](http://localhost:8000/docs)

Backend API tersedia di `http://localhost:8080/api/v1`. Layanan gRPC AI menggunakan port `50051`. PostgreSQL menggunakan port `5432`, sedangkan Redis menggunakan port `6379`.

## Akun demo

Data awal menyediakan akun pengujian dengan akses ke beberapa peran.

Email: `tester@jejak.id`

Kata sandi: `jejak123`

Akun ini hanya untuk demonstrasi lokal. Jangan gunakan kata sandi tersebut untuk layanan sungguhan.

## Menghentikan aplikasi

Tekan `Ctrl+C` pada terminal tempat Docker Compose berjalan, lalu jalankan:

```bash
docker compose down
```

Data basis data tetap tersimpan untuk penggunaan berikutnya.
