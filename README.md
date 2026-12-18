<p align="center">
  <img src="docs/assets/openhr-icon.png" width="76" height="76" alt="openHR Logo" />
</p>

<h1 align="center">openHR</h1>

<p align="center">
  <strong>Free, Open-Source HR, GPS Attendance, Payroll &amp; Employee Self-Service for Growing Teams</strong>
</p>

<p align="center">
  <strong>English</strong> &middot; <a href="README.id.md">Bahasa Indonesia</a>
</p>

<p align="center">
  <a href="https://ldiadam.github.io/openHR/"><img src="https://img.shields.io/badge/Website-Landing%20Page-14D8B4?style=for-the-badge&logoColor=091926" alt="Landing Page" /></a>
  <a href="https://openhr-demo.madadigital.workers.dev"><img src="https://img.shields.io/badge/Live%20Demo-Try%20Now-10293D?style=for-the-badge" alt="Live Demo" /></a>
  <a href="https://play.google.com/store/apps/details?id=id.openhr.ess"><img src="https://img.shields.io/badge/Google%20Play-openHR%20ESS-0F766E?style=for-the-badge&logo=googleplay&logoColor=white" alt="Google Play" /></a>
</p>

<p align="center">
  <img src="docs/assets/feature-graphic.png" alt="openHR ESS Feature Graphic" width="100%" />
</p>

---

## Why openHR?

**openHR** is a complete, modular HRIS and Employee Self-Service (ESS) platform built for SMEs (10–200+ employees) — with **zero per-employee monthly subscription fees**.

- **Web Admin & Employee Portal**: React 19 + Vite + Tailwind CSS + shadcn/ui
- **Native Android App (`android/`)**: Kotlin + Jetpack Compose + Material 3 — build your own APK for free from `android/`, or use the official [Google Play](https://play.google.com/store/apps/details?id=id.openhr.ess) release (requires a paid domain license to cover Play Store / future iOS App Store distribution & compliance overhead)
- **Backend & Storage**: Hono (TypeScript) on Cloudflare Workers + D1 (SQLite, `migrations/0001`–`0062`) + R2 file storage
- **First-Run Setup Wizard (`/setup`)**: Fresh installs automatically launch a 3-step onboarding wizard to configure your company profile, logo, main office, working hours, and Owner/Admin credentials

> **Too busy to self-host?**
> openHR is free forever if you deploy it yourself. If you'd rather skip the technical setup, we offer a **Done-For-You Setup** (private instance, custom domain, branding, payroll/geofence configuration, and team walkthrough). Email [rinaldiadam@live.com](mailto:rinaldiadam@live.com?subject=openHR%20Setup%20Inquiry) or visit the [landing page](https://ldiadam.github.io/openHR/).

---

## Live Interactive Demo

Try openHR right now — no signup required (data resets daily at 00:00 WIB):

- **Web Demo:** [https://openhr-demo.madadigital.workers.dev](https://openhr-demo.madadigital.workers.dev)
- **One-click demo roles:** `Employee`, `Manager`, `Admin / HR`, and `Finance`
- **Android App Demo:** Install **openHR ESS** from [Google Play](https://play.google.com/store/apps/details?id=id.openhr.ess) and tap **Try Demo Server**

---

## Android ESS App (`android/`)

Native Android companion app for employees, managers, and finance teams — supporting light and dark themes, English and Indonesian localization, biometric lock, QR Connect, and automatic company branding:

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-home.png" alt="Home & Attendance" width="240" /><br />
      <strong>Home &amp; GPS Attendance</strong>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-requests.png" alt="Requests & Approvals" width="240" /><br />
      <strong>Requests &amp; Approvals</strong>
    </td>
    <td align="center" width="33%">
      <img src="docs/assets/screenshot-payslips.png" alt="Digital Payslips" width="240" /><br />
      <strong>Digital Payslips (PDF)</strong>
    </td>
  </tr>
</table>

---

## Key Modules (Toggleable per Company)

Every module can be turned on or off in **Settings → Modules & Features**:

- **Employees & Organization**: Master records (ID/KTP, NPWP, PTKP, BPJS, foreign workers/passport, bank directory, PKWT/PKWTT/Probation tracking), Excel bulk import, and **Level Builder** (custom ranks, approval limits, and task authority).
- **GPS & Face Attendance**: Geofenced clock-in/out with selfie & on-device face verification, anti-fake-GPS checks, device binding, shift rosters, overtime calculation, offline queue, and fingerprint CSV import.
- **Leave & Calendar**: Annual leave balances, national holidays, 1-step or 3-stage official approval with printable PDF leave forms, and personal Work Calendar.
- **Payroll (Indonesian PPh 21 & BPJS)**: 6-step locked payroll run, PPh 21 TER (Jan–Nov) + December Pasal 17 recalculation, BPJS Kesehatan & TK, THR, PDF payslips, and KlikBCA / Mandiri MCM bank export.
- **Claims, Kasbon & Petty Cash**: Reimbursements, salary advances, and monthly Petty Cash realization with receipt uploads, Excel export, and public QR-verified PDF reports.
- **Task Management (TMS)**: Cross-team task assignment, **On Behalf Of Upper** delegation (keeping final approval with the upper), watchers/CC, smart reminder & escalation presets, and PDF reports.
- **Recruitment & Onboarding**: Public careers portal (`/careers`), CV screening, **Direct-Hire self-service data form** via unique public link, fully customizable **Offer Letter PDF** with company letterhead & per-hire draft saving, 1-click convert to employee, and onboarding checklists.
- **More Modules**: Announcements, Company Assets, Offboarding & Clearance, Performance Reviews, Timesheets, Business Travel, Helpdesk, Surveys, Employee Directory, Digital ID Cards, and optional **DocuSeal** e-signing & **Purelymail** email provisioning.
- **Custom Branding**: Separate App Icon + Full Letterhead Logo (for Login & PDFs), brand theme color, and customizable **Login Page Side Banner** (6 stock themes or custom image upload).

---

## Quick Start (Self-Hosting)

### Prerequisites
- Node.js 20+ / 22+
- `pnpm` (`corepack enable`)
- A Cloudflare account (for Workers, D1, and R2 deployment)

### Local Development
```bash
pnpm install
pnpm migrate:local
pnpm build
pnpm dev          # API + Static Assets at http://localhost:8787
pnpm dev:frontend # Optional Vite HMR dev server at http://localhost:5173
```

On a brand-new database, open `http://localhost:8787` — you will be guided through the **First-Run Setup Wizard (`/setup`)** to configure your company, office, and admin account.

### Typecheck & Tests
```bash
pnpm typecheck
pnpm test
```

### Deploy to Cloudflare
```bash
# 1. Create your D1 database & R2 bucket and update wrangler.jsonc
pnpm migrate:remote
pnpm deploy
```

---

## License & Contact

- **Landing Page:** [https://ldiadam.github.io/openHR/](https://ldiadam.github.io/openHR/)
- **Setup & Inquiries:** [rinaldiadam@live.com](mailto:rinaldiadam@live.com)
- **Author:** [Rinaldi Adam (@ldiadam)](https://mdig.web.id)
