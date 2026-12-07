-- ============================================================
-- SIGAP Fase 2c: Academy (S16) + ESG (S11)
-- + Sistem Manajemen Mutu: Multi-Agent AI Zero Error
-- Migrasi ini sudah dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

-- ---------- 1. ACADEMY / LMS (S16) ----------
create table public.academy_sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  title text not null,
  category text not null check (category in ('fidic','mediation','pm','qs','hse','compliance','digital')),
  instructor text,
  format text not null default 'open' check (format in ('open','corporate','e-learning')),
  duration_hours numeric(5,1) not null default 0 check (duration_hours >= 0),
  fee_per_participant numeric(14,2) not null default 0 check (fee_per_participant >= 0),
  capacity integer not null default 0 check (capacity >= 0),
  enrolled integer not null default 0 check (enrolled >= 0),
  schedule_date date,
  status text not null default 'planning' check (status in ('planning','open','ongoing','completed','cancelled')),
  certificate_issued boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_academy_status on public.academy_sessions(status);
create index idx_academy_category on public.academy_sessions(category);

create trigger trg_academy_updated before update on public.academy_sessions
  for each row execute function public.set_updated_at();

alter table public.academy_sessions enable row level security;
create policy "academy_all_staff" on public.academy_sessions
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 2. ESG & COMPLIANCE DASHBOARD (S11) ----------
create table public.esg_metrics (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  category text not null check (category in ('environment','social','governance')),
  indicator text not null,
  unit text,
  target numeric(14,2) not null default 0,
  actual numeric(14,2) not null default 0,
  period text not null,
  status text not null default 'on_track' check (status in ('on_track','at_risk','off_track')),
  certification text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_esg_status on public.esg_metrics(status);
create index idx_esg_category on public.esg_metrics(category);

create trigger trg_esg_updated before update on public.esg_metrics
  for each row execute function public.set_updated_at();

alter table public.esg_metrics enable row level security;
create policy "esg_all_staff" on public.esg_metrics
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 3. MULTI-AGENT AI: AUDIT RUNS + FINDINGS ----------
create table public.ai_audit_runs (
  id uuid primary key default gen_random_uuid(),
  score numeric(5,2) not null default 100 check (score between 0 and 100),
  critical_count integer not null default 0,
  warning_count integer not null default 0,
  info_count integer not null default 0,
  agents_run integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.ai_audit_runs enable row level security;
create policy "ai_runs_staff" on public.ai_audit_runs
  for all using (public.is_staff()) with check (public.is_staff());

create table public.ai_findings (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ai_audit_runs(id) on delete cascade,
  agent text not null,
  severity text not null check (severity in ('critical','warning','info')),
  title text not null,
  detail text,
  ref_table text,
  ref_id text,
  recommendation text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index idx_findings_run on public.ai_findings(run_id);
create index idx_findings_severity on public.ai_findings(severity);

alter table public.ai_findings enable row level security;
create policy "ai_findings_staff" on public.ai_findings
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 4. SEED ACADEMY (S16) ----------
insert into public.academy_sessions
  (code, title, category, instructor, format, duration_hours, fee_per_participant, capacity, enrolled, schedule_date, status, certificate_issued, notes)
values
  ('ACD-FIDIC-2701', 'FIDIC 2017 Suite: Red/Yellow/Silver & Penanganan Klaim', 'fidic', 'Andi Pratama (cert. FIDIC)', 'open', 16, 4500000, 30, 24, '2027-01-19', 'open', false, 'Termasuk modul notice period & time bar Clause 20.'),
  ('ACD-MED-2702', 'Sertifikasi Mediator & Negosiasi Konstruksi', 'mediation', 'Kantor Advokat Mitra + LSP terakreditasi', 'open', 24, 6750000, 24, 24, '2027-02-09', 'ongoing', false, 'Kelas penuh; menunggu gelombang berikutnya. Sertifikat via LSP.'),
  ('ACD-PM-2703', 'Manajemen Proyek: PMBOK & ISO 21500', 'pm', 'Citra Lestari', 'corporate', 12, 3500000, 40, 18, '2027-03-02', 'open', false, 'In-house PT Maju Bersama - 18 dari 40 kuota.'),
  ('ACD-QS-2704', 'QS/Cost Engineering & Value Engineering', 'qs', 'Mitra RICS/AACE', 'open', 16, 5250000, 20, 7, '2027-04-13', 'open', false, 'Kelas kecil; fokus RAB/BoQ & termin.'),
  ('ACD-HSE-2705', 'HSE/SMK3: Penerapan PP 50/2012', 'hse', 'Auditor SMK3 bersertifikat', 'open', 8, 2750000, 35, 31, '2026-12-15', 'ongoing', false, 'Kunjungan lapangan opsional H-1.'),
  ('ACD-PDP-2706', 'Kepatuhan UU PDP untuk Tim Proyek', 'compliance', 'DPO Mitra', 'e-learning', 6, 1250000, 100, 63, '2027-01-05', 'open', true, 'Modul SIGAP - sertifikat kehadiran otomatis.'),
  ('ACD-DIG-2612', 'Penggunaan SIGAP: CDE & Dokumen Proyek', 'digital', 'Tim AXIOMA', 'e-learning', 4, 750000, 200, 187, '2026-11-10', 'completed', true, 'Batch terakhir; rekaman tersedia di LMS.');

-- ---------- 5. SEED ESG (S11) ----------
insert into public.esg_metrics
  (project_name, category, indicator, unit, target, actual, period, status, certification, notes)
values
  ('Smart Factory Phase 1', 'environment', 'Intensitas emisi operasional', 'tCO2e', 850, 912, '2026-Q3', 'at_risk', null, 'Melewati target 7% - rencana efisiensi energi lini 2.'),
  ('Smart Factory Phase 1', 'environment', 'Penggunaan material lokal (TKDN)', '%', 60, 64.5, '2026-Q3', 'on_track', null, 'Pemasok lokal dominan untuk struktur.'),
  ('Digitalisasi PT Maju Bersama', 'governance', 'Kelengkapan dokumen lingkungan', '%', 100, 100, '2026-Q3', 'on_track', null, 'AMDAL/UKL-UPL lengkap & terarsip di CDE.'),
  ('Digitalisasi PT Maju Bersama', 'social', 'Jam pelatihan K3 per pekerja', 'jam', 8, 6.5, '2026-Q3', 'at_risk', null, 'Kurang 1.5 jam - jadwalkan kelas HSE Desember.'),
  ('Migrasi Cloud On-Premise', 'environment', 'Efisiensi energi data center', 'PUE', 1.4, 1.32, '2026-Q2', 'on_track', 'EDGE Ready (target)', 'Kandidat sertifikasi EDGE fase berikutnya.'),
  ('Migrasi Cloud On-Premise', 'governance', 'Notifikasi insiden data (3x24 jam)', '%', 100, 100, '2026-Q2', 'on_track', null, 'Sesuai UU PDP - tidak ada keterlambatan.'),
  ('PT Retail Jaya - Aplikasi Mobile Kasir', 'social', 'Diversitas tim proyek', '%', 30, 34, '2025-Q4', 'on_track', null, 'Terpenuhi kebijakan community welfare.'),
  ('Internal - SIGAP', 'environment', 'Karbon perjalanan dinas', 'tCO2e', 12, 14.8, '2026-Q3', 'off_track', null, 'Audit perjalanan Q4 - maksimalkan rapat virtual.'),
  ('Smart Factory Phase 1', 'governance', 'Red flag tender tertindaklanjuti', '%', 100, 66.67, '2026-Q4', 'at_risk', null, '2 dari 3 paket sudah ditindaklanjuti komite.');
