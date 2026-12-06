# EduChain UMKM

**EduChain UMKM** adalah prototipe ekosistem Smart Economy berbasis Web3 yang dirancang untuk mendukung edukasi, digitalisasi, penilaian kesiapan, dan akses crowdfunding bagi Usaha Mikro, Kecil, dan Menengah (UMKM).

Proyek ini menggabungkan aplikasi web, backend API, edukasi bisnis, Trust Score, identifikasi UMKM menggunakan RFID, serta integrasi wallet dan rancangan teknologi blockchain.

> **Status proyek:** EduChain UMKM masih berada dalam tahap pengembangan prototipe. Dokumentasi ini membedakan fitur yang telah dikembangkan atau diuji dari fitur yang masih memerlukan implementasi dan pengujian lanjutan. Keberadaan kode Smart Contract tidak otomatis berarti kontrak telah diterapkan atau digunakan untuk transaksi crowdfunding secara penuh.

## Daftar Isi

- [Tujuan Proyek](#tujuan-proyek)
- [Fitur Utama](#fitur-utama)
- [Alur Penggunaan](#alur-penggunaan)
- [Teknologi](#teknologi)
- [Persyaratan](#persyaratan)
- [Menjalankan Proyek](#menjalankan-proyek)
- [Konfigurasi](#konfigurasi)
- [API Utama](#api-utama)
- [Trust Score v2](#trust-score-v2)
- [Struktur Proyek](#struktur-proyek)
- [Status Pengembangan](#status-pengembangan)
- [Catatan Keamanan](#catatan-keamanan)
- [Pengembangan Selanjutnya](#pengembangan-selanjutnya)
- [Informasi Proyek](#informasi-proyek)

## Tujuan Proyek

EduChain UMKM dirancang untuk membantu menjawab beberapa tantangan UMKM, seperti keterbatasan akses pendanaan, kebutuhan peningkatan literasi keuangan dan pemasaran digital, serta kebutuhan transparansi informasi usaha dan perkembangan pendanaan.

Tiga gagasan utama EduChain:

1. **Education** — menyediakan pembelajaran bisnis bagi UMKM.
2. **Trust Score** — memberikan gambaran kesiapan UMKM berdasarkan indikator yang terukur.
3. **Web3 Crowdfunding** — mengembangkan mekanisme pendanaan yang dapat memanfaatkan wallet dan Smart Contract untuk mendukung transparansi transaksi.

## Fitur Utama

### 1. Pendaftaran UMKM

UMKM dapat mengirimkan informasi usaha melalui formulir pendaftaran, meliputi nama usaha, nama pemilik, nomor telepon, alamat, kategori, dan deskripsi usaha.

Pendaftaran memiliki status seperti `pending`, `approved`, atau `rejected`. Admin dapat memeriksa pendaftaran dan memberikan catatan keputusan.

### 2. Dashboard UMKM

Dashboard menjadi pusat informasi bagi UMKM yang telah disetujui. Dashboard dirancang untuk menampilkan identitas usaha, edukasi, sertifikasi, Trust Score, proposal, informasi wallet, dan fitur pendukung lainnya.

Pemisahan data antar-UMKM merupakan kebutuhan penting dalam pengembangan sistem. Penerapannya harus didukung autentikasi dan otorisasi backend, bukan hanya pengaturan tampilan frontend.

### 3. Identifikasi RFID

Aplikasi memiliki fitur pencarian kartu RFID melalui backend. Informasi kartu yang ditemukan dapat digunakan untuk menampilkan identitas UMKM terkait.

Pada tahap pengembangan, pilihan kartu RFID aktif juga disimpan pada `localStorage` browser agar tetap tersedia ketika pengguna berpindah halaman dan kembali ke Dashboard.

**Catatan:** penyimpanan pilihan RFID di browser merupakan kebutuhan antarmuka dan pengujian, bukan mekanisme autentikasi atau otorisasi. UID kartu tidak boleh menjadi satu-satunya dasar pemberian akses ke data UMKM.

### 4. Edukasi dan Kuis

Modul edukasi utama meliputi:

- Edukasi keuangan.
- Digital marketing.

Setiap modul wajib memiliki kuis untuk mengevaluasi pemahaman peserta. Hasil kuis dikirimkan ke backend untuk diproses dan disimpan berdasarkan identitas pemohon serta modul pembelajaran.

Persentase kelulusan mengikuti konstanta dan aturan yang digunakan pada implementasi kuis versi terbaru.

### 5. Sertifikasi

Status penyelesaian modul dapat digunakan sebagai dasar penentuan kelayakan sertifikasi edukasi.

Sertifikat yang ditampilkan pada antarmuka aplikasi tidak otomatis berarti NFT telah diterbitkan pada blockchain. Penerbitan sertifikat on-chain memerlukan implementasi dan transaksi Smart Contract tersendiri.

### 6. Trust Score v2

Trust Score memberikan skor 0–100 berdasarkan enam faktor penilaian:

| Faktor | Bobot |
|---|---:|
| Edukasi | 25 |
| Kelengkapan proposal | 15 |
| Legalitas usaha | 20 |
| Milestone | 20 |
| Pendanaan | 15 |
| Wallet | 5 |
| **Total** | **100** |

Kategori skor:

| Skor | Kategori |
|---|---|
| 90–100 | Excellent |
| 75–89 | Good |
| 50–74 | Average |
| 0–49 | Low |

Backend menjadi sumber perhitungan untuk data yang diproses dan disimpan di sisi server.

Trust Score merupakan indikator kesiapan berdasarkan data yang tersedia. Skor tersebut bukan jaminan keberhasilan usaha, kelayakan investasi secara mutlak, atau jaminan pengembalian dana.

### 7. Verifikasi Legalitas

Admin dapat memeriksa informasi atau dokumen legalitas UMKM dan memberikan keputusan verifikasi.

Hasil pemeriksaan digunakan sebagai salah satu komponen penilaian Trust Score.

### 8. Proposal dan Crowdfunding

UMKM dapat menyiapkan proposal usaha yang memuat informasi bisnis dan target pendanaan. Proposal ditujukan agar investor dapat mempelajari kebutuhan dan profil usaha.

Integrasi crowdfunding dengan Smart Contract, escrow, dan pencairan dana berbasis milestone harus diuji secara terpisah sebelum dinyatakan aktif sepenuhnya.

### 9. Wallet dan Blockchain

Frontend menggunakan Wagmi dan Viem untuk mendukung koneksi wallet serta interaksi dengan jaringan EVM.

Jaringan pengujian yang digunakan adalah Ethereum Sepolia dengan Chain ID `11155111`.

Koneksi wallet ke Sepolia tidak dengan sendirinya membuktikan bahwa seluruh pendanaan, Trust Score, atau sertifikasi telah dicatat secara on-chain.

Status integrasi blockchain harus dibuktikan melalui alamat kontrak yang benar, jaringan yang sesuai, dan transaksi yang berhasil diverifikasi pada blockchain explorer.

## Alur Penggunaan

Alur penggunaan utama EduChain UMKM dirancang sebagai berikut:

1. UMKM membuka website dan mengisi formulir pendaftaran.
2. Backend menyimpan data pendaftaran dengan status menunggu pemeriksaan.
3. Admin memeriksa data dan memberikan keputusan persetujuan atau penolakan.
4. UMKM yang disetujui dapat mengakses Dashboard sesuai mekanisme akses yang diterapkan.
5. UMKM mengikuti edukasi keuangan dan digital marketing.
6. UMKM mengerjakan kuis dan backend memproses hasilnya.
7. Admin melakukan pemeriksaan legalitas usaha.
8. Backend menghitung Trust Score berdasarkan data yang tersedia.
9. UMKM menyiapkan proposal crowdfunding.
10. Investor mempelajari proposal dan, setelah integrasi blockchain selesai, dapat melakukan pendanaan melalui Smart Contract.
11. UMKM mengirimkan laporan perkembangan atau milestone.
12. Admin atau verifikator memeriksa laporan, sedangkan investor dapat memantau perkembangan dan transaksi.

## Teknologi

### Frontend

- **React 18** — membangun antarmuka pengguna.
- **TypeScript** — bahasa pemrograman bertipe.
- **Vite** — development server dan proses build frontend.
- **Tailwind CSS** — styling antarmuka.
- **shadcn/ui** — komponen antarmuka.
- **React Router** — navigasi halaman.
- **Framer Motion** — animasi antarmuka.

### Backend

- **Node.js** — runtime JavaScript.
- **Express.js** — framework HTTP API.
- **TypeScript** — implementasi backend.
- **Zod** — validasi input API.
- **JSON file storage** — penyimpanan data backend pada tahap prototipe.
- **localStorage** — penyimpanan data tertentu di sisi browser.

### Web3

- **Wagmi** — integrasi wallet pada React.
- **Viem** — interaksi dengan jaringan EVM.
- **MetaMask / WalletConnect** — koneksi wallet yang didukung antarmuka.
- **Ethereum Sepolia** — jaringan pengujian.
- **Solidity** — bahasa pemrograman Smart Contract.

## Persyaratan

Sebelum menjalankan proyek, pastikan perangkat telah memiliki:

- Node.js dan npm.
- Visual Studio Code atau editor kode lainnya.
- Browser modern.
- Git untuk pengelolaan repository.
- Wallet EVM seperti MetaMask jika ingin menguji koneksi wallet.
- Sepolia ETH testnet jika melakukan pengujian transaksi pada Sepolia.

Gunakan versi Node.js yang kompatibel dengan dependency proyek.

## Menjalankan Proyek

Frontend dan backend dijalankan pada terminal terpisah.

### 1. Mengambil repository

Jika menggunakan Git:

```bash
git clone <URL_REPOSITORY>
cd g211230016
```

Jika proyek sudah tersedia di komputer, buka folder utama proyek menggunakan Visual Studio Code.

### 2. Instalasi dependency frontend

Dari folder utama proyek:

```bash
npm install
```

### 3. Instalasi dependency backend

Buka terminal baru:

```bash
cd Backend
npm install
```

### 4. Menjalankan backend

Dari folder `Backend`:

```bash
npm run dev
```

Backend secara default berjalan pada port `3001`.

Alamat backend lokal:

```text
http://localhost:3001
```

Periksa endpoint kesehatan:

```text
http://localhost:3001/api/health
```

Respons yang diharapkan:

```json
{
  "status": "ok",
  "service": "EduChain Trust Score API"
}
```

Biarkan terminal backend tetap berjalan.

### 5. Menjalankan frontend

Buka terminal lain pada folder utama proyek:

```bash
npm run dev
```

Pada konfigurasi pengembangan proyek, Vite berjalan pada port `8080`.

Alamat frontend lokal:

```text
http://localhost:8080
```

Jika Vite menampilkan port berbeda, gunakan alamat yang ditampilkan pada terminal.

### Perbedaan port

| Port | Komponen | Fungsi |
|---|---|---|
| `8080` | Frontend React + Vite | Menampilkan website EduChain |
| `3001` | Backend Node.js + Express | Menyediakan API dan pemrosesan data |

Frontend dan backend harus berjalan bersamaan agar fitur yang membutuhkan API dapat digunakan.

## Konfigurasi

Frontend menggunakan variabel lingkungan `VITE_API_BASE_URL` jika tersedia.

Contoh konfigurasi file `.env` pada folder utama frontend:

```env
VITE_API_BASE_URL=http://localhost:3001
```

Backend juga memiliki konfigurasi lingkungannya sendiri. Nilai variabel backend harus disesuaikan dengan implementasi dan kebutuhan lingkungan pengembangan atau produksi.

Untuk akses melalui perangkat lain di jaringan lokal, gunakan alamat IP komputer yang menjalankan backend, bukan `localhost` milik perangkat klien.

Pastikan konfigurasi CORS backend mengizinkan origin frontend yang digunakan.

**Keamanan konfigurasi:**

- Jangan mengunggah file `.env` ke repository publik.
- Jangan memasukkan private key, seed phrase, password, atau secret produksi ke variabel frontend berawalan `VITE_`.
- Gunakan konfigurasi environment variable pada layanan hosting ketika aplikasi diterapkan.
- File `.env.example` hanya boleh berisi contoh nama variabel dan placeholder, bukan nilai rahasia yang sebenarnya.

## API Utama

Endpoint backend yang digunakan selama pengembangan meliputi:

| Method | Endpoint | Keterangan |
|---|---|---|
| GET | `/api/health` | Memeriksa status backend |
| POST | `/api/trust-score` | Memproses perhitungan Trust Score |
| POST | `/api/registrations` | Mengirim pendaftaran UMKM |
| GET | `/api/registrations/:applicantId` | Mengambil informasi pendaftaran |
| GET | `/api/admin/registrations?status=...` | Mengambil data pendaftaran untuk admin |
| POST | `/api/admin/registrations/:applicantId/review` | Memproses pemeriksaan pendaftaran |
| POST | `/api/education/quiz/submit` | Mengirim jawaban kuis edukasi |
| GET | `/api/education/results/:applicantId` | Mengambil hasil edukasi |
| GET | `/api/rfid-cards/:uid` | Mencari data kartu RFID |

Daftar ini merupakan ringkasan endpoint yang digunakan dalam pengembangan. Untuk detail request, response, dan validasi, implementasi pada source code backend menjadi acuan utama.

Endpoint administratif harus dilindungi dengan autentikasi dan otorisasi yang sesuai sebelum digunakan pada lingkungan produksi.

## Trust Score v2

Trust Score dihitung berdasarkan enam komponen penilaian:

- **Edukasi:** hasil kelulusan modul keuangan dan digital marketing.
- **Kelengkapan proposal:** informasi proposal, deskripsi, kategori, dan target.
- **Legalitas:** status pemeriksaan legalitas oleh admin.
- **Milestone:** status laporan milestone yang dapat dinilai.
- **Pendanaan:** data dana terkumpul dan aktivitas investor.
- **Wallet:** data wallet dan transaksi terkonfirmasi sesuai sumber data yang digunakan backend.

Komponen milestone yang belum memiliki laporan yang dapat dinilai perlu dibedakan dari milestone yang gagal. Kondisi tersebut dapat ditampilkan sebagai **belum dapat dinilai**.

Perhitungan harus konsisten antara data yang dikirim frontend, data yang diproses backend, dan hasil yang ditampilkan pada Dashboard.

## Struktur Proyek

Gambaran struktur direktori utama:

```text
g211230016/
├── public/
├── src/
│   ├── components/
│   ├── lib/
│   ├── pages/
│   └── ...
├── Backend/
│   ├── src/
│   ├── data/
│   ├── tests/
│   ├── scripts/
│   ├── package.json
│   └── package-lock.json
├── contracts/
│   ├── contracts/
│   └── ...
├── index.html
├── package.json
├── package-lock.json
└── README.md
```

Struktur tersebut merupakan gambaran direktori utama. Isi dan susunan file dapat berubah mengikuti perkembangan repository.

## Status Pengembangan

Status berikut merangkum progres pengembangan prototipe dan bukan pengganti pengujian ulang pada repository terbaru.

### Telah dikembangkan atau diuji

- [x] Frontend React, TypeScript, dan Vite.
- [x] Backend Express dan endpoint health check.
- [x] Alur pendaftaran UMKM.
- [x] Pemeriksaan pendaftaran oleh admin.
- [x] Dashboard UMKM.
- [x] Identifikasi RFID dan penyimpanan pilihan kartu pada browser.
- [x] Modul edukasi keuangan dan digital marketing.
- [x] Pengiriman dan pemrosesan hasil kuis oleh backend.
- [x] Perhitungan Trust Score v2 pada backend.
- [x] Alur pemeriksaan legalitas.
- [x] Integrasi koneksi wallet untuk pengujian Sepolia.
- [x] Pengujian unit Trust Score yang sebelumnya lulus 5 dari 5 kasus.

### Masih memerlukan implementasi atau verifikasi lanjutan

- [ ] Autentikasi pengguna dan otorisasi berbasis peran.
- [ ] Isolasi data antar-UMKM pada seluruh endpoint backend.
- [ ] Penyimpanan data produksi dengan backup dan kontrol akses.
- [ ] Penerapan dan pengujian Smart Contract escrow serta milestone.
- [ ] Integrasi crowdfunding on-chain secara end-to-end.
- [ ] Verifikasi laporan milestone dan pencairan dana melalui kontrak.
- [ ] Pencatatan hash Trust Score ke blockchain melalui mekanisme tervalidasi.
- [ ] Verifikasi penerbitan sertifikat sebagai NFT on-chain.
- [ ] Pengujian keamanan, performa, dan UAT dengan pengguna UMKM.

## Catatan Keamanan

Sebelum digunakan untuk data dan transaksi nyata, beberapa hal berikut harus diperhatikan:

1. Terapkan autentikasi pengguna yang aman.
2. Terapkan otorisasi pada setiap endpoint berdasarkan identitas dan peran pengguna.
3. Pastikan UMKM hanya dapat membaca dan mengubah data miliknya.
4. Lindungi endpoint admin dari akses pengguna biasa.
5. Jangan menganggap `localStorage`, UID RFID, atau data dari browser sebagai bukti otorisasi.
6. Validasi hasil kuis, verifikasi legalitas, dan status transaksi di backend.
7. Jangan menyimpan private key atau seed phrase wallet di frontend maupun repository.
8. Gunakan HTTPS, logging yang aman, backup, dan pengelolaan secret yang benar.
9. Lakukan pengujian keamanan Smart Contract sebelum menangani dana sungguhan.

**Jangan gunakan dana nyata untuk menguji kontrak yang belum diaudit dan diverifikasi.** Gunakan testnet selama pengembangan.

## Pengembangan Selanjutnya

Prioritas pengembangan EduChain UMKM:

1. Menyelesaikan autentikasi dan pemisahan data setiap UMKM.
2. Menyempurnakan alur proposal dan validasi persyaratan pendanaan.
3. Menyelesaikan Smart Contract escrow dan milestone pada Sepolia.
4. Menghubungkan transaksi crowdfunding frontend dengan Smart Contract.
5. Menghubungkan laporan milestone dengan proses verifikasi dan pencairan.
6. Menyelesaikan audit, pengujian integrasi, dan UAT.
7. Menyiapkan dokumentasi teknis dan panduan pengguna.
8. Menerapkan aplikasi ke hosting dengan domain dan penyimpanan data permanen.

## Informasi Proyek

- **Nama proyek:** EduChain UMKM
- **Kategori:** Smart Economy, Web3, Crowdfunding, Edukasi UMKM
- **Frontend:** React + TypeScript + Vite
- **Backend:** Node.js + Express + TypeScript
- **Penyimpanan prototipe:** JSON file storage
- **Jaringan pengujian Web3:** Ethereum Sepolia
- **Smart Contract:** Solidity

---

*EduChain UMKM — Mendorong edukasi, digitalisasi, dan transparansi pendanaan UMKM melalui teknologi digital dan Web3.*
