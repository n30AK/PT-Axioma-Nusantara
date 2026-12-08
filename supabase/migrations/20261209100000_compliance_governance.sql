-- Paket Kepatuhan & Tata Kelola (Doc 06 — pilar compliance; SOP-002; Doc 02 §7)
-- 1. coi_declarations      — register COI terpusat (SOP-002: COI wajib sebelum tiap engagement)
-- 2. whistleblower_reports — pengaduan & whistleblowing (rahasia + opsi anonim)
-- 3. compliance_obligations— kalender kepatuhan + basis Early Warning Engine

-- ═════════════════════════════════════════════════════════════════════════════
-- 1) REGISTER COI TERPUSAT (SOP-002)
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.coi_declarations (
  id uuid primary key default gen_random_uuid(),
  coi_number text not null unique,             -- COI-YYYY-NNN (penomoran SOP-002)
  person_name text not null,
  person_role text,                            -- jabatan / peran dalam engagement
  engagement_ref text,                         -- rujukan engagement / klien
  coi_type text not null default 'lainnya'
    check (coi_type in ('kepentingan_pribadi','hubungan_keluarga','hadiah_gratifikasi','jabatan_eksternal','lainnya')),
  description text not null,
  declared_at date not null default current_date,
  valid_until date,                            -- masa berlaku deklarasi
  status text not null default 'aktif'
    check (status in ('aktif','termitigasi','kedaluwarsa','dicabut')),
  mitigation text,                             -- langkah mitigasi bila termitigasi
  checked_by text,                             -- compliance officer yang memeriksa
  recheck_due date,                            -- jadwal re-check (per SOP-002 tiap awal engagement)
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ═════════════════════════════════════════════════════════════════════════════
-- 2) PENGADUAN & WHISTLEBLOWING (Doc 06 — kanal pengaduan, kerahasiaan pelapor)
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.whistleblower_reports (
  id uuid primary key default gen_random_uuid(),
  report_number text not null unique,          -- PENG-YYYY-NNN
  channel text not null default 'portal'
    check (channel in ('pengaduan_langsung','email','portal','whistleblowing')),
  is_anonymous boolean not null default false, -- pelapor anonim: identitas disembunyikan
  reporter_name text,                          -- wajib diisi kecuali anonim
  reporter_contact text,
  category text not null default 'lainnya'
    check (category in ('korupsi','gratifikasi','diskriminasi','pelanggaran_kontrak','keselamatan_kerja','data_privasi','lainnya')),
  subject text not null,
  description text not null,
  evidence_ref text,                           -- rujukan bukti (berkas/tautan)
  severity text not null default 'normal'
    check (severity in ('low','normal','high','critical')),
  confidentiality text not null default 'confidential'
    check (confidentiality in ('internal','confidential','restricted')),
  status text not null default 'diterima'
    check (status in ('diterima','diperiksa','investigasi','tindakan','selesai','tidak_terbukti')),
  assigned_to text,                            -- penyidik / panitia pemeriksa
  investigation_notes text,
  resolution text,                             -- wajib saat selesai / tidak terbukti
  closed_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ═════════════════════════════════════════════════════════════════════════════
-- 3) KALENDER KEPATUHAN (basis Early Warning Engine + retensi dihitung manual)
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.compliance_obligations (
  id uuid primary key default gen_random_uuid(),
  obligation_number text not null unique,      -- CMP-YYYY-NNN
  title text not null,
  obligation_type text not null default 'lainnya'
    check (obligation_type in ('audit_internal','coi_recheck','lisensi_sertifikat','laporan_regulator','pajak','kontrak_kewajiban','smk3','lainnya')),
  due_date date not null,
  recurrence text not null default 'tahunan'
    check (recurrence in ('sekali','bulanan','kuartalan','tahunan')),
  owner text,                                  -- penanggung jawab
  status text not null default 'terjadwal'
    check (status in ('terjadwal','jatuh_tempo','terlambat','selesai')),
  evidence text,                               -- bukti pemenuhan
  completed_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ═════════════════════════════════════════════════════════════════════════════
-- RLS (same pola enterprise: admin/staff baca-tulis, publik tidak)
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.coi_declarations enable row level security;
alter table public.whistleblower_reports enable row level security;
alter table public.compliance_obligations enable row level security;

drop policy if exists "coi staff rw" on public.coi_declarations;
create policy "coi staff rw" on public.coi_declarations for all using (is_staff()) with check (is_staff());

drop policy if exists "whistleblow staff rw" on public.whistleblower_reports;
create policy "whistleblow staff rw" on public.whistleblower_reports for all using (is_staff()) with check (is_staff());

drop policy if exists "compliance staff rw" on public.compliance_obligations;
create policy "compliance staff rw" on public.compliance_obligations for all using (is_staff()) with check (is_staff());

-- ═════════════════════════════════════════════════════════════════════════════
-- Trigger updated_at + index aging/lookups
-- ═════════════════════════════════════════════════════════════════════════════
drop trigger if exists coi_declarations_updated_at on public.coi_declarations;
create trigger coi_declarations_updated_at before update on public.coi_declarations
  for each row execute function set_updated_at();

drop trigger if exists whistleblower_reports_updated_at on public.whistleblower_reports;
create trigger whistleblower_reports_updated_at before update on public.whistleblower_reports
  for each row execute function set_updated_at();

drop trigger if exists compliance_obligations_updated_at on public.compliance_obligations;
create trigger compliance_obligations_updated_at before update on public.compliance_obligations
  for each row execute function set_updated_at();

create index if not exists coi_declarations_status_idx on public.coi_declarations (status, valid_until);
create index if not exists coi_declarations_person_idx on public.coi_declarations (person_name);
create index if not exists whistleblower_reports_status_idx on public.whistleblower_reports (status, severity);
create index if not exists whistleblower_reports_created_idx on public.whistleblower_reports (created_at desc);
create index if not exists compliance_obligations_due_idx on public.compliance_obligations (due_date, status);
