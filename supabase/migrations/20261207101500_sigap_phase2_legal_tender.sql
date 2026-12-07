-- ============================================================
-- SIGAP Fase 2 bagian B (Dokumen 06 §7.4):
-- Legal Document Registry (S7) + Tender Evaluation Workspace (S12)
-- Migrasi ini sudah dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

-- ---------- 1. LEGAL DOCUMENT REGISTRY ----------
create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  doc_number text unique not null,
  title text not null,
  doc_type text not null check (doc_type in ('contract','addendum','loi','mou','nda','opinion','other')),
  project_name text,
  counterparty text,
  governing_law text,
  hierarchy_rank integer not null default 1 check (hierarchy_rank between 1 and 10),
  effective_date date,
  expiry_date date,
  status text not null default 'draft' check (status in ('draft','review','executed','superseded','expired')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_legal_type on public.legal_documents(doc_type);
create index idx_legal_status on public.legal_documents(status);

create trigger trg_legal_updated before update on public.legal_documents
  for each row execute function public.set_updated_at();

alter table public.legal_documents enable row level security;
create policy "legal_all_staff" on public.legal_documents
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 2. TENDER EVALUATION WORKSPACE ----------
create table public.tender_evaluations (
  id uuid primary key default gen_random_uuid(),
  tender_number text unique not null,
  tender_name text not null,
  procuring_party text not null,
  method text not null default 'tender' check (method in ('tender','penunjukan langsung','pra-kualifikasi')),
  bid_budget numeric(16,2) not null default 0 check (bid_budget >= 0),
  evaluator_name text not null,
  coi_declared boolean not null default false,
  coi_notes text,
  technical_score numeric(5,2) not null default 0 check (technical_score between 0 and 100),
  price_score numeric(5,2) not null default 0 check (price_score between 0 and 100),
  total_score numeric(5,2) not null default 0 check (total_score between 0 and 100),
  recommendation text check (recommendation in ('qualified','disqualified','pending')),
  red_flags text,
  status text not null default 'open' check (status in ('open','evaluating','finalized')),
  evaluation_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tender_status on public.tender_evaluations(status);

create trigger trg_tender_updated before update on public.tender_evaluations
  for each row execute function public.set_updated_at();

alter table public.tender_evaluations enable row level security;
create policy "tender_all_staff" on public.tender_evaluations
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 3. SEED DEMO ----------
insert into public.legal_documents
  (doc_number, title, doc_type, project_name, counterparty, governing_law, hierarchy_rank, effective_date, status, notes)
values
  ('LD-2026-001', 'Kontrak EPC - Smart Factory Phase 1', 'contract', 'Smart Factory Phase 1', 'PT Nusantara Steel', 'UU No. 2/2017 jo. Kontrak Model PUPR', 1, '2026-03-02', 'executed', '8 dokumen wajib PP 22/2020 lengkap; FIDIC Yellow diadaptasi.'),
  ('LD-2026-002', 'Addendum 1 - Perubahan Lingkup Modul Laporan', 'addendum', 'Digitalisasi PT Maju Bersama', 'PT Maju Bersama', 'UU No. 2/2017', 2, '2026-06-15', 'executed', 'Kompensasi +Rp 85 Jt, jadwal +30 hari (Cl.13.3).'),
  ('LD-2026-003', 'Legal Opinion - Jaminan Bank Garansi BG-2026-0442', 'opinion', 'Digitalisasi PT Maju Bersama', 'Kantor Advokat Mitra (Of Counsel)', 'UU No. 7/1992 perbankan', 1, '2026-02-10', 'review', 'Draf oleh AXIOMA Legal Desk, finalisasi oleh advokat partner.'),
  ('LD-2026-004', 'MoU - Kerja Sama Advisory Bankability', 'mou', 'LTA Pilot Bank Mitra', 'Bank Mitra Nusantara', 'UU No. 13/2003', 3, '2026-11-01', 'executed', 'Pilot LTA 90 hari untuk sindikasi jalan tol.'),
  ('LD-2025-019', 'NDA Tripartit - Konsorsium Retail', 'nda', 'PT Retail Jaya', 'Konsorsium Retail Jaya', 'UU No. 30/1999', 4, '2025-03-01', 'expired', 'Berakhir 12 bulan setelah serah terima.'),
  ('LD-2026-005', 'Kontrak Sewa CDE Enterprise', 'contract', 'Internal - SIGAP', 'Vendor SaaS Mitra', 'UU No. 27/2022 (PDP)', 2, '2026-12-01', 'draft', 'Menunggu review klausul DPO & sub-processor.');

insert into public.tender_evaluations
  (tender_number, tender_name, procuring_party, method, bid_budget, evaluator_name, coi_declared, coi_notes, technical_score, price_score, total_score, recommendation, red_flags, status, evaluation_date, notes)
values
  ('TND-2026-041', 'Pengadaan Sistem ERP Terpadu', 'PT Maju Bersama', 'tender', 950000000, 'Citra Lestari', true, 'Tidak ada hubungan dengan peserta; deklarasi ditandatangani.', 88.50, 82.00, 85.25, 'qualified', null, 'finalized', '2026-10-08', 'Pemenang: vendor dengan skor tertinggi; harga 4% di bawah HPS.'),
  ('TND-2026-044', 'Kontraktor Pelaksana Fase 2', 'PT Nusantara Steel', 'tender', 2400000000, 'Andi Pratama', true, 'Evaluator independen; COI check bersih.', 79.00, 91.50, 85.25, 'qualified', 'Dua peserta harga identik sampai digit ke-5 — indikasi koordinasi harga.', 'evaluating', '2026-11-19', 'Red flag dilaporkan ke komite; analisis satuan menyusul (S12 anti-suap).'),
  ('TND-2026-045', 'Jasa Konsultasi Studi Kelayakan', 'Pemerintah Kabupaten X', 'pra-kualifikasi', 320000000, 'Budi Santoso', true, 'Pernyataan independensi sesuai PP 16/2018 tenaga ahli.', 92.00, 75.00, 83.50, 'qualified', null, 'evaluating', '2026-12-02', 'Eval teknis & harga terpisah sesuai ketentuan pengadaan pemerintah.'),
  ('TND-2026-046', 'Supply & Instalasi IoT Gateway', 'PT Nusantara Steel', 'penunjukan langsung', 480000000, 'Eko Wijaya', false, 'COI belum dideklarasikan — evaluator wajib isi sebelum skor final.', 0, 0, 0, 'pending', 'Belum ada deklarasi COI; jangan lanjutkan penilaian.', 'open', null, 'Workspace terkunci sampai coi_declared = true.'),
  ('TND-2025-088', 'Renovasi Kantor Pusat', 'PT Retail Jaya', 'tender', 150000000, 'Fitri Rahmawati', true, 'Bersih.', 70.00, 88.00, 79.00, 'disqualified', 'Dokumen pengalaman proyek tidak sah (fake reference).', 'finalized', '2025-11-25', 'Diskualifikasi; laporan disampaikan ke pemilik tender.');
