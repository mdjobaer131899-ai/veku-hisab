-- ভেকুর হিসাব খাতা: Supabase database setup.
-- This is the same SQL that was applied to the live project. Run it in the
-- SQL editor of a fresh Supabase project to rebuild the database.

-- ===== core tables =====
create table public.app_owner (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.app_setup (
  id int primary key default 1 check (id = 1),
  code text not null
);
create table public.settings (
  id int primary key default 1 check (id = 1),
  vekus jsonb not null default '{"v1":{"name":"ভেকু ১"},"v2":{"name":"ভেকু ২"}}',
  owners jsonb not null default '[{"name":"মালিক ১","s1":20,"s2":20},{"name":"মালিক ২","s1":20,"s2":20},{"name":"মালিক ৩","s1":20,"s2":20},{"name":"মালিক ৪","s1":20,"s2":20},{"name":"মালিক ৫","s1":20,"s2":20}]',
  diesel_rate numeric not null default 0,
  shops text[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  phone text not null default '',
  rate_type text not null default 'hour' check (rate_type in ('hour','day','manual')),
  rate numeric not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  veku text not null check (veku in ('v1','v2')),
  date date not null,
  site text not null default '',
  hours numeric not null default 0,
  litres numeric not null default 0,
  fuel_cost numeric not null default 0,
  fuel_src text not null default '',
  fuel_pay text not null default '' check (fuel_pay in ('','cash','due')),
  deposit numeric not null default 0,
  driver_wage numeric not null default 0,
  driver_id uuid references public.drivers(id) on delete set null,
  remarks text not null default '',
  submission_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index entries_date_idx on public.entries(date);
create index entries_driver_idx on public.entries(driver_id);
create index entries_due_idx on public.entries(fuel_src) where fuel_pay = 'due';

create table public.repairs (
  id uuid primary key default gen_random_uuid(),
  veku text not null check (veku in ('v1','v2')),
  date date not null,
  kind text not null default 'মেরামত' check (kind in ('মেরামত','যন্ত্রাংশ','অন্যান্য')),
  description text not null default '',
  amount numeric not null default 0,
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index repairs_date_idx on public.repairs(date);

create table public.driver_payments (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.drivers(id) on delete cascade,
  date date not null,
  amount numeric not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index driver_payments_driver_idx on public.driver_payments(driver_id);

create table public.shop_payments (
  id uuid primary key default gen_random_uuid(),
  shop text not null,
  date date not null,
  amount numeric not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index shop_payments_shop_idx on public.shop_payments(shop);

-- ===== helper functions =====
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_owner where user_id = (select auth.uid()));
$$;

create or replace function public.my_driver_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.drivers where user_id = (select auth.uid()) limit 1;
$$;

create or replace function public.my_active_driver_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.drivers where user_id = (select auth.uid()) and active limit 1;
$$;

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null default public.my_active_driver_id() references public.drivers(id) on delete cascade,
  veku text not null check (veku in ('v1','v2')),
  date date not null,
  hours numeric not null default 0,
  litres numeric not null default 0,
  fuel_cost numeric not null default 0,
  fuel_src text not null default '',
  fuel_pay text not null default '' check (fuel_pay in ('','cash','due')),
  remarks text not null default '',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz
);
create index submissions_driver_idx on public.submissions(driver_id, created_at desc);
create index submissions_status_idx on public.submissions(status);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger entries_touch before update on public.entries for each row execute function public.touch_updated_at();
create trigger repairs_touch before update on public.repairs for each row execute function public.touch_updated_at();
create trigger submissions_touch before update on public.submissions for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ===== row level security =====
alter table public.app_owner enable row level security;
alter table public.app_setup enable row level security;
alter table public.settings enable row level security;
alter table public.drivers enable row level security;
alter table public.entries enable row level security;
alter table public.repairs enable row level security;
alter table public.driver_payments enable row level security;
alter table public.shop_payments enable row level security;
alter table public.submissions enable row level security;

create policy settings_owner on public.settings for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy entries_owner on public.entries for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy repairs_owner on public.repairs for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy shop_payments_owner on public.shop_payments for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

create policy drivers_owner on public.drivers for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy drivers_self_read on public.drivers for select to authenticated using (user_id = (select auth.uid()));

create policy driver_payments_owner on public.driver_payments for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy driver_payments_self_read on public.driver_payments for select to authenticated using (driver_id = (select public.my_driver_id()));

create policy submissions_owner on public.submissions for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy submissions_self_read on public.submissions for select to authenticated using (driver_id = (select public.my_driver_id()));
create policy submissions_self_insert on public.submissions for insert to authenticated
  with check (driver_id = (select public.my_active_driver_id()) and status = 'pending');
create policy submissions_self_update on public.submissions for update to authenticated
  using (driver_id = (select public.my_active_driver_id()) and status = 'pending')
  with check (driver_id = (select public.my_active_driver_id()) and status = 'pending');
create policy submissions_self_delete on public.submissions for delete to authenticated
  using (driver_id = (select public.my_active_driver_id()) and status = 'pending');

-- ===== RPCs =====
create or replace function public.has_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.app_owner);
$$;

create or replace function public.whoami() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'owner', exists (select 1 from public.app_owner where user_id = (select auth.uid())),
    'driver', (select to_jsonb(d) - 'user_id' from public.drivers d where d.user_id = (select auth.uid()) limit 1)
  );
$$;

create or replace function public.pub_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('vekus', s.vekus, 'shops', to_jsonb(s.shops)) from public.settings s where s.id = 1;
$$;

create or replace function public.driver_balances() returns table(driver_id uuid, earned numeric, paid numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select d.id,
      coalesce((select sum(e.driver_wage) from public.entries e where e.driver_id = d.id), 0),
      coalesce((select sum(p.amount) from public.driver_payments p where p.driver_id = d.id), 0)
    from public.drivers d;
end $$;

create or replace function public.shop_balances() returns table(shop text, due numeric, paid numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    with names as (
      select unnest(s.shops) as nm from public.settings s where s.id = 1
      union select e.fuel_src from public.entries e where e.fuel_pay = 'due' and e.fuel_src <> ''
      union select p.shop from public.shop_payments p
    )
    select n.nm,
      coalesce((select sum(e.fuel_cost) from public.entries e where e.fuel_pay = 'due' and e.fuel_src = n.nm), 0),
      coalesce((select sum(p.amount) from public.shop_payments p where p.shop = n.nm), 0)
    from names n where n.nm is not null and n.nm <> '';
end $$;

create or replace function public.driver_statement(p_driver uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() and (public.my_driver_id() is null or public.my_driver_id() <> p_driver) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'earn'::text as kind, e.id, e.date, e.veku, e.hours, e.driver_wage as amount, ''::text as note, e.created_at
        from public.entries e where e.driver_id = p_driver and e.driver_wage <> 0
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at
        from public.driver_payments p where p.driver_id = p_driver
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

create or replace function public.my_account() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d public.drivers;
begin
  select * into d from public.drivers where user_id = (select auth.uid()) limit 1;
  if not found then return null; end if;
  return jsonb_build_object(
    'driver', to_jsonb(d) - 'user_id',
    'earned', coalesce((select sum(e.driver_wage) from public.entries e where e.driver_id = d.id), 0),
    'paid', coalesce((select sum(p.amount) from public.driver_payments p where p.driver_id = d.id), 0),
    'statement', public.driver_statement(d.id)
  );
end $$;

create or replace function public.shop_statement(p_shop text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'due'::text as kind, e.id, e.date, e.veku, e.litres, e.fuel_cost as amount, ''::text as note, e.created_at
        from public.entries e where e.fuel_pay = 'due' and e.fuel_src = p_shop
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at
        from public.shop_payments p where p.shop = p_shop
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

create or replace function public.approve_submission(p_id uuid, p_entry jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.submissions; new_id uuid;
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.submissions where id = p_id for update;
  if not found then raise exception 'submission not found'; end if;
  insert into public.entries (veku, date, site, hours, litres, fuel_cost, fuel_src, fuel_pay, deposit, driver_wage, driver_id, remarks, submission_id)
  values (
    p_entry->>'veku', (p_entry->>'date')::date, coalesce(p_entry->>'site', ''),
    coalesce((p_entry->>'hours')::numeric, 0), coalesce((p_entry->>'litres')::numeric, 0),
    coalesce((p_entry->>'fuel_cost')::numeric, 0), coalesce(p_entry->>'fuel_src', ''), coalesce(p_entry->>'fuel_pay', ''),
    coalesce((p_entry->>'deposit')::numeric, 0), coalesce((p_entry->>'driver_wage')::numeric, 0),
    nullif(p_entry->>'driver_id', '')::uuid, coalesce(p_entry->>'remarks', ''), p_id)
  on conflict (submission_id) do update set
    veku = excluded.veku, date = excluded.date, site = excluded.site, hours = excluded.hours, litres = excluded.litres,
    fuel_cost = excluded.fuel_cost, fuel_src = excluded.fuel_src, fuel_pay = excluded.fuel_pay, deposit = excluded.deposit,
    driver_wage = excluded.driver_wage, driver_id = excluded.driver_id, remarks = excluded.remarks
  returning id into new_id;
  update public.submissions set status = 'approved', decided_at = now() where id = p_id;
  return new_id;
end $$;

-- ===== execute permissions =====
revoke execute on all functions in schema public from public, anon;
grant execute on function public.has_owner() to anon, authenticated;
grant execute on function public.is_owner(), public.my_driver_id(), public.my_active_driver_id(), public.whoami(), public.pub_info(),
  public.driver_balances(), public.shop_balances(), public.driver_statement(uuid), public.my_account(),
  public.shop_statement(text), public.approve_submission(uuid, jsonb) to authenticated;

-- ===== first-time setup code =====
-- The owner account is created from the website with this one-time code.
-- insert into public.app_setup (id, code) values (1, 'YOUR-CODE');

-- ===== sites (added later) =====
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  client text not null default '',
  phone text not null default '',
  address text not null default '',
  rate numeric not null default 0,
  status text not null default 'active' check (status in ('active','done')),
  notes text not null default '',
  created_at timestamptz not null default now()
);
alter table public.sites enable row level security;
create policy sites_owner on public.sites for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

alter table public.entries add column site_id uuid references public.sites(id) on delete set null;
create index entries_site_idx on public.entries(site_id);
alter table public.submissions add column site_id uuid references public.sites(id) on delete set null;
alter table public.submissions add column site_name text not null default '';

-- drivers see only the names of running sites
create or replace function public.pub_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'vekus', s.vekus,
    'shops', to_jsonb(s.shops),
    'sites', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name) from public.sites t where t.status = 'active'), '[]'::jsonb)
  ) from public.settings s where s.id = 1;
$$;

-- all-time totals per site
create or replace function public.site_summary() returns table(site_id uuid, hours_v1 numeric, hours_v2 numeric, deposit numeric, days bigint, first_date date, last_date date, n bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select e.site_id,
      coalesce(sum(e.hours) filter (where e.veku = 'v1'), 0),
      coalesce(sum(e.hours) filter (where e.veku = 'v2'), 0),
      coalesce(sum(e.deposit), 0),
      count(distinct e.date) filter (where e.hours > 0),
      min(e.date), max(e.date), count(*)
    from public.entries e where e.site_id is not null group by e.site_id;
end $$;

create or replace function public.approve_submission(p_id uuid, p_entry jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.submissions; new_id uuid;
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into s from public.submissions where id = p_id for update;
  if not found then raise exception 'submission not found'; end if;
  insert into public.entries (veku, date, site, site_id, hours, litres, fuel_cost, fuel_src, fuel_pay, deposit, driver_wage, driver_id, remarks, submission_id)
  values (
    p_entry->>'veku', (p_entry->>'date')::date, coalesce(p_entry->>'site', ''), nullif(p_entry->>'site_id', '')::uuid,
    coalesce((p_entry->>'hours')::numeric, 0), coalesce((p_entry->>'litres')::numeric, 0),
    coalesce((p_entry->>'fuel_cost')::numeric, 0), coalesce(p_entry->>'fuel_src', ''), coalesce(p_entry->>'fuel_pay', ''),
    coalesce((p_entry->>'deposit')::numeric, 0), coalesce((p_entry->>'driver_wage')::numeric, 0),
    nullif(p_entry->>'driver_id', '')::uuid, coalesce(p_entry->>'remarks', ''), p_id)
  on conflict (submission_id) do update set
    veku = excluded.veku, date = excluded.date, site = excluded.site, site_id = excluded.site_id, hours = excluded.hours, litres = excluded.litres,
    fuel_cost = excluded.fuel_cost, fuel_src = excluded.fuel_src, fuel_pay = excluded.fuel_pay, deposit = excluded.deposit,
    driver_wage = excluded.driver_wage, driver_id = excluded.driver_id, remarks = excluded.remarks
  returning id into new_id;
  update public.submissions set status = 'approved', decided_at = now() where id = p_id;
  return new_id;
end $$;

revoke execute on function public.site_summary() from public, anon;
grant execute on function public.site_summary() to authenticated;
revoke execute on function public.pub_info() from public, anon;
grant execute on function public.pub_info() to authenticated;

-- ===== driver total hours and default diesel rate (added later) =====
create or replace function public.my_account() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d public.drivers;
begin
  select * into d from public.drivers where user_id = (select auth.uid()) limit 1;
  if not found then return null; end if;
  return jsonb_build_object(
    'driver', to_jsonb(d) - 'user_id',
    'earned', coalesce((select sum(e.driver_wage) from public.entries e where e.driver_id = d.id), 0),
    'paid', coalesce((select sum(p.amount) from public.driver_payments p where p.driver_id = d.id), 0),
    'hours', coalesce((select sum(e.hours) from public.entries e where e.driver_id = d.id), 0),
    'statement', public.driver_statement(d.id)
  );
end $$;

create or replace function public.pub_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'vekus', s.vekus,
    'shops', to_jsonb(s.shops),
    'diesel_rate', s.diesel_rate,
    'sites', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name) from public.sites t where t.status = 'active'), '[]'::jsonb)
  ) from public.settings s where s.id = 1;
