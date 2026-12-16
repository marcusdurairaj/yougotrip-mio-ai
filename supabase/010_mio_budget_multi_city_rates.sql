begin;
create table if not exists public.mio_budget_multi_city_rates (
 id uuid primary key default gen_random_uuid(),
 record jsonb not null check(jsonb_typeof(record)='object' and octet_length(record::text)<=24000),
 status text not null default 'draft' check(status in ('draft','approved','retired')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists mio_budget_multi_city_rates_status_idx on public.mio_budget_multi_city_rates(status,id);
alter table public.mio_budget_multi_city_rates enable row level security;
revoke all on public.mio_budget_multi_city_rates from public,anon,authenticated,service_role;
grant select,insert on public.mio_budget_multi_city_rates to service_role;
grant update(status,updated_at) on public.mio_budget_multi_city_rates to service_role;
notify pgrst,'reload schema';
commit;
