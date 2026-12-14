<p align="center">
  <img src="docs/assets/openhr-icon.png" width="76" height="76" alt="Logo openHR" />
</p>

<h1 align="center">openHR</h1>

<p align="center">
  <strong>Sistem HR, Absensi GPS, Penggajian (Payroll) &amp; Portal Karyawan Gratis untuk Bisnis yang Bertumbuh</strong>
</p>

<p align="center">
  <a href="README.md">English</a> &middot; <strong>Bahasa Indonesia</strong>
</p>

<p align="center">
  <a href="https://ldiadam.github.io/openHR/"><img src="https://img.shields.io/badge/Website-Landing%20Page-14D8B4?style=for-the-badge&logoColor=091926" alt="Landing Page" /></a>
  <a href="https://openhr-demo.madadigital.workers.dev"><img src="https://img.shields.io/badge/Demo%20Langsung-Coba%20Sekarang-10293D?style=for-the-badge" alt="Demo Langsung" /></a>
  <a href="https://play.google.com/store/apps/details?id=id.openhr.ess"><img src="https://img.shields.io/badge/Google%20Play-openHR%20ESS-0F766E?style=for-the-badge&logo=googleplay&logoColor=white" alt="Google Play" /></a>
</p>

<p align="center">
  <img src="docs/assets/feature-graphic.png" alt="openHR ESS Feature Graphic" width="100%" />
</p>

---

## Mengapa openHR?

**openHR** adalah platform HRIS dan Employee Self-Service (ESS) modular yang lengkap untuk UKM/SME (10–200+ karyawan) — **tanpa biaya langganan bulanan per karyawan**.

