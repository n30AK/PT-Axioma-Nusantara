-- ============================================================
-- Enterprise form columns — semua modul SIGAP mendapat field
-- kelas Enterprise System Management (bukan form receh).
-- ============================================================

-- CRM: next action + industri (sales cycle management)
alter table public.crm_opportunities
  add column if not exists industry text,
  add column if not exists next_action text,
  add column if not exists next_action_date date,
  add column if not exists contract_type text check (contract_type in ('retainer','project','t_and_m','subscription')),
  add column if not exists probability_note text;

-- ERP PO: payment terms, tax, approval (procure-to-pay)
alter table public.erp_purchase_orders
  add column if not exists payment_terms text default 'Net 30'
    check (payment_terms in ('COD','Net 15','Net 30','Net 60','Net 90','CIA','EOM')),
  add column if not exists tax_rate numeric(5,2) not null default 11 check (tax_rate >= 0 and tax_rate <= 100),
  add column if not exists approved_by text,
  add column if not exists delivery_address text,
  add column if not exists warehouse text;
-- kolom turunan dihitung terpisah (butuh tax_rate sudah ada)
alter table public.erp_purchase_orders
  add column if not exists tax_amount numeric(16,2) generated always as (round(amount * tax_rate / 100, 2)) stored,
  add column if not exists total_amount numeric(16,2) generated always as (round(amount + round(amount * tax_rate / 100, 2), 2)) stored;

-- Inventory: supplier + lead time (MRP-lite)
alter table public.erp_inventory_items
  add column if not exists supplier text,
  add column if not exists lead_time_days integer not null default 7 check (lead_time_days >= 0),
  add column if not exists last_count_date date;

-- Employees: identitas enterprise (NPWP/BPJS/kontrak)
alter table public.employees
  add column if not exists npwp text,
  add column if not exists bpjs_health text,
  add column if not exists bpjs_employee text,
  add column if not exists contract_type text not null default 'pkwt'
    check (contract_type in ('pkwt','pkwtt','outsourcing','intern')),
  add column if not exists bank_name text,
  add column if not exists bank_account text,
  add column if not exists emergency_contact text;

-- Invoices: pajak + pembayaran (AR management)
alter table public.invoices
  add column if not exists currency text not null default 'IDR' check (currency in ('IDR','USD','SGD','EUR')),
  add column if not exists tax_rate numeric(5,2) not null default 11 check (tax_rate >= 0 and tax_rate <= 100),
  add column if not exists paid_amount numeric(16,2) not null default 0 check (paid_amount >= 0),
  add column if not exists payment_terms text default 'Net 30',
  add column if not exists project_ref text,
  add column if not exists po_reference text;

-- Engagements: masa berlaku + SOW (contract lifecycle)
alter table public.engagements
  add column if not exists start_date date,
  add column if not exists end_date date,
  add column if not exists payment_terms text default 'Termin 30-40-30',
  add column if not exists sow_reference text,
  add column if not exists penalty_clause text,
  add column if not exists manager text;

-- Projects: kode + manajer + progres (EVM-lite)
alter table public.projects
  add column if not exists project_code text,
  add column if not exists manager text,
  add column if not exists progress_pct integer not null default 0 check (progress_pct >= 0 and progress_pct <= 100),
  add column if not exists risk_level text not null default 'medium'
    check (risk_level in ('low','medium','high','critical')),
  add column if not exists methodology text not null default 'PMBOK';

-- Project tasks: prioritas + estimasi jam
alter table public.project_tasks
  add column if not exists priority text not null default 'medium'
    check (priority in ('low','medium','high','critical')),
  add column if not exists estimated_hours numeric(6,1) check (estimated_hours is null or estimated_hours >= 0),
  add column if not exists progress_pct integer not null default 0 check (progress_pct >= 0 and progress_pct <= 100);

-- Consultation requests: SLA + COI + penugasan (lead-to-contract)
alter table public.consultation_requests
  add column if not exists assigned_to text,
  add column if not exists priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  add column if not exists coi_checked boolean not null default false,
  add column if not exists coi_notes text,
  add column if not exists follow_up_date date,
  add column if not exists internal_notes text,
  add column if not exists estimated_value numeric(16,2) check (estimated_value is null or estimated_value >= 0);

-- Contact messages: kategori + respons (ticketing-lite)
alter table public.contact_messages
  add column if not exists category text not null default 'general'
    check (category in ('general','sales','support','billing','partnership')),
  add column if not exists priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  add column if not exists assigned_to text,
  add column if not exists response_notes text,
  add column if not exists responded_at timestamptz;

-- Services: deliverable + standar + durasi (SOW-ready)
alter table public.services
  add column if not exists duration_days integer check (duration_days is null or duration_days > 0),
  add column if not exists deliverables text,
  add column if not exists standard_refs text,
  add column if not exists fee_type text not null default 'fixed'
    check (fee_type in ('fixed','t_and_m','retainer','success'));

-- Insurance: broker + deductible
alter table public.insurance_bonds
  add column if not exists broker text,
  add column if not exists deductible numeric(16,2) not null default 0 check (deductible >= 0),
  add column if not exists sum_insured numeric(16,2) check (sum_insured is null or sum_insured >= 0);

-- Claims: FIDIC clause + metode kuantum
alter table public.claims
  add column if not exists fidic_clause text,
  add column if not exists quantum_method text
    check (quantum_method is null or quantum_method in ('actual_cost','total_cost','earned_value','milestone','lump_sum')),
  add column if not exists expert text,
  add column if not exists response_deadline date;

-- Legal: nilai kontrak + yurisdiksi + frekuensi review
alter table public.legal_documents
  add column if not exists contract_value numeric(16,2) check (contract_value is null or contract_value >= 0),
  add column if not exists jurisdiction text,
  add column if not exists review_cycle text check (review_cycle is null or review_cycle in ('monthly','quarterly','semi_annual','annual','on_event')),
  add column if not exists last_review_date date;

-- Tender: periode + dokumen + bid bond (procurement)
alter table public.tender_evaluations
  add column if not exists tender_period text,
  add column if not exists document_complete boolean not null default false,
  add column if not exists bid_bond boolean not null default false,
  add column if not exists price_validity_days integer check (price_validity_days is null or price_validity_days >= 0);

-- Academy: CPD + akreditasi + prasyarat
alter table public.academy_sessions
  add column if not exists cpd_points integer not null default 0 check (cpd_points >= 0),
  add column if not exists accreditation text,
  add column if not exists prerequisites text,
  add column if not exists valid_until date;

-- ESG: standar pelaporan + assurance
alter table public.esg_metrics
  add column if not exists reporting_standard text
    check (reporting_standard is null or reporting_standard in ('GRI','SASB','TCFD','ISSB','SDGs','CSRD')),
  add column if not exists assurance text
    check (assurance is null or assurance in ('none','internal','limited','reasonable')),
  add column if not exists baseline numeric(16,4),
  add column if not exists data_source text;

-- Accounting journal: cost center + mata uang + referensi
alter table public.acct_journal_entries
  add column if not exists reference text,
  add column if not exists currency text not null default 'IDR' check (currency in ('IDR','USD','SGD','EUR')),
  add column if not exists created_by text;
alter table public.acct_journal_lines
  add column if not exists cost_center text,
  add column if not exists tax_code text check (tax_code is null or tax_code in ('NPPN','PPN11','PPN12','EXEMPT','NONE'));

-- HRD payroll: metode bayar + rekening
alter table public.hrm_payroll
  add column if not exists payment_method text not null default 'transfer'
    check (payment_method in ('transfer','cash','e_wallet')),
  add column if not exists bank_account text;
