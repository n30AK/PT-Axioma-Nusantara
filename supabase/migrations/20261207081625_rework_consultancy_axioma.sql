-- ============================================================
-- REWORK: dari perusahaan penjualan/retail
-- menjadi konsultan proyek AXIOMA (Dokumen 06)
-- Migrasi ini sudah dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

-- ---------- 1. TABEL LAYANAN S1-S16 ----------
create table public.services (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  pillar text not null,
  description text,
  scope text not null default 'core' check (scope in ('core','new')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_services_updated before update on public.services
  for each row execute function public.set_updated_at();

alter table public.services enable row level security;

create policy "services_select_public" on public.services
  for select using (is_active = true or public.is_staff());
create policy "services_insert_staff" on public.services
  for insert with check (public.is_staff());
create policy "services_update_staff" on public.services
  for update using (public.is_staff()) with check (public.is_staff());
create policy "services_delete_staff" on public.services
  for delete using (public.is_staff());

insert into public.services (code, name, pillar, description, scope) values
('S1', 'Klarifikasi Proyek', 'Klarifikasi', 'Klarifikasi RFI, dokumen, dan berita acara proyek agar fakta tidak diperselisihkan.', 'core'),
('S2', 'Mediasi & Dispute Avoidance', 'Penyelesaian Sengketa', 'Penyelesaian sengketa secara musyawarah dan pencegahan eskalasi sebelum berlarut.', 'core'),
('S3', 'Manajemen Data & Dokumen Proyek (CDE)', 'Data & Digital', 'Single source of truth: repositori dokumen terpusat CDE untuk seluruh pihak proyek.', 'core'),
('S4', 'Independent Project Review', 'Advisory & Assurance', 'Tinjauan independen atas kemajuan, kualitas, dan tata kelola proyek.', 'core'),
('S5', 'Advisory & Kepatuhan', 'Advisory & Assurance', 'Nasihat kepatuhan kontrak, regulasi, dan tata kelola proyek.', 'core'),
('S6', 'Asuransi Proyek, Jaminan & Manajemen Klaim', 'Risk, Legal & Financial Protection', 'Gap analysis polis terhadap kontrak, bank garansi, dan advocacy klaim asuransi proyek.', 'new'),
('S7', 'Legal & Contract Engineering', 'Risk, Legal & Financial Protection', 'Desain dan review kontrak (FIDIC terhadap kontrak model PUPR) bersama advokat partner.', 'new'),
('S8', 'Forensic Claims, Delay Analysis & Expert Witness', 'Penyelesaian Sengketa', 'Delay analysis (TIA/Windows/Collapsed), quantum claims, dan laporan ahli arbitrase.', 'new'),
('S9', 'Independent Cost Engineering, QS & Value Engineering', 'Risk, Legal & Financial Protection', 'Audit estimasi biaya, review RAB/BoQ, value engineering, dan verifikasi termin.', 'new'),
('S10', 'Risk, HSE & Project Assurance (SMK3)', 'Advisory & Assurance', 'ISO 31000, SMK3 (PP 50/2012), audit HSE, peer review, dan stage-gate assurance.', 'new'),
('S11', 'ESG, Green Building & Sustainability Compliance', 'Sustainability & Capability', 'Roadmap GREEN/EDGE/LEED, AMDAL, kerangka ESG, dan pelaporan karbon proyek.', 'new'),
('S12', 'Procurement Integrity & Tender Advisory', 'Advisory & Assurance', 'Evaluasi tender independen, integrity due diligence, dan red-flag anti-suap.', 'new'),
('S13', 'Bankability & Project Finance Advisory (LTA)', 'Risk, Legal & Financial Protection', 'Technical due diligence dan Lender''s Technical Advisor untuk bank serta investor.', 'new'),
('S14', 'Digital Enterprise: BIM/CDE, VDR & Cyber Assurance', 'Data & Digital', 'Implementasi BIM/CDE (ISO 19650), Virtual Data Room, cyber assurance, dan SaaS SIGAP.', 'new'),
('S15', 'Project Rescue & Turnaround', 'Advisory & Assurance', 'Rumah sakit proyek: health check, turnaround plan, dan workout proyek bermasalah.', 'new'),
('S16', 'AXIOMA Academy: Training & Certification', 'Sustainability & Capability', 'Training dan sertifikasi FIDIC, mediasi, PMBOK/QS/HSE untuk korporat dan umum.', 'new');

-- ---------- 2. TABEL PERMINTAAN KONSULTASI ----------
create table public.consultation_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  company text,
  phone text,
  service_codes text[] not null default '{}',
  message text not null,
  status text not null default 'new' check (status in ('new','contacted','won','lost')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_consultation_updated before update on public.consultation_requests
  for each row execute function public.set_updated_at();

alter table public.consultation_requests enable row level security;

create policy "consultation_insert_public" on public.consultation_requests
  for insert with check (true);
create policy "consultation_select_staff" on public.consultation_requests
  for select using (public.is_staff());
create policy "consultation_update_staff" on public.consultation_requests
  for update using (public.is_staff()) with check (public.is_staff());
create policy "consultation_delete_staff" on public.consultation_requests
  for delete using (public.is_staff());

-- ---------- 3. HAPUS TABEL RETAIL ----------
drop table if exists public.order_items;
drop table if exists public.inventory_movements;
drop table if exists public.products;

-- ---------- 4. orders -> engagements (kontrak klien) ----------
alter table public.orders rename to engagements;

alter table public.engagements rename column customer_name to client_name;
alter table public.engagements rename column customer_email to client_email;
alter table public.engagements rename column shipping_address to project_name;
alter table public.engagements rename column total_amount to contract_value;

alter table public.engagements drop constraint orders_status_check;
update public.engagements set status = 'active' where status in ('paid','shipped','delivered');
update public.engagements set status = 'proposal' where status = 'pending';
alter table public.engagements add constraint engagements_status_check
  check (status in ('proposal','active','completed','cancelled'));
alter table public.engagements alter column status set default 'proposal';

alter policy "orders_select_own_or_staff" on public.engagements rename to "engagements_select_own_or_staff";
alter policy "orders_insert_authenticated" on public.engagements rename to "engagements_insert_authenticated";
alter policy "orders_update_staff" on public.engagements rename to "engagements_update_staff";
alter policy "orders_delete_staff" on public.engagements rename to "engagements_delete_staff";

update public.engagements
set project_name = 'Advisory & Klarifikasi Proyek - Program Digitalisasi PT Maju Bersama'
where project_name like 'Jl. Sudirman%';

-- ---------- 5. SEED DEMO KONSULTASI ----------
insert into public.consultation_requests (name, email, company, phone, service_codes, message, status) values
('Rina Amelia', 'rina@developer.co.id', 'PT Graha Persada Development', '+62 811-1000-2001', '{S6,S7}', 'Kami sedang mempersiapkan kontrak konstruksi senilai Rp 450 M dan ingin gap analysis polis asuransi vs klien serta review kontrak sebelum ditandatangani.', 'new'),
('Bambang Suryanto', 'bambang@bankmitra.co.id', 'Bank Mitra Nusantara', '+62 812-3000-4002', '{S13,S4}', 'Butuh Lender''s Technical Advisor untuk fasilitas sindikasi proyek jalan tol senilai Rp 1,2 T. Mohon penawaran retainer.', 'contacted');