- **Portal Web Admin & Karyawan**: React 19 + Vite + Tailwind CSS + shadcn/ui
- **Aplikasi Android Native (`android/`)**: Kotlin + Jetpack Compose + Material 3 — tersedia langsung di [Google Play](https://play.google.com/store/apps/details?id=id.openhr.ess) (karyawan cukup scan QR Code perusahaan untuk terhubung)
- **Backend & Penyimpanan**: Hono (TypeScript) di Cloudflare Workers + D1 (SQLite, `migrations/0001`–`0062`) + penyimpanan berkas R2
- **Wizard Pengaturan Awal (`/setup`)**: Instalasi baru otomatis membuka wizard 3 langkah untuk mengatur profil perusahaan, logo, kantor utama, jam kerja, dan akun Pemilik/Admin

> **Sibuk dan tidak ingin repot setup teknis?**
> Software openHR gratis selamanya jika dipasang sendiri. Jika Anda ingin langsung terima beres (instance pribadi, domain & logo perusahaan, pengaturan payroll/geofence, impor karyawan, dan panduan tim), hubungi [rinaldiadam@live.com](mailto:rinaldiadam@live.com?subject=Konsultasi%20Setup%20openHR) atau kunjungi [halaman openHR](https://ldiadam.github.io/openHR/).

---

## Demo Interaktif Langsung

Coba openHR sekarang tanpa perlu mendaftar (data direset otomatis setiap hari pukul 00:00 WIB):

- **Web Demo:** [https://openhr-demo.madadigital.workers.dev](https://openhr-demo.madadigital.workers.dev)
- **Login cepat 1-klik:** `Karyawan`, `Manajer`, `Admin / HR`, dan `Keuangan`
- **Demo Aplikasi Android:** Unduh **openHR ESS** di [Google Play](https://play.google.com/store/apps/details?id=id.openhr.ess) lalu pilih **Coba Server Demo**

---

## Aplikasi Android ESS (`android/`)

Aplikasi Android native untuk karyawan, manajer, dan tim keuangan — mendukung mode terang dan gelap, bahasa Indonesia dan Inggris, kunci biometrik, QR Connect, serta branding perusahaan otomatis:

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-home.png" alt="Beranda & Absensi" width="240" /><br />
      <strong>Beranda &amp; Absensi GPS</strong>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-requests.png" alt="Pengajuan & Persetujuan" width="240" /><br />
      <strong>Pengajuan &amp; Persetujuan</strong>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-payslips.png" alt="Slip Gaji Digital" width="240" /><br />
      <strong>Slip Gaji Digital (PDF)</strong>
    </td>
  </tr>
</table>

---

## Modul Utama (Aktif/Nonaktif per Perusahaan)

Setiap modul dapat diaktifkan atau dinonaktifkan di **Pengaturan → Modul & Fitur**:

- **Kepegawaian & Organisasi**: Data master lengkap (NIK, KTP, NPWP, PTKP, BPJS, TKA/paspor, direktori bank, status PKWT/PKWTT/Probation), impor Excel massal, serta **Level Builder** (urutan level, batas persetujuan, dan wewenang tugas).
- **Absensi GPS & Verifikasi Wajah**: Clock-in/out dalam radius kantor (*geofence*) dengan selfie & verifikasi wajah di perangkat, anti-fake GPS, pengikatan perangkat, jadwal shift, lembur, antrean offline, dan impor CSV sidik jari.
- **Cuti & Kalender Kerja**: Saldo cuti tahunan, libur nasional, alur persetujuan 1-tahap atau 3-tahap resmi dengan cetak formulir PDF, serta Kalender Kerja pribadi.
- **Penggajian Indonesia (PPh 21 & BPJS)**: 6 langkah penggajian terkunci, PPh 21 TER (Jan–Nov) + rekalkulasi Pasal 17 Desember, BPJS Kesehatan & TK, THR, slip gaji PDF, serta ekspor transfer bank KlikBCA / Mandiri MCM.
- **Klaim, Kasbon & Petty Cash**: Reimburse, kasbon cicilan otomatis, dan realisasi Petty Cash bulanan dengan unggah struk, ekspor Excel, serta laporan PDF terverifikasi QR publik.
- **Manajemen Tugas (TMS)**: Penugasan lintas tim, fitur **Atas Nama Atasan (On Behalf)** dengan persetujuan tetap di atasan, pemantau/CC, preset pengingat & eskalasi otomatis, dan laporan PDF.
- **Rekrutmen & Onboarding**: Portal karir publik (`/careers`), skrining CV, **formulir data karyawan baru via tautan unik**, **Offer Letter PDF** yang dapat disesuaikan sepenuhnya dengan kop surat perusahaan & simpan draf per kandidat, konversi 1-klik ke karyawan, dan checklist onboarding.
- **Modul Lainnya**: Pengumuman, Aset Perusahaan, Offboarding & Clearance, Penilaian Kinerja, Timesheet, Perjalanan Dinas, Helpdesk, Survei, Direktori Karyawan, Kartu ID Digital, serta integrasi opsional **DocuSeal** & **Purelymail**.
- **Branding Kustom**: Logo Ikon + Logo Lengkap/Kop Surat terpisah (untuk Login & PDF), warna tema perusahaan, dan pilihan **Banner Samping Halaman Login** (6 tema bawaan atau unggah gambar kustom).

---

## Panduan Menjalankan Sendiri (Self-Hosting)

### Prasyarat
- Node.js 20+ / 22+
- `pnpm` (`corepack enable`)
- Akun Cloudflare (untuk deployment Workers, D1, dan R2)

### Pengembangan Lokal
```bash
pnpm install
pnpm migrate:local
pnpm build
pnpm dev          # API + Static Assets di http://localhost:8787
pnpm dev:frontend # Dev server Vite HMR terpisah (opsional) di http://localhost:5173
```

Pada database baru, buka `http://localhost:8787` — Anda akan otomatis diarahkan ke **Wizard Pengaturan Awal (`/setup`)** untuk mengisi nama perusahaan, kantor utama, dan akun admin.

### Typecheck & Pengujian
```bash
pnpm typecheck
pnpm test
```

### Deployment ke Cloudflare
```bash
# 1. Buat database D1 & bucket R2 lalu sesuaikan wrangler.jsonc
pnpm migrate:remote
pnpm deploy
```

---

## Kontak & Tautan

- **Halaman Produk:** [https://ldiadam.github.io/openHR/](https://ldiadam.github.io/openHR/)
- **Konsultasi & Jasa Setup:** [rinaldiadam@live.com](mailto:rinaldiadam@live.com)
- **Pembuat:** [Rinaldi Adam (@ldiadam)](https://mdig.web.id)
