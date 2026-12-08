-- Polish lintas modul: AUDIT TRAIL + RBAC MULTI-PERAN
-- 1. audit_log   — log siapa ubah apa (immutable: tanpa policy update/delete)
-- 2. access_roles + my_role() — RBAC: admin/hr/finance/legal/compliance/qs/staff
-- 3. Pengetatan RLS pada tabel divisi sensitif (seed admin dulu!)

-- ═════════════════════════════════════════════════════════════════════════════
-- 1) AUDIT TRAIL
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor text,                                    -- email pelaku (dari JWT)
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  table_name text not null,
  record_id text,
  snapshot jsonb,                                -- isi baris saat perubahan
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);
create index if not exists audit_log_table_idx on public.audit_log (table_name, created_at desc);

alter table public.audit_log enable row level security;
drop policy if exists "audit staff read" on public.audit_log;
create policy "audit staff read" on public.audit_log for select using (is_staff());
drop policy if exists "audit staff insert" on public.audit_log;
create policy "audit staff insert" on public.audit_log for insert with check (is_staff());
-- tidak ada policy UPDATE/DELETE → log immutable

create or replace function public.fn_audit_log()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor text;
  v_id text;
  v_snap jsonb;
begin
  begin
    v_actor := coalesce(auth.jwt() ->> 'email', current_user);
  exception when others then
    v_actor := current_user;
  end;

  if TG_OP = 'INSERT' or TG_OP = 'UPDATE' then
    v_id := to_jsonb(NEW) ->> 'id';
    v_snap := to_jsonb(NEW);
  else
    v_id := to_jsonb(OLD) ->> 'id';
    v_snap := to_jsonb(OLD);
  end if;

  insert into public.audit_log (actor, action, table_name, record_id, snapshot)
  values (v_actor, TG_OP, TG_TABLE_NAME, v_id, v_snap);
  return coalesce(NEW, OLD);
end;
$$;

-- pasang trigger di tabel inti
do $$
declare t text;
begin
  foreach t in array array[
    'clarification_rfis','mediation_cases','cde_documents','coi_declarations',
    'whistleblower_reports','compliance_obligations','risk_register','cost_items',
    'employees','legal_documents','invoices','hrm_payroll'
  ] loop
    execute format('drop trigger if exists audit_%I on public.%I', t, t);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute function fn_audit_log()', t, t);
  end loop;
end $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- 2) RBAC — access_roles + my_role()
-- ═════════════════════════════════════════════════════════════════════════════
create table if not exists public.access_roles (
  email text primary key,
  role text not null default 'staff'
    check (role in ('admin','hr','finance','legal','compliance','qs','staff')),
  updated_at timestamptz not null default now()
);

alter table public.access_roles enable row level security;
drop policy if exists "access_roles staff read" on public.access_roles;
create policy "access_roles staff read" on public.access_roles for select using (is_staff());
drop policy if exists "access_roles admin rw" on public.access_roles;
create policy "access_roles admin rw" on public.access_roles
  for all using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

drop trigger if exists access_roles_updated_at on public.access_roles;
create trigger access_roles_updated_at before update on public.access_roles
  for each row execute function set_updated_at();

create or replace function public.my_role()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text;
  v_role text;
begin
  begin
    v_email := auth.jwt() ->> 'email';
  exception when others then
    return 'staff';
  end;
  if v_email is null then
    return 'staff';
  end if;
  select role into v_role from access_roles where email = v_email;
  return coalesce(v_role, 'staff');
end;
$$;

-- seed: admin demo dapat akses penuh (SEBELUM policy ketat diaktifkan)
insert into public.access_roles (email, role)
values ('admin@axioma.co.id', 'admin')
on conflict (email) do nothing;

-- ═════════════════════════════════════════════════════════════════════════════
-- 3) PENGETATAN RLS TABEL DIVISI
--    Hapus semua policy lama di tabel terpilih, pasang policy per-peran.
-- ═════════════════════════════════════════════════════════════════════════════
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in (
        'employees','hrm_attendance','hrm_payroll',
        'acct_accounts','acct_journal_entries','acct_journal_lines','invoices',
        'legal_documents','whistleblower_reports',
        'cost_items','cost_monthly'
      )
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- HR divisi
create policy "hr only" on public.employees for all
  using (public.my_role() in ('admin','hr')) with check (public.my_role() in ('admin','hr'));
create policy "hr only" on public.hrm_attendance for all
  using (public.my_role() in ('admin','hr')) with check (public.my_role() in ('admin','hr'));
create policy "hr only" on public.hrm_payroll for all
  using (public.my_role() in ('admin','hr')) with check (public.my_role() in ('admin','hr'));

-- Finance divisi
create policy "finance only" on public.acct_accounts for all
  using (public.my_role() in ('admin','finance')) with check (public.my_role() in ('admin','finance'));
create policy "finance only" on public.acct_journal_entries for all
  using (public.my_role() in ('admin','finance')) with check (public.my_role() in ('admin','finance'));
create policy "finance only" on public.acct_journal_lines for all
  using (public.my_role() in ('admin','finance')) with check (public.my_role() in ('admin','finance'));
create policy "finance only" on public.invoices for all
  using (public.my_role() in ('admin','finance')) with check (public.my_role() in ('admin','finance'));

-- Legal divisi
create policy "legal only" on public.legal_documents for all
  using (public.my_role() in ('admin','legal')) with check (public.my_role() in ('admin','legal'));

-- Compliance (kanal pengaduan hanya panitia)
create policy "compliance only" on public.whistleblower_reports for all
  using (public.my_role() in ('admin','compliance')) with check (public.my_role() in ('admin','compliance'));

-- Cost/QS
create policy "finance qs only" on public.cost_items for all
  using (public.my_role() in ('admin','finance','qs')) with check (public.my_role() in ('admin','finance','qs'));
create policy "finance qs only" on public.cost_monthly for all
  using (public.my_role() in ('admin','finance','qs')) with check (public.my_role() in ('admin','finance','qs'));
