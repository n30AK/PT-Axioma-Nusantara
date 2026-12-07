# PT Axioma Nusantara

Website company profile + e-commerce + dashboard ERP/SaaS untuk **PT Axioma Nusantara**,
perusahaan solusi teknologi terpadu (software, hardware, IoT, layanan IT).

## Stack

- **Frontend:** Next.js 15 (App Router) + React 19 + TypeScript
- **Backend:** Supabase (PostgreSQL, Auth, RLS) — project `nnrsplorcunglmqormdd` (ap-southeast-1)
- **Styling:** CSS murni (tanpa framework) di `app/globals.css`

## Fitur

| Area | Fitur |
|---|---|
| Company profile | Landing page: hero, statistik, layanan, tentang, formulir kontak (tersimpan ke `contact_messages`) |
| E-commerce | Katalog produk (`/products`), keranjang (localStorage), checkout (`/checkout`) → `orders` + `order_items` |
| Auth | Register/login email-password via Supabase Auth, profil otomatis dibuat oleh trigger |
| Dashboard ERP | Overview KPI, CRUD Produk, Pesanan (ubah status), Karyawan, Proyek, Invoice, Pesan Masuk |
| Keamanan | Row Level Security: publik hanya baca produk aktif; data ERP hanya staff/admin |

## Struktur Database (schema `public`)

- `profiles` — profil user terhubung ke `auth.users`, role: `admin` / `staff` / `customer`
- `products` — katalog e-commerce
- `orders`, `order_items` — transaksi pelanggan
- `employees` — data SDM
- `projects`, `project_tasks` — manajemen proyek
- `invoices` — keuangan
- `inventory_movements` — mutasi stok
- `contact_messages` — pesan formulir kontak

Migrasi awal: `init_axioma_schema` (lihat Supabase Dashboard → Database → Migrations).

## Menjalankan

```bash
npm install
cp .env.example .env.local   # isi URL + anon key Supabase
npm run dev                  # http://localhost:3000
```

## Akun & Role

**Akun demo admin (siap pakai):**

| Email | Password | Role |
|---|---|---|
| `admin@axioma.co.id` | `Admin12345!` | admin |

- Email confirmation **dimatikan** (`mailer_autoconfirm=true`) sehingga pendaftaran langsung bisa dipakai tanpa SMTP.
- Daftar akun baru otomatis berrole `customer`.
- Email `admin@axioma.co.id` otomatis berrole `admin` (via trigger `handle_new_user`).
- Untuk staff: ubah `role` di tabel `profiles` menjadi `staff`/`admin` lewat SQL Editor Supabase.

## Supabase

- Project: https://supabase.com/dashboard/project/nnrsplorcunglmqormdd
- Region: Singapore (ap-southeast-1), PostgreSQL 17
