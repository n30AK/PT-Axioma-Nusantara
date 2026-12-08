-- Paket Prioritas 3: Risk Register ISO 31000 + Cost Engineering/QS + Client Portal
-- 1. risk_register    — heatmap 4×5, inheren vs residual, KRK, treatment
-- 2. cost_items       — BOQ dengan amount generated (qty × harga satuan)
-- 3. cost_monthly     — data planned/actual bulanan untuk S-curve & cash flow
-- 4. portal_grants    — kode akses klien (SHA-256) + RPC portal_session()

-- ═════════════════════════════════════════════════════════════════════════════
-- 1) RISK REGISTER (ISO 31000)
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.risk_register (
  id uuid primary key default gen_random_uuid(),
  risk_number text not null unique,             -- RSK-YYYY-NNN
  title text not null,
  category text not null default 'operasional'
    check (category in ('operasional','keuangan','teknis','hukum','reputasi','lingkungan','pasar')),
  process_ref text,                             -- proses/sumber risiko
  description text,
  inherent_likelihood int not null check (inherent_likelihood between 1 and 5),
  inherent_impact int not null check (inherent_impact between 1 and 5),
  controls text,                                -- kontrol yang sudah ada
  residual_likelihood int check (residual_likelihood between 1 and 5),
  residual_impact int check (residual_impact between 1 and 5),
  treatment text not null default 'mitigate'
    check (treatment in ('avoid','mitigate','transfer','accept')),
  mitigation_plan text,
  risk_owner text,
  kri_name text,                                -- Key Risk Indicator
  kri_value text,
  kri_threshold text,                           -- ambang batas KRK
  status text not null default 'terbuka'
    check (status in ('terbuka','dalam_mitigasi','dipantau','ditutup')),
  review_date date,                             -- jadwal review berikutnya
  project_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ═════════════════════════════════════════════════════════════════════════════
-- 2) COST ENGINEERING / QS — BOQ
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.cost_items (
  id uuid primary key default gen_random_uuid(),
  project_code text not null,
  item_number text not null,                     -- 1.1, 1.2, … (per proyek)
  category text not null default 'Lainnya',
  description text not null,
  unit text,
  quantity numeric not null default 0 check (quantity >= 0),
  unit_price numeric not null default 0 check (unit_price >= 0),
  amount numeric not null generated always as (round(quantity * unit_price, 2)) stored,
  committed_cost numeric not null default 0,     -- kontrak/komitmen
  actual_cost numeric not null default 0,        -- realisasi
  eac numeric,                                  -- Estimate at Completion (forecast)
  status text not null default 'planned'
    check (status in ('planned','aktif','selesai')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_code, item_number)
);

-- ═════════════════════════════════════════════════════════════════════════════
-- 3) DATA BULANAN — S-curve & cash flow forecast
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.cost_monthly (
  id uuid primary key default gen_random_uuid(),
  project_code text not null,
  month date not null,                           -- tanggal-1 bulan terkait
  planned_value numeric not null default 0,
  actual_value numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_code, month)
);

-- ═════════════════════════════════════════════════════════════════════════════
-- 4) CLIENT PORTAL — kode akses klien (hash, bukan kode mentah)
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.portal_grants (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  project_code text not null,
  code_hash text not null unique,                -- sha256 hex dari kode
  expires_at date,
  revoked boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RPC: tukar kode akses → data portal (SECURITY DEFINER; klien tidak baca tabel langsung)
create or replace function public.portal_session(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text := encode(digest(p_code, 'sha256'), 'hex');
  g record;
  v_project jsonb;
begin
  select * into g from portal_grants
   where code_hash = v_hash
     and not revoked
     and (expires_at is null or expires_at >= current_date);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Kode akses tidak valid atau kedaluwarsa.');
  end if;

  select to_jsonb(p) into v_project from projects p where p.project_code = g.project_code;

  update portal_grants set last_used_at = now() where id = g.id;

  return jsonb_build_object(
    'ok', true,
    'client_name', g.client_name,
    'project_code', g.project_code,
    'project', v_project,
    'documents', (
      select coalesce(jsonb_agg(to_jsonb(d) order by d.updated_at desc), '[]'::jsonb)
      from cde_documents d
      where d.project_code = g.project_code
        and d.status in ('for_information','for_construction')
    )
  );
end;
$$;

-- ═════════════════════════════════════════════════════════════════════════════
-- RLS + trigger + index
-- ═════════════════════════════════════════════════════════════════════════════
alter table public.risk_register enable row level security;
alter table public.cost_items enable row level security;
alter table public.cost_monthly enable row level security;
alter table public.portal_grants enable row level security;

drop policy if exists "risk staff rw" on public.risk_register;
create policy "risk staff rw" on public.risk_register for all using (is_staff()) with check (is_staff());
drop policy if exists "cost staff rw" on public.cost_items;
create policy "cost staff rw" on public.cost_items for all using (is_staff()) with check (is_staff());
drop policy if exists "cost_monthly staff rw" on public.cost_monthly;
create policy "cost_monthly staff rw" on public.cost_monthly for all using (is_staff()) with check (is_staff());
drop policy if exists "portal_grants staff rw" on public.portal_grants;
create policy "portal_grants staff rw" on public.portal_grants for all using (is_staff()) with check (is_staff());

drop trigger if exists risk_register_updated_at on public.risk_register;
create trigger risk_register_updated_at before update on public.risk_register
  for each row execute function set_updated_at();
drop trigger if exists cost_items_updated_at on public.cost_items;
create trigger cost_items_updated_at before update on public.cost_items
  for each row execute function set_updated_at();
drop trigger if exists cost_monthly_updated_at on public.cost_monthly;
create trigger cost_monthly_updated_at before update on public.cost_monthly
  for each row execute function set_updated_at();
drop trigger if exists portal_grants_updated_at on public.portal_grants;
create trigger portal_grants_updated_at before update on public.portal_grants
  for each row execute function set_updated_at();

create index if not exists risk_register_status_idx on public.risk_register (status, category);
create index if not exists risk_register_project_idx on public.risk_register (project_code);
create index if not exists cost_items_project_idx on public.cost_items (project_code, category);
create index if not exists cost_monthly_project_idx on public.cost_monthly (project_code, month);
