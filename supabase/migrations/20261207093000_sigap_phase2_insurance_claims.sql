-- ============================================================
-- SIGAP Fase 2 (Dokumen 06 §7.4):
-- Insurance & Bond Register (S6) + Claims & Delay Tracker (S8)
-- Migrasi ini sudah dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

-- ---------- 1. INSURANCE & BOND REGISTER ----------
create table public.insurance_bonds (
  id uuid primary key default gen_random_uuid(),
  policy_number text not null,
  kind text not null check (kind in ('insurance','bond')),
  type text not null,
  insurer_name text not null,
  project_name text,
  coverage_amount numeric(16,2) not null default 0 check (coverage_amount >= 0),
  premium numeric(14,2) not null default 0 check (premium >= 0),
  start_date date,
  end_date date,
  contract_required text,
  status text not null default 'active' check (status in ('active','expiring','expired','claimed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_insurance_status on public.insurance_bonds(status);
create index idx_insurance_kind on public.insurance_bonds(kind);

create trigger trg_insurance_updated before update on public.insurance_bonds
  for each row execute function public.set_updated_at();

alter table public.insurance_bonds enable row level security;
create policy "insurance_all_staff" on public.insurance_bonds
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 2. CLAIMS & DELAY TRACKER ----------
create table public.claims (
  id uuid primary key default gen_random_uuid(),
  claim_number text unique not null,
  project_name text not null,
  kind text not null default 'delay' check (kind in ('delay','quantum','disruption','other')),
  description text,
  notice_date date,
  delay_days integer not null default 0 check (delay_days >= 0),
  claimed_amount numeric(16,2) not null default 0 check (claimed_amount >= 0),
  approved_amount numeric(16,2) not null default 0 check (approved_amount >= 0),
  status text not null default 'notice' check (status in ('notice','analysis','negotiation','settled','rejected')),
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_claims_status on public.claims(status);
create index idx_claims_kind on public.claims(kind);

create trigger trg_claims_updated before update on public.claims
  for each row execute function public.set_updated_at();

alter table public.claims enable row level security;
create policy "claims_all_staff" on public.claims
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 3. SEED DEMO ----------
insert into public.insurance_bonds
  (policy_number, kind, type, insurer_name, project_name, coverage_amount, premium, start_date, end_date, contract_required, status, notes)
values
  ('CAR-2026-0881', 'insurance', 'CAR (Construction All Risks)', 'Asuransi Mitra Sejahtera (OJK)', 'Smart Factory Phase 1', 1200000000, 48000000, '2026-03-01', '2027-03-01', 'FIDIC Cl.18.3: CAR + TPL minimum 100% contract value', 'active', 'Gap: TPL limit kontrak Rp 1,5 M vs polis Rp 1,2 M — perlu endorsement.'),
  ('BG-2026-0442', 'bond', 'Bank Garansi (Performance)', 'Bank Mitra Nusantara', 'Digitalisasi PT Maju Bersama', 850000000, 8500000, '2026-01-10', '2026-12-31', 'PP 22/2020: performance bond 10% nilai kontrak', 'expiring', 'Jatuh tempo 31 Des 2026 — cek perpanjangan H-30.'),
  ('EAR-2025-0199', 'insurance', 'EAR (Erection All Risks)', 'Asuransi Mitra Sejahtera (OJK)', 'Migrasi Cloud On-Premise', 600000000, 21000000, '2025-09-01', '2026-08-31', 'Klausul mesin & peralatan', 'expired', 'Perlu review perpanjangan sebelum fase 2.'),
  ('AP-2026-0077', 'bond', 'Advance Payment Bond', 'Bank Sejahtera', 'Digitalisasi PT Maju Bersama', 170000000, 1700000, '2026-02-01', '2027-01-31', 'Kontrak model PUPR: AP bond 10% termin awal', 'active', 'Termin 1 sudah dicairkan; bond aktif.'),
  ('TPL-2026-0310', 'insurance', 'Third Party Liability', 'Asuransi Jaya Pratama (OJK)', 'Smart Factory Phase 1', 500000000, 15000000, '2026-04-01', '2027-03-31', 'FIDIC Cl.18.2: TPL sesuai yurisdiksi', 'claimed', 'Klaim kerusakan mesin pihak ketiga sedang berjalan (CLM-2026-014).');

insert into public.claims
  (claim_number, project_name, kind, description, notice_date, delay_days, claimed_amount, approved_amount, status, due_date, notes)
values
  ('CLM-2026-014', 'Smart Factory Phase 1', 'quantum', 'Kerusakan mesin akibat instalasi keliru — klaim ke polis EAR/TPL pihak ketiga.', '2026-10-12', 0, 320000000, 0, 'negotiation', '2026-12-20', 'Loss adjuster dijadwalkan kunjungan 15 Des 2026.'),
  ('CLM-2026-011', 'Digitalisasi PT Maju Bersama', 'delay', 'Keterlambatan pengiriman server akibat change in law — notice FIDIC Cl.20.1 terkirim.', '2026-08-03', 47, 210000000, 0, 'analysis', '2026-12-31', 'Time Impact Analysis berjalan; data as-built lengkap.'),
  ('CLM-2026-009', 'Migrasi Cloud On-Premise', 'disruption', 'Loss of productivity akibat akses site dibatasi owner selama 6 minggu.', '2026-06-18', 0, 95000000, 72000000, 'settled', '2026-09-30', 'Disetujui potong 23% (bukti mitigasi lemah) — sudah ditagih.'),
  ('CLM-2026-015', 'Smart Factory Phase 1', 'delay', 'Antrean inspeksi pihak ketiga menunda commissioning.', '2026-11-20', 21, 64000000, 0, 'notice', '2027-01-15', 'Windows Analysis menyusul setelah data progres diterima.'),
  ('CLM-2025-088', 'PT Retail Jaya - Aplikasi Mobile Kasir', 'other', 'Sengketa lingkup modul laporan — mediasi internal.', '2025-11-05', 0, 45000000, 40000000, 'settled', '2025-12-20', 'Selesai via mediasi; kompensasi termin 4.');
