-- Run only in mio-ai-dev. Additive, no modification of existing knowledge.
begin;
create table if not exists public.mio_package_versions (
  package_key text not null check (package_key ~ '^[a-z0-9][a-z0-9_-]{2,79}$'),
  version integer not null check (version > 0),
  status text not null check (status in ('published','retired')),
  package jsonb not null check (jsonb_typeof(package) = 'object'),
  sources jsonb not null check (jsonb_typeof(sources) = 'array'),
  created_at timestamptz not null default now(),
  primary key(package_key,version)
);
alter table public.mio_package_versions enable row level security;
revoke all on public.mio_package_versions from public, anon, authenticated, service_role;
grant select, insert on public.mio_package_versions to service_role;
-- security_invoker ensures access is checked against the underlying table.
create or replace view public.mio_package_current with (security_invoker=true) as
  select distinct on (package_key) package_key,version,status,package,sources,created_at
  from public.mio_package_versions order by package_key,version desc;
revoke all on public.mio_package_current from public, anon, authenticated, service_role;
grant select on public.mio_package_current to service_role;
notify pgrst, 'reload schema';
commit;
