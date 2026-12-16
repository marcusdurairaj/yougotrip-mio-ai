-- Additive migration; existing images and quotas are preserved.
begin;
create table if not exists public.mio_visual_aliases (
 alias_key text primary key check(alias_key ~ '^[a-f0-9]{64}$'),
 target_key text not null references public.mio_visual_images(cache_key) on delete cascade,
 created_at timestamptz not null default now(),
 check(alias_key <> target_key)
);
create index if not exists mio_visual_aliases_target_idx on public.mio_visual_aliases(target_key);
alter table public.mio_visual_aliases enable row level security;
revoke all on public.mio_visual_aliases from public,anon,authenticated,service_role;
grant select,insert on public.mio_visual_aliases to service_role;
notify pgrst,'reload schema';
commit;
