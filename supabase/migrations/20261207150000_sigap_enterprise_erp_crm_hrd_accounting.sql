-- ============================================================
-- SIGAP Enterprise Modules (standar internasional):
--   CRM pipeline, ERP procurement/inventory, HRD & Payroll,
--   Accounting double-entry (IFRS-conceptual / COA 1xxx-5xxx)
-- Migrasi dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

-- ---------- 1. CRM OPPORTUNITY PIPELINE (B2B sales lifecycle) ----------
create table public.crm_opportunities (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  contact_name text,
  email text,
  phone text,
  source text not null default 'inbound'
    check (source in ('inbound','referral','tender','outbound','partner','website')),
  stage text not null default 'lead'
    check (stage in ('lead','qualified','proposal','negotiation','won','lost')),
  value numeric(16,2) not null default 0 check (value >= 0),
  probability integer not null default 10 check (probability >= 0 and probability <= 100),
  expected_close date,
  owner text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_crm_stage on public.crm_opportunities(stage);
create index idx_crm_close on public.crm_opportunities(expected_close);
create trigger trg_crm_updated before update on public.crm_opportunities
  for each row execute function public.set_updated_at();
alter table public.crm_opportunities enable row level security;
create policy "crm_all_staff" on public.crm_opportunities
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 2. ERP: PURCHASE ORDER (procurement lifecycle, Incoterms 2020) ----------
create table public.erp_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  po_number text unique not null,
  supplier text not null,
  category text not null default 'general'
    check (category in ('general','equipment','software','services','logistics','construction')),
  incoterm text check (incoterm in ('EXW','FCA','CPT','CIP','DAP','DPU','DDP','FOB','CFR','CIF')),
  amount numeric(16,2) not null default 0 check (amount >= 0),
  currency text not null default 'IDR' check (currency in ('IDR','USD','SGD','EUR')),
  order_date date not null default current_date,
  expected_date date,
  status text not null default 'draft'
    check (status in ('draft','ordered','received','invoiced','cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_po_status on public.erp_purchase_orders(status);
create trigger trg_po_updated before update on public.erp_purchase_orders
  for each row execute function public.set_updated_at();
alter table public.erp_purchase_orders enable row level security;
create policy "po_all_staff" on public.erp_purchase_orders
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 3. ERP: INVENTORY / ASSET (reorder-point control) ----------
create table public.erp_inventory_items (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  category text not null default 'general',
  unit text not null default 'pcs',
  qty numeric(14,2) not null default 0 check (qty >= 0),
  reorder_level numeric(14,2) not null default 0 check (reorder_level >= 0),
  unit_cost numeric(16,2) not null default 0 check (unit_cost >= 0),
  location text,
  updated_at timestamptz not null default now()
);
create index idx_inv_cat on public.erp_inventory_items(category);
create trigger trg_inv_updated before update on public.erp_inventory_items
  for each row execute function public.set_updated_at();
alter table public.erp_inventory_items enable row level security;
create policy "inv_all_staff" on public.erp_inventory_items
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 4. HRD: ATTENDANCE (ISO 30414 workforce data) ----------
create table public.hrm_attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null,
  status text not null default 'present'
    check (status in ('present','absent','leave','remote','sick','overtime')),
  hours numeric(5,2) not null default 8 check (hours >= 0 and hours <= 24),
  notes text,
  created_at timestamptz not null default now(),
  unique (employee_id, work_date)
);
create index idx_att_date on public.hrm_attendance(work_date);
alter table public.hrm_attendance enable row level security;
create policy "att_all_staff" on public.hrm_attendance
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 5. HRD: PAYROLL RUN (gaji + allowance - deduction - BPJS - PPh 21) ----------
create table public.hrm_payroll (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  period text not null, -- YYYY-MM
  basic_salary numeric(16,2) not null default 0 check (basic_salary >= 0),
  allowances numeric(16,2) not null default 0 check (allowances >= 0),
  deductions numeric(16,2) not null default 0 check (deductions >= 0),
  overtime_pay numeric(16,2) not null default 0 check (overtime_pay >= 0),
  bpjs numeric(16,2) not null default 0 check (bpjs >= 0),
  pph21 numeric(16,2) not null default 0 check (pph21 >= 0),
  net_amount numeric(16,2) not null default 0 check (net_amount >= 0),
  status text not null default 'draft'
    check (status in ('draft','processed','paid')),
  paid_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, period)
);
create index idx_payroll_period on public.hrm_payroll(period);
create trigger trg_payroll_updated before update on public.hrm_payroll
  for each row execute function public.set_updated_at();
alter table public.hrm_payroll enable row level security;
create policy "payroll_all_staff" on public.hrm_payroll
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 6. ACCOUNTING: CHART OF ACCOUNTS (IFRS-conceptual, skema 1xxx–5xxx) ----------
create table public.acct_accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  type text not null check (type in ('asset','liability','equity','revenue','expense')),
  normal_balance text not null check (normal_balance in ('debit','credit')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index idx_coa_type on public.acct_accounts(type);
alter table public.acct_accounts enable row level security;
create policy "coa_all_staff" on public.acct_accounts
  for all using (public.is_staff()) with check (public.is_staff());

-- ---------- 7. ACCOUNTING: DOUBLE-ENTRY JOURNAL ----------
create table public.acct_journal_entries (
  id uuid primary key default gen_random_uuid(),
  entry_number text unique not null,
  entry_date date not null default current_date,
  memo text,
  source text not null default 'manual'
    check (source in ('manual','sales','purchase','payroll','cash','adjustment')),
  status text not null default 'draft' check (status in ('draft','posted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_je_status on public.acct_journal_entries(status);
create index idx_je_date on public.acct_journal_entries(entry_date);
create trigger trg_je_updated before update on public.acct_journal_entries
  for each row execute function public.set_updated_at();
alter table public.acct_journal_entries enable row level security;
create policy "je_all_staff" on public.acct_journal_entries
  for all using (public.is_staff()) with check (public.is_staff());

create table public.acct_journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.acct_journal_entries(id) on delete cascade,
  account_id uuid not null references public.acct_accounts(id),
  debit numeric(16,2) not null default 0 check (debit >= 0),
  credit numeric(16,2) not null default 0 check (credit >= 0),
  description text,
  check (debit > 0 or credit > 0)
);
create index idx_jl_entry on public.acct_journal_lines(entry_id);
create index idx_jl_account on public.acct_journal_lines(account_id);
alter table public.acct_journal_lines enable row level security;
create policy "jl_all_staff" on public.acct_journal_lines
  for all using (public.is_staff()) with check (public.is_staff());

-- ============================================================
-- SEED DEMO
-- ============================================================

-- CRM pipeline (stage: lead → qualified → proposal → negotiation → won/lost)
insert into public.crm_opportunities
  (company, contact_name, email, phone, source, stage, value, probability, expected_close, owner, notes)
values
  ('PT Cipta Sarana Infra', 'Budi Santoso', 'budi@ciptasarana.id', '+62 21 5551 2200', 'referral', 'negotiation', 1850000000, 70, '2026-12-20', 'Sarah', 'Tender advisory 3 paket — negosiasi fee turun ke 85%.'),
  ('PT Nusantara Energi Hijau', 'Rina Kusuma', 'rina@neh.co.id', '+62 21 5552 3300', 'tender', 'proposal', 2400000000, 50, '2027-01-15', 'Andi', 'Proposal S8+S10 forensic & risk — review legal diserahkan.'),
  ('PT Digital Prima Nusantara', 'Hendra Wijaya', 'hendra@dpn.id', '+62 21 5553 4400', 'website', 'qualified', 650000000, 35, '2027-01-05', 'Sarah', 'Konsultasi ISO 19650 CDE — qualified via form /konsultasi.'),
  ('PT Realty Mandiri Sejahtera', 'Dewi Anggraini', 'dewi@rms.id', '+62 21 5554 5500', 'outbound', 'lead', 320000000, 10, '2027-02-28', 'Bima', 'Outbound campaign kontrak konstruksi — belum meeting awal.'),
  ('PT Maritim Logistik Utama', 'Ahmad Fauzi', 'ahmad@mlu.co.id', '+62 21 5555 6600', 'partner', 'won', 1200000000, 100, '2026-11-30', 'Andi', 'Won: retainer claims advocacy 12 bulan — PO terbit.'),
  ('PT Karya Bangun Persada', 'Rudi Hartono', 'rudi@kbp.id', '+62 21 5556 7700', 'referral', 'lost', 480000000, 0, '2026-10-15', 'Bima', 'Lost ke kompetitor (fee 40% lebih murah) — nurture Q1 2027.');

-- ERP Purchase Orders (procurement lifecycle + Incoterms 2020)
insert into public.erp_purchase_orders
  (po_number, supplier, category, incoterm, amount, currency, order_date, expected_date, status, notes)
values
  ('PO-2026-0912', 'PT Sinar Teknik Mandiri', 'equipment', 'DAP', 425000000, 'IDR', '2026-11-02', '2026-12-15', 'ordered', 'Mobilisasi survey UAV — Incoterms DAP Jakarta, PDI buyer.'),
  ('PO-2026-0913', 'CloudAsia Pte. Ltd.', 'software', 'CIP', 185000000, 'IDR', '2026-11-10', '2026-12-01', 'received', 'Licence SIGAP workspace 25 seats — CIP Singapore.'),
  ('PO-2026-0914', 'PT Karya Logistik Cepat', 'logistics', null, 47500000, 'IDR', '2026-11-20', '2026-12-10', 'invoiced', 'Ekspedisi alat ukur 3 kota — invoice sudah diterima AP.'),
  ('PO-2026-0915', 'PT Mitra Konsultan Rakyat', 'services', null, 320000000, 'IDR', '2026-12-01', '2027-01-31', 'draft', 'Subkontrak peer review struktur — menunggu approval budget.'),
  ('PO-2026-0908', 'Global Equipment GmbH', 'equipment', 'FOB', 980000000, 'USD', '2026-09-15', '2026-11-01', 'cancelled', 'Dibatalkan: lead time 14 minggu tidak kompatibel jadwal proyek.');

-- ERP Inventory (reorder-point)
insert into public.erp_inventory_items
  (sku, name, category, unit, qty, reorder_level, unit_cost, location)
values
  ('EQ-DRN-001', 'Drone Survey DJI Matrice 350', 'equipment', 'unit', 2, 1, 185000000, 'Gudang Jakarta A-1'),
  ('EQ-TOT-014', 'Total Station Leica TS16', 'equipment', 'unit', 3, 2, 320000000, 'Gudang Jakarta A-2'),
  ('SV-LIC-025', 'SIGAP Workspace Licence', 'software', 'seat', 25, 5, 7400000, 'Cloud (entitlement)'),
  ('CS-PPE-101', 'Paket PPE Helm + Safety Shoe', 'safety', 'set', 8, 20, 850000, 'Gudang Cikarang B-3'),
  ('OF-A4-RM5', 'Kertas A4 80gr (rim)', 'office', 'rim', 42, 15, 52000, 'Gudang Jakarta C-1');

-- HRD Attendance (5 hari kerja, sebagian leave/sick/remote)
insert into public.hrm_attendance (employee_id, work_date, status, hours, notes)
select e.id, d::date,
  case
    when e.position like '%Konsultan%' and d = '2026-12-03' then 'remote'
    when e.department = 'Finance' and d = '2026-12-04' then 'leave'
    when d = '2026-12-02' and e.department = 'Operations' then 'sick'
    else 'present'
  end,
  case when d = '2026-12-05' and e.department = 'Operations' then 10 else 8 end,
  null
from public.employees e
cross join (values ('2026-12-01'),('2026-12-02'),('2026-12-03'),('2026-12-04'),('2026-12-05')) v(d)
where e.status = 'active';

-- HRD Payroll periode 2026-12 (net = basic + allowances + overtime - deductions - bpjs - pph21)
insert into public.hrm_payroll
  (employee_id, period, basic_salary, allowances, deductions, overtime_pay, bpjs, pph21, net_amount, status, paid_date, notes)
select
  e.id, '2026-12',
  e.salary,
  round(e.salary * 0.15),          -- allowances 15%
  500000,                          -- other deductions
  case when e.department = 'Operations' then 750000 else 0 end,
  round(e.salary * 0.03),          -- BPJS karyawan (JHT 2% + JP 1%)
  round(e.salary * 0.05),          -- PPh 21 (tarif efektif sederhana)
  e.salary + round(e.salary * 0.15) + case when e.department = 'Operations' then 750000 else 0 end
    - 500000 - round(e.salary * 0.03) - round(e.salary * 0.05),
  'processed', '2026-12-05', 'Payroll Des 2026 — komponen mengikuti struktur umum penggajian.'
from public.employees e
where e.status = 'active';

-- Chart of Accounts (skema digit: 1xxx aset, 2xxx kewajiban, 3xxx ekuitas, 4xxx pendapatan, 5xxx beban)
insert into public.acct_accounts (code, name, type, normal_balance) values
  ('1010', 'Kas', 'asset', 'debit'),
  ('1020', 'Bank', 'asset', 'debit'),
  ('1030', 'Piutang Usaha (AR)', 'asset', 'debit'),
  ('1100', 'Persediaan', 'asset', 'debit'),
  ('1500', 'Perangkat & Aset Tetap', 'asset', 'debit'),
  ('2010', 'Utang Usaha (AP)', 'liability', 'credit'),
  ('2020', 'Utang Gaji & Benefit', 'liability', 'credit'),
  ('2100', 'Utang Pajak (PPh/PPN)', 'liability', 'credit'),
  ('3010', 'Modal Disetor', 'equity', 'credit'),
  ('3020', 'Laba Ditahan', 'equity', 'credit'),
  ('4010', 'Pendapatan Jasa Konsultasi', 'revenue', 'credit'),
  ('4020', 'Pendapatan Lain-lain', 'revenue', 'credit'),
  ('5010', 'Beban Gaji & Benefit', 'expense', 'debit'),
  ('5020', 'Beban Sewa & Operasional', 'expense', 'debit'),
  ('5030', 'Beban Perangkat & Software', 'expense', 'debit'),
  ('5040', 'Beban Pajak & Retribusi', 'expense', 'debit');

-- Journal entries (double-entry, DR = CR)
insert into public.acct_journal_entries (entry_number, entry_date, memo, source, status) values
  ('JE-2026-12-001', '2026-12-01', 'Pendapatan jasa advisory termin 1 — PT Maritim Logistik Utama', 'sales', 'posted'),
  ('JE-2026-12-002', '2026-12-05', 'Penggajian periode 2026-12', 'payroll', 'posted'),
  ('JE-2026-12-003', '2026-12-06', 'Penerimaan pelanggan AR (termin 1)', 'cash', 'posted'),
  ('JE-2026-12-004', '2026-12-07', 'Pembelian lisensi software via PO-2026-0913', 'purchase', 'draft');

insert into public.acct_journal_lines (entry_id, account_id, debit, credit, description)
select je.id, a.id, l.debit, l.credit, l.description
from (values
  ('JE-2026-12-001','1030', 600000000, 0, 'AR termin 1'),
  ('JE-2026-12-001','4010', 0, 600000000, 'Pendapatan jasa'),
  ('JE-2026-12-002','5010', 425000000, 0, 'Beban gaji periode 12'),
  ('JE-2026-12-002','2020', 0, 315000000, 'Utang gaji (net payroll)'),
  ('JE-2026-12-002','2100', 0, 65000000, 'PPh 21 & BPJS payable'),
  ('JE-2026-12-002','1020', 0, 45000000, 'Koreksi bank fee payroll'),
  ('JE-2026-12-003','1020', 600000000, 0, 'Penerimaan transfer'),
  ('JE-2026-12-003','1030', 0, 600000000, 'Pelunasan AR'),
  ('JE-2026-12-004','5030', 185000000, 0, 'Beban lisensi (draft)'),
  ('JE-2026-12-004','2010', 0, 185000000, 'AP supplier (draft)')
) as l(entry_number, code, debit, credit, description)
join public.acct_journal_entries je on je.entry_number = l.entry_number
join public.acct_accounts a on a.code = l.code;
