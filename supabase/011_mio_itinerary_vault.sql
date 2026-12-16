begin;
create table if not exists public.mio_itinerary_vault (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.mio_sessions(id) on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=262144),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours')
);
create index if not exists mio_itinerary_vault_session_idx on public.mio_itinerary_vault(session_id,created_at);
alter table public.mio_itinerary_vault enable row level security;
revoke all on public.mio_itinerary_vault from public, anon, authenticated, service_role;
grant select,insert,delete on public.mio_itinerary_vault to service_role;
notify pgrst,'reload schema';
commit;
