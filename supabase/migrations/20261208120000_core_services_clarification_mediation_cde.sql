-- ============================================================
-- PAKET INTI LAYANAN AXIOMA (Doc 01 §5 + Doc 03 SOP-002/003/004)
-- S1 Klarifikasi/RFI · S2 Mediasi & Dispute Avoidance · S3 CDE
-- ============================================================

-- ---------- S1: Register Klarifikasi / RFI (SOP-003) ----------
-- State machine: diajukan → diterima → dalam_klarifikasi →
--                menunggu_persetujuan → disetujui / ditolak / ditangguhkan
create table if not exists public.clarification_rfis (
  id uuid primary key default gen_random_uuid(),
  rfi_number text not null unique,
  project_name text not null,
  submitted_by_party text not null
    check (submitted_by_party in ('owner','kontraktor','konsultan','pihak_lain')),
  submitter_name text,
  subject text not null,
  question text not null,
  contract_ref text,               -- pasal / syarat umum-khusus terkait
  attachments_note text,           -- daftar lampiran (dokumen, gambar, spek)
  status text not null default 'diajukan'
    check (status in ('diajukan','diterima','dalam_klarifikasi',
                      'menunggu_persetujuan','disetujui','ditolak','ditangguhkan')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  assigned_to text,
  submitted_date date not null default current_date,
  received_date date,              -- verifikasi formal (SLA ≤1 hari kerja)
  response_date date,              -- respons pertama ke pengaju
  due_date date,                   -- tenggat usulan
  completed_date date,
  analysis text,                   -- analisis: kontrak, spek, gambar, BA sebelumnya
  naskah text,                     -- naskah klarifikasi (peer review)
  peer_reviewed boolean not null default false,
  approved_by text,                -- Manajer Delivery
  resolution text,                 -- ringkasan hasil / berita acara
  ba_number text,                  -- nomor Berita Acara Klarifikasi
  rejection_reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.clarification_rfis enable row level security;
create policy "rfi_all_staff" on public.clarification_rfis
  for all using (public.is_staff()) with check (public.is_staff());
create trigger rfi_updated_at before update on public.clarification_rfis
  for each row execute function public.set_updated_at();

-- ---------- S2: Register Mediasi & Dispute Avoidance (SOP-004) ----------
-- Pasal 88 UU 2/2017: musyawarah → mediasi → konsiliasi → arbitrase
create table if not exists public.mediation_cases (
  id uuid primary key default gen_random_uuid(),
  case_number text not null unique,
  project_name text not null,
  claimant_party text not null,    -- pihak penggugat / pemohon
  respondent_party text not null,  -- pihak tergugah / tergugat
  dispute_type text not null
    check (dispute_type in ('termin','klaim','keterlambatan','lingkup','ganti_rugi','lainnya')),
  description text,
  claim_value numeric(16,2) check (claim_value is null or claim_value >= 0),
  stage text not null default 'pra_mediasi'
    check (stage in ('pra_mediasi','penyampaian_posisi','sesi_1','sesi_2','sesi_lanjutan','closing')),
  mediator text,
  mediator_coi_checked boolean not null default false,   -- wajib sebelum sesi
  agreement_letter_date date,      -- Surat Persetujuan Mediasi ditandatangani
  session_date date,
  deadline_date date,              -- SLA: perkara standar ≤30 hari kerja
  confidentiality boolean not null default true,
  outcome text check (outcome is null or outcome in
    ('tercapai','belum_tercapai','berlanjut','dieksekusi')),
  peace_agreement_ref text,        -- Perjanjian Perdamaian / Notulen
  escalation text check (escalation is null or escalation in
    ('mediasi_lanjutan','konsiliasi','dispute_board','arbitrase','pengadilan')),
  status text not null default 'open' check (status in ('open','closed')),
  closed_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.mediation_cases enable row level security;
create policy "med_all_staff" on public.mediation_cases
  for all using (public.is_staff()) with check (public.is_staff());
create trigger med_updated_at before update on public.mediation_cases
  for each row execute function public.set_updated_at();

-- ---------- S3: CDE — Common Data Environment (SOP-002, ISO 19650) ----------
-- Penomoran [KODE-PROYEK]-[TIPE]-[NNN]-R[rev]; versi lama TIDAK dihapus →
-- ditandai superseded + tautan supersedes_id (audit trail).
create table if not exists public.cde_documents (
  id uuid primary key default gen_random_uuid(),
  project_code text not null,                 -- KODE-PROYEK, mis. CGK-CLF
  doc_type text not null,                     -- TIPE: CLF, SPK, RAB, GAM, LSP, BA...
  doc_seq integer not null default 1,         -- NNN per (project, type)
  revision integer not null default 0,        -- R0, R1, ...
  doc_number text not null unique,            -- [KODE]-[TIPE]-[NNN]-R[rev]
  title text not null,
  status text not null default 'wip'
    check (status in ('wip','for_review','for_information','for_construction','superseded')),
  classification text not null default 'internal'
    check (classification in ('public','internal','confidential','restricted')),
  prepared_by text,
  reviewed_by text,
  file_url text,
  supersedes_id uuid references public.cde_documents(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_code, doc_type, doc_seq, revision)
);
alter table public.cde_documents enable row level security;
create policy "cde_all_staff" on public.cde_documents
  for all using (public.is_staff()) with check (public.is_staff());
create trigger cde_updated_at before update on public.cde_documents
  for each row execute function public.set_updated_at();

-- Index untuk daftar & aging
create index if not exists idx_rfi_status on public.clarification_rfis(status, due_date);
create index if not exists idx_med_status on public.mediation_cases(status, deadline_date);
create index if not exists idx_cde_project on public.cde_documents(project_code, doc_type, doc_seq);
