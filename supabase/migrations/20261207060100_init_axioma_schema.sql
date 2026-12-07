-- ============================================================
-- PT Axioma Nusantara - Initial Schema (Dokumen 06)
-- Company profile + advisory services + ERP dashboard
-- Migrasi ini sudah dijalankan di Supabase nnrsplorcunglmqormdd
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Helper: updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================
-- PROFILES (linked to auth.users)
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  avatar_url text,
  role text not null default 'customer' check (role in ('admin','staff','customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.get_user_role()
returns text language sql security definer stable as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select coalesce(public.get_user_role() = 'admin', false)
$$;

create or replace function public.is_staff()
returns boolean language sql security definer stable as $$
  select coalesce(public.get_user_role() in ('admin','staff'), false)
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
    case when new.email = 'admin@axioma.co.id' then 'admin' else 'customer' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- ORDERS (nantinya menjadi engagements pada migrasi rework)
-- ============================================================
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  shipping_address text,
  status text not null default 'pending'
    check (status in ('pending','paid','shipped','delivered','cancelled')),
  total_amount numeric(14,2) not null default 0 check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_orders_customer on public.orders(customer_id);
create index idx_orders_status on public.orders(status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid,
  product_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(14,2) not null default 0 check (unit_price >= 0),
  subtotal numeric(14,2) not null default 0 check (subtotal >= 0),
  created_at timestamptz not null default now()
);
create index idx_order_items_order on public.order_items(order_id);

-- ============================================================
-- EMPLOYEES (tim ahli)
-- ============================================================
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text unique,
  phone text,
  position text not null default 'Staff',
  department text not null default 'General',
  salary numeric(14,2) not null default 0 check (salary >= 0),
  hire_date date,
  status text not null default 'active' check (status in ('active','on_leave','terminated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_employees_dept on public.employees(department);

-- ============================================================
-- PROJECTS + TASKS
-- ============================================================
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  client_name text,
  status text not null default 'planning'
    check (status in ('planning','active','on_hold','completed')),
  start_date date,
  end_date date,
  budget numeric(14,2) not null default 0 check (budget >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_projects_status on public.projects(status);

create table public.project_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  description text,
  assignee_id uuid references public.employees(id) on delete set null,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_tasks_project on public.project_tasks(project_id);

-- ============================================================
-- INVOICES
-- ============================================================
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text unique not null,
  client_name text not null,
  amount numeric(14,2) not null default 0 check (amount >= 0),
  status text not null default 'draft' check (status in ('draft','sent','paid','overdue')),
  issued_date date not null default current_date,
  due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_invoices_status on public.invoices(status);

-- ============================================================
-- CONTACT MESSAGES
-- ============================================================
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- updated_at triggers
-- ============================================================
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger trg_orders_updated before update on public.orders
  for each row execute function public.set_updated_at();
create trigger trg_employees_updated before update on public.employees
  for each row execute function public.set_updated_at();
create trigger trg_projects_updated before update on public.projects
  for each row execute function public.set_updated_at();
create trigger trg_tasks_updated before update on public.project_tasks
  for each row execute function public.set_updated_at();
create trigger trg_invoices_updated before update on public.invoices
  for each row execute function public.set_updated_at();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.employees enable row level security;
alter table public.projects enable row level security;
alter table public.project_tasks enable row level security;
alter table public.invoices enable row level security;
alter table public.contact_messages enable row level security;

create policy "profiles_select_own_or_staff" on public.profiles
  for select using (auth.uid() = id or public.is_staff());
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "orders_select_own_or_staff" on public.orders
  for select using (auth.uid() = customer_id or public.is_staff());
create policy "orders_insert_authenticated" on public.orders
  for insert with check (auth.uid() = customer_id or public.is_staff());
create policy "orders_update_staff" on public.orders
  for update using (public.is_staff()) with check (public.is_staff());
create policy "orders_delete_staff" on public.orders
  for delete using (public.is_staff());

create policy "order_items_select_own_or_staff" on public.order_items
  for select using (
    public.is_staff() or exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.customer_id = auth.uid()
    )
  );
create policy "order_items_insert_own_or_staff" on public.order_items
  for insert with check (
    public.is_staff() or exists (
      select 1 from public.orders o where o.id = order_items.order_id and o.customer_id = auth.uid()
    )
  );
create policy "order_items_update_staff" on public.order_items
  for update using (public.is_staff()) with check (public.is_staff());
create policy "order_items_delete_staff" on public.order_items
  for delete using (public.is_staff());

create policy "employees_all_staff" on public.employees
  for all using (public.is_staff()) with check (public.is_staff());
create policy "projects_all_staff" on public.projects
  for all using (public.is_staff()) with check (public.is_staff());
create policy "tasks_all_staff" on public.project_tasks
  for all using (public.is_staff()) with check (public.is_staff());
create policy "invoices_all_staff" on public.invoices
  for all using (public.is_staff()) with check (public.is_staff());

create policy "contact_insert_public" on public.contact_messages
  for insert with check (true);
create policy "contact_select_staff" on public.contact_messages
  for select using (public.is_staff());
create policy "contact_update_staff" on public.contact_messages
  for update using (public.is_staff()) with check (public.is_staff());
create policy "contact_delete_staff" on public.contact_messages
  for delete using (public.is_staff());

-- ============================================================
-- SEED DATA
-- ============================================================
insert into public.employees (full_name, email, position, department, salary, hire_date, status) values
  ('Andi Pratama', 'andi.pratama@axioma.co.id', 'Chief Technology Officer', 'Executive', 85000000, '2021-01-15', 'active'),
  ('Budi Santoso', 'budi.santoso@axioma.co.id', 'Senior Software Engineer', 'Engineering', 32000000, '2021-06-01', 'active'),
  ('Citra Lestari', 'citra.lestari@axioma.co.id', 'Product Manager', 'Product', 28000000, '2022-02-10', 'active'),
  ('Dewi Anggraini', 'dewi.anggraini@axioma.co.id', 'UI/UX Designer', 'Design', 22000000, '2022-08-22', 'active'),
  ('Eko Wijaya', 'eko.wijaya@axioma.co.id', 'DevOps Engineer', 'Engineering', 27000000, '2023-01-09', 'active'),
  ('Fitri Rahmawati', 'fitri.rahmawati@axioma.co.id', 'HR Manager', 'Human Resources', 24000000, '2021-11-03', 'active'),
  ('Gilang Ramadhan', 'gilang.ramadhan@axioma.co.id', 'Sales Executive', 'Sales', 15000000, '2023-05-17', 'active'),
  ('Hana Putri', 'hana.putri@axioma.co.id', 'Finance Staff', 'Finance', 14000000, '2024-02-05', 'on_leave');

insert into public.projects (name, description, client_name, status, start_date, end_date, budget) values
  ('Digitalisasi PT Maju Bersama', 'Implementasi ERP dan HRIS untuk 500 karyawan', 'PT Maju Bersama', 'active', '2026-01-05', '2026-09-30', 850000000),
  ('Smart Factory Phase 1', 'Pemasangan IoT gateway dan sensor di 3 lini produksi', 'PT Nusantara Steel', 'active', '2026-03-02', '2026-11-30', 1200000000),
  ('Website Company Profile Redesign', 'Redesign website dan platform digital perusahaan', 'Internal', 'planning', '2026-12-01', '2027-02-28', 150000000),
  ('Migrasi Cloud On-Premise', 'Migrasi infrastruktur on-premise ke cloud hybrid', 'PT Bank Sejahtera', 'on_hold', '2025-09-01', '2026-06-30', 600000000),
  ('Aplikasi Mobile Kasir', 'Aplikasi POS mobile untuk retail chain 50 outlet', 'PT Retail Jaya', 'completed', '2025-03-01', '2025-10-31', 450000000);

insert into public.invoices (invoice_number, client_name, amount, status, issued_date, due_date, notes) values
  ('INV-2026-001', 'PT Maju Bersama', 212500000, 'paid', '2026-02-01', '2026-03-01', 'Termin 1 implementasi ERP'),
  ('INV-2026-002', 'PT Nusantara Steel', 300000000, 'sent', '2026-04-15', '2026-05-15', 'Pembayaran IoT gateway batch 1'),
  ('INV-2026-003', 'PT Bank Sejahtera', 150000000, 'overdue', '2026-03-10', '2026-04-10', 'Termin 2 migrasi cloud'),
  ('INV-2026-004', 'PT Retail Jaya', 112500000, 'paid', '2026-01-20', '2026-02-20', 'Pelunasan aplikasi POS'),
  ('INV-2026-005', 'PT Maju Bersama', 212500000, 'draft', '2026-12-01', '2026-12-31', 'Termin 2 implementasi ERP');

insert into public.contact_messages (name, email, subject, message) values
  ('Rina Amelia', 'rina@perusahaan.co.id', 'Penawaran ERP', 'Halo, kami tertarik dengan solusi ERP Axioma untuk perusahaan kami. Bisakah jadwalkan demo?'),
  ('Joko Prasetyo', 'joko@factory.co.id', 'IoT Smart Factory', 'Kami ingin konsultasi tentang implementasi IoT di pabrik kami.');