$$;
revoke execute on function public.pub_info(), public.my_account() from public, anon;
grant execute on function public.pub_info(), public.my_account() to authenticated;

-- ===== rates frozen per entry, contracts, discounts, site payments, owner money, cash book (added later) =====
alter table public.entries add column rate numeric not null default 0;   -- 0 = use the site's current rate
alter table public.sites add column bill_type text not null default 'hour' check (bill_type in ('hour','contract'));
alter table public.sites add column contract_amount numeric not null default 0;
alter table public.sites add column discount numeric not null default 0;
alter table public.settings add column season_start date;

create table public.site_payments (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  date date not null,
  amount numeric not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index site_payments_site_idx on public.site_payments(site_id);
create index site_payments_date_idx on public.site_payments(date);
alter table public.site_payments enable row level security;
create policy site_payments_owner on public.site_payments for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

create table public.owner_tx (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  date date not null,
  amount numeric not null check (amount > 0),
  kind text not null check (kind in ('take','give')),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index owner_tx_date_idx on public.owner_tx(date);
alter table public.owner_tx enable row level security;
create policy owner_tx_owner on public.owner_tx for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

create function public.site_totals() returns table(site_id uuid, hours_v1 numeric, hours_v2 numeric, deposit numeric, paid numeric, billed numeric, days bigint, first_date date, last_date date, n bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select s.id,
      coalesce(e.h1, 0), coalesce(e.h2, 0), coalesce(e.dep, 0), coalesce(p.amt, 0), coalesce(e.billed, 0),
      coalesce(e.days, 0), e.first_date, e.last_date, coalesce(e.n, 0) + coalesce(p.n, 0)
    from public.sites s
    left join (
      select x.site_id,
        sum(x.hours) filter (where x.veku = 'v1') as h1,
        sum(x.hours) filter (where x.veku = 'v2') as h2,
        sum(x.deposit) as dep,
        sum(x.hours * case when x.rate > 0 then x.rate else ss.rate end) as billed,
        count(distinct x.date) filter (where x.hours > 0) as days,
        min(x.date) as first_date, max(x.date) as last_date, count(*) as n
      from public.entries x join public.sites ss on ss.id = x.site_id group by x.site_id
    ) e on e.site_id = s.id
    left join (
      select y.site_id, sum(y.amount) as amt, count(*) as n from public.site_payments y group by y.site_id
    ) p on p.site_id = s.id;
end $$;

-- approve_submission now also stores the rate (see the live definition)

create function public.cash_part(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'site_in', coalesce((select sum(deposit) from public.entries where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
             + coalesce((select sum(amount) from public.site_payments where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'owner_give', coalesce((select sum(amount) from public.owner_tx where kind = 'give' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'diesel_cash', coalesce((select sum(fuel_cost) from public.entries where fuel_pay = 'cash' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'shop_paid', coalesce((select sum(amount) from public.shop_payments where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'driver_paid', coalesce((select sum(amount) from public.driver_payments where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'repairs', coalesce((select sum(amount) from public.repairs where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'owner_take', coalesce((select sum(amount) from public.owner_tx where kind = 'take' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
  );
$$;
create function public.cash_book(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object('all', public.cash_part(null, null), 'period', public.cash_part(p_from, p_to));
end $$;
revoke execute on function public.site_totals(), public.cash_part(date, date), public.cash_book(date, date) from public, anon;
revoke execute on function public.cash_part(date, date) from authenticated;
grant execute on function public.site_totals(), public.cash_book(date, date) to authenticated;

-- ===== hours and wage per driver, grouped by the per-hour rate each day was paid at (added later) =====
create or replace function public.driver_work() returns table(driver_id uuid, per_hour numeric, hours numeric, amount numeric, n integer)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid;
begin
  if public.is_owner() then
    me := null;
  else
    me := public.my_driver_id();
    if me is null then raise exception 'not allowed' using errcode = '42501'; end if;
  end if;
  return query
    select e.driver_id,
      case when e.hours > 0 then round(e.driver_wage / e.hours, 2) end,
      coalesce(sum(e.hours), 0), coalesce(sum(e.driver_wage), 0), count(*)::int
    from public.entries e
    where e.driver_id is not null and (me is null or e.driver_id = me)
    group by 1, 2;
end $$;
revoke execute on function public.driver_work() from public, anon;
grant execute on function public.driver_work() to authenticated;
-- ===== a site can pay the excavators' bills directly (expenses, driver pay, diesel shop); counts as money received from that site (added later) =====
alter table public.repairs add column if not exists paid_site_id uuid references public.sites(id);
alter table public.driver_payments add column if not exists paid_site_id uuid references public.sites(id);
alter table public.shop_payments add column if not exists paid_site_id uuid references public.sites(id);
create index if not exists repairs_paid_site_idx on public.repairs(paid_site_id) where paid_site_id is not null;
create index if not exists driver_payments_paid_site_idx on public.driver_payments(paid_site_id) where paid_site_id is not null;
create index if not exists shop_payments_paid_site_idx on public.shop_payments(paid_site_id) where paid_site_id is not null;

-- site "paid" now also counts what the site paid on the excavators' behalf
create or replace function public.site_totals() returns table(site_id uuid, hours_v1 numeric, hours_v2 numeric, deposit numeric, paid numeric, billed numeric, days bigint, first_date date, last_date date, n bigint)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select s.id,
      coalesce(e.h1, 0), coalesce(e.h2, 0), coalesce(e.dep, 0), coalesce(p.amt, 0), coalesce(e.billed, 0),
      coalesce(e.days, 0), e.first_date, e.last_date, coalesce(e.n, 0) + coalesce(p.n, 0)
    from public.sites s
    left join (
      select x.site_id,
        sum(x.hours) filter (where x.veku = 'v1') as h1,
        sum(x.hours) filter (where x.veku = 'v2') as h2,
        sum(x.deposit) as dep,
        sum(x.hours * case when x.rate > 0 then x.rate else ss.rate end) as billed,
        count(distinct x.date) filter (where x.hours > 0) as days,
        min(x.date) as first_date, max(x.date) as last_date, count(*) as n
      from public.entries x join public.sites ss on ss.id = x.site_id group by x.site_id
    ) e on e.site_id = s.id
    left join (
      select z.sid as site_id, sum(z.amount) as amt, count(*) as n from (
        select y.site_id as sid, y.amount from public.site_payments y
        union all select r.paid_site_id, r.amount from public.repairs r where r.paid_site_id is not null
        union all select d.paid_site_id, d.amount from public.driver_payments d where d.paid_site_id is not null
        union all select h.paid_site_id, h.amount from public.shop_payments h where h.paid_site_id is not null
      ) z group by z.sid
    ) p on p.site_id = s.id;
end $$;

-- money a site paid directly never reached the cash box: leave it out of cash out, report it separately
create or replace function public.cash_part(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'site_in', coalesce((select sum(deposit) from public.entries where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
             + coalesce((select sum(amount) from public.site_payments where (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'owner_give', coalesce((select sum(amount) from public.owner_tx where kind = 'give' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'diesel_cash', coalesce((select sum(fuel_cost) from public.entries where fuel_pay = 'cash' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'shop_paid', coalesce((select sum(amount) from public.shop_payments where paid_site_id is null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'driver_paid', coalesce((select sum(amount) from public.driver_payments where paid_site_id is null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'repairs', coalesce((select sum(amount) from public.repairs where paid_site_id is null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'owner_take', coalesce((select sum(amount) from public.owner_tx where kind = 'take' and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0),
    'site_direct', coalesce((select sum(amount) from public.shop_payments where paid_site_id is not null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
             + coalesce((select sum(amount) from public.driver_payments where paid_site_id is not null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
             + coalesce((select sum(amount) from public.repairs where paid_site_id is not null and (p_from is null or date >= p_from) and (p_to is null or date <= p_to)), 0)
  );
$$;

-- statements now say which site each day's work was at, and which site paid
create or replace function public.driver_statement(p_driver uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() and (public.my_driver_id() is null or public.my_driver_id() <> p_driver) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'earn'::text as kind, e.id, e.date, e.veku, e.hours, e.driver_wage as amount, ''::text as note, e.created_at,
          coalesce(ws.name, e.site, '') as site, ''::text as payer
        from public.entries e left join public.sites ws on ws.id = e.site_id
        where e.driver_id = p_driver and e.driver_wage <> 0
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at,
          ''::text, coalesce(ps.name, '')
        from public.driver_payments p left join public.sites ps on ps.id = p.paid_site_id
        where p.driver_id = p_driver
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

create or replace function public.shop_statement(p_shop text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'due'::text as kind, e.id, e.date, e.veku, e.litres, e.fuel_cost as amount, ''::text as note, e.created_at, ''::text as payer
        from public.entries e where e.fuel_pay = 'due' and e.fuel_src = p_shop
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at, coalesce(ps.name, '')
        from public.shop_payments p left join public.sites ps on ps.id = p.paid_site_id
        where p.shop = p_shop
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

-- per site: each driver's hours and wage there, and what the site paid on the excavators' behalf
create or replace function public.site_breakdown() returns table(kind text, site_id uuid, ref text, hours numeric, amount numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select 'work'::text, e.site_id, e.driver_id::text, coalesce(sum(e.hours), 0), coalesce(sum(e.driver_wage), 0)
      from public.entries e where e.site_id is not null and e.driver_id is not null group by e.site_id, e.driver_id
    union all
    select 'driver'::text, p.paid_site_id, p.driver_id::text, null::numeric, sum(p.amount)
      from public.driver_payments p where p.paid_site_id is not null group by p.paid_site_id, p.driver_id
    union all
    select 'repair'::text, r.paid_site_id, r.veku, null::numeric, sum(r.amount)
      from public.repairs r where r.paid_site_id is not null group by r.paid_site_id, r.veku
    union all
    select 'shop'::text, h.paid_site_id, h.shop, null::numeric, sum(h.amount)
      from public.shop_payments h where h.paid_site_id is not null group by h.paid_site_id, h.shop;
end $$;
revoke execute on function public.site_breakdown() from public, anon;
grant execute on function public.site_breakdown() to authenticated;
-- which site's account a payment to a driver is booked against
-- (separate from paid_site_id, which says a site handed the money over itself)
alter table public.driver_payments add column if not exists site_id uuid references public.sites(id) on delete set null;
create index if not exists driver_payments_site_idx on public.driver_payments(site_id) where site_id is not null;

-- statements: paid rows now carry the site whose account they are booked to,
-- and both site ids, so an edit keeps them
create or replace function public.driver_statement(p_driver uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() and (public.my_driver_id() is null or public.my_driver_id() <> p_driver) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'earn'::text as kind, e.id, e.date, e.veku, e.hours, e.driver_wage as amount, ''::text as note, e.created_at,
          coalesce(ws.name, e.site, '') as site, ''::text as payer, e.site_id, null::uuid as paid_site_id
        from public.entries e left join public.sites ws on ws.id = e.site_id
        where e.driver_id = p_driver and e.driver_wage <> 0
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at,
          coalesce(acc.name, ''), coalesce(ps.name, ''), p.site_id, p.paid_site_id
        from public.driver_payments p
          left join public.sites ps on ps.id = p.paid_site_id
          left join public.sites acc on acc.id = p.site_id
        where p.driver_id = p_driver
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

-- which site's diesel a shop payment settles; a label only.
-- The site already gave that money as the day's জমা, so it must not count against the site a second time.
alter table public.shop_payments add column if not exists for_site_id uuid references public.sites(id) on delete set null;
update public.shop_payments set for_site_id = paid_site_id, paid_site_id = null where paid_site_id is not null;

create or replace function public.shop_statement(p_shop text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb;
begin
  if not public.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.date desc, x.created_at desc), '[]'::jsonb) into v from (
    select * from (
      select 'due'::text as kind, e.id, e.date, e.veku, e.litres, e.fuel_cost as amount, ''::text as note, e.created_at,
          ''::text as payer, coalesce(ws.name, e.site, '') as site, e.site_id as for_site_id, null::uuid as paid_site_id
        from public.entries e left join public.sites ws on ws.id = e.site_id
        where e.fuel_pay = 'due' and e.fuel_src = p_shop
      union all
      select 'paid'::text, p.id, p.date, null::text, null::numeric, p.amount, p.note, p.created_at,
          coalesce(ps.name, ''), coalesce(fs.name, ''), p.for_site_id, p.paid_site_id
        from public.shop_payments p
          left join public.sites ps on ps.id = p.paid_site_id
          left join public.sites fs on fs.id = p.for_site_id
        where p.shop = p_shop
    ) u order by u.date desc, u.created_at desc limit 300
  ) x;
  return v;
end $$;

-- a site's money reaches the account only as জমা; drivers are always paid out of that money in hand
update public.driver_payments set paid_site_id = null where paid_site_id is not null;
-- ===== driver's own page: hours, wage, money taken and balance for every site separately (added later) =====
create or replace function public.my_account() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare d public.drivers;
begin
  select * into d from public.drivers where user_id = (select auth.uid()) limit 1;
  if not found then return null; end if;
  return jsonb_build_object(
    'driver', to_jsonb(d) - 'user_id',
    'earned', coalesce((select sum(e.driver_wage) from public.entries e where e.driver_id = d.id), 0),
    'paid', coalesce((select sum(p.amount) from public.driver_payments p where p.driver_id = d.id), 0),
    'hours', coalesce((select sum(e.hours) from public.entries e where e.driver_id = d.id), 0),
    'by_site', coalesce((
      select jsonb_agg(jsonb_build_object('site_id', x.site_id, 'site', coalesce(x.name, ''), 'hours', x.hours, 'earned', x.earned, 'paid', x.paid)
                       order by x.last_date desc nulls last)
      from (
        select k.site_id, s.name, sum(k.hours) as hours, sum(k.earned) as earned, sum(k.paid) as paid, max(k.dt) as last_date
        from (
          select e.site_id, coalesce(e.hours, 0) as hours, coalesce(e.driver_wage, 0) as earned, 0::numeric as paid, e.date as dt
            from public.entries e where e.driver_id = d.id
          union all
          select p.site_id, 0::numeric, 0::numeric, coalesce(p.amount, 0), p.date
            from public.driver_payments p where p.driver_id = d.id
        ) k left join public.sites s on s.id = k.site_id
        group by k.site_id, s.name
      ) x
    ), '[]'::jsonb),
    'statement', public.driver_statement(d.id)
  );
end $$;
