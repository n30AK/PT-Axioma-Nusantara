# AXIOMA — PT Axioma Konsultan Proyek Nusantara

Website company profile + katalog layanan advisory + konsultasi online + konsol
operasional (SIGAP) untuk **AXIOMA**, perusahaan konsultan proyek independen
(*Clarify. Resolve. Assure.*).

> Sesuai Dokumen 06 — Scope Enterprise S1–S16 dalam 6 pilar.

## Stack

- **Frontend:** Next.js 15 (App Router) + React 19 + TypeScript
- **Backend:** Supabase (PostgreSQL, Auth, RLS) — project `nnrsplorcunglmqormdd` (ap-southeast-1)
- **Styling:** CSS murni (tanpa framework) di `app/globals.css`

## Fitur

| Area | Fitur |
|---|---|
| Company profile | Hero tagline, 6 pilar S1–S16, paket Enterprise (Core/Assurance/Full), positioning pasar, kenapa AXIOMA, SIGAP, formulir kontak |
| Katalog layanan | `/layanan` — semua layanan S1–S16 dengan filter pilar & pencarian (data dari tabel `services`) |
| Konsultasi | `/konsultasi` → `consultation_requests` (pilih layanan, cek COI sebelum penugasan) |
| Auth | Register/login Supabase Auth, profil otomatis via trigger |
| Konsol SIGAP | `/dashboard` — overview KPI, CRUD layanan, permintaan konsultasi (status baru/hubungi/deal), engagement klien, tim, proyek, invoice, pesan |
| Keamanan | RLS: publik baca layanan aktif + kirim konsultasi; data klien/kontrak hanya staff/admin |

## Struktur Database (schema `public`)

- `profiles` — profil user, role `admin` / `staff` / `customer`
- `services` — 16 layanan S1–S16 (kode, nama, pilar, scope inti/baru)
- `consultation_requests` — permintaan konsultasi dari website
- `engagements` — kontrak penugasan klien (nilai kontrak, status)
- `employees` — tim ahli
- `projects`, `project_tasks` — proyek yang dipantau
- `invoices` — penagihan
- `contact_messages` — pesan formulir kontak

Migrasi (tercatat di Supabase **dan** tersimpan di repo):

- `supabase/migrations/20261207060100_init_axioma_schema.sql`
- `supabase/migrations/20261207081625_rework_consultancy_axioma.sql`

Riwayat migrasi juga terlihat di Supabase Dashboard → Database → Migrations.

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi URL + anon key Supabase
npm run dev                  # http://localhost:3000
```

## Akun Demo

| Email | Password | Role |
|---|---|---|
| `admin@axioma.co.id` | `Admin12345!` | admin |

- `mailer_autoconfirm=true` — pendaftaran langsung bisa dipakai tanpa SMTP.
- Role lain: ubah `role` di tabel `profiles` lewat SQL Editor Supabase.

## Batas Hukum (Dokumen 06 §5)

- **S6** asuransi → kemitraan broker berlisensi OJK (AXIOMA hanya advisory)
- **S7** opini hukum → kantor advokat mitra (contract engineering tetap di AXIOMA)
- **S16** sertifikat → melalui LSP/lembaga berizin
- Setiap penugasan: **COI check + deklarasi independensi** sebelum kontrak

## Supabase

- Project: https://supabase.com/dashboard/project/nnrsplorcunglmqormdd
- Region: Singapore (ap-southeast-1), PostgreSQL 17
