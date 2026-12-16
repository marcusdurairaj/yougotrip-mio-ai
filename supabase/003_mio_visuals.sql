-- Additive migration for mio-ai-dev. Run as project owner.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('mio-visuals','mio-visuals',false,8388608,array['image/webp'])
on conflict (id) do update set public=false,file_size_limit=8388608,allowed_mime_types=array['image/webp'];
-- Explicit restrictive policy protects against existing broad permissive policies.
drop policy if exists mio_visuals_private on storage.objects;
create policy mio_visuals_private on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'mio-visuals') with check (bucket_id <> 'mio-visuals');
create table if not exists public.mio_visual_images (
  cache_key text primary key check(cache_key ~ '^[a-f0-9]{64}$'),
  model text not null, quality text not null check(quality in ('low','medium','high')),
  kind text not null check(kind in ('cover','day')), month integer not null check(month between 0 and 12),
  status text not null check(status in ('generating','ready','failed')),
  lease_token uuid not null, lease_until timestamptz not null,
  object_path text, byte_size integer check(byte_size between 12 and 8388608),
  reuse_count bigint not null default 0, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check(status <> 'ready' or (object_path is not null and byte_size is not null))
);
create table if not exists public.mio_visual_daily_usage (
  usage_date date primary key, attempts integer not null check(attempts >= 0)
);
alter table public.mio_visual_images enable row level security;
alter table public.mio_visual_daily_usage enable row level security;
revoke all on public.mio_visual_images,public.mio_visual_daily_usage from public,anon,authenticated,service_role;
grant select,insert,update on public.mio_visual_images,public.mio_visual_daily_usage to service_role;
-- Serialize short reservation transactions (not image generation) to enforce global quota.
create or replace function public.mio_visual_claim(p_key text,p_model text,p_quality text,p_kind text,p_month integer,p_limit integer,p_token uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.mio_visual_images%rowtype; d date; n integer; t timestamptz;
begin
 if p_limit is null or p_limit not between 1 and 200 or p_token is null then raise exception 'invalid visual claim'; end if;
 perform pg_catalog.pg_advisory_xact_lock(72873173);
 t := pg_catalog.clock_timestamp(); d := (t at time zone 'UTC')::date;
 select * into r from public.mio_visual_images where cache_key=p_key;
 if found then
   if r.status='ready' then return jsonb_build_object('state','ready','path',r.object_path); end if;
   if r.status='generating' and r.lease_until>t then return jsonb_build_object('state','busy'); end if;
 end if;
 insert into public.mio_visual_daily_usage(usage_date,attempts) values(d,0) on conflict do nothing;
 select attempts into n from public.mio_visual_daily_usage where usage_date=d;
 if n>=p_limit then return jsonb_build_object('state','limit'); end if;
 update public.mio_visual_daily_usage set attempts=attempts+1 where usage_date=d;
 insert into public.mio_visual_images(cache_key,model,quality,kind,month,status,lease_token,lease_until)
 values(p_key,p_model,p_quality,p_kind,p_month,'generating',p_token,t+interval '5 minutes')
 on conflict(cache_key) do update set status='generating',lease_token=p_token,lease_until=t+interval '5 minutes',object_path=null,byte_size=null,updated_at=t;
 return jsonb_build_object('state','claimed');
end $$;
create or replace function public.mio_visual_finish(p_key text,p_token uuid,p_size integer)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.mio_visual_images set status='ready',object_path=p_key||'/'||p_token::text||'.webp',byte_size=p_size,updated_at=pg_catalog.clock_timestamp()
 where cache_key=p_key and lease_token=p_token and status='generating' and lease_until>pg_catalog.clock_timestamp();
 return found;
end $$;
create or replace function public.mio_visual_fail(p_key text,p_token uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.mio_visual_images set status='failed',updated_at=pg_catalog.clock_timestamp()
 where cache_key=p_key and lease_token=p_token and status='generating';
 return found;
end $$;
create or replace function public.mio_visual_reuse(p_key text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.mio_visual_images set reuse_count=reuse_count+1 where cache_key=p_key and status='ready';
 return found;
end $$;
revoke all on function public.mio_visual_claim(text,text,text,text,integer,integer,uuid), public.mio_visual_finish(text,uuid,integer), public.mio_visual_fail(text,uuid), public.mio_visual_reuse(text) from public,anon,authenticated,service_role;
grant execute on function public.mio_visual_claim(text,text,text,text,integer,integer,uuid), public.mio_visual_finish(text,uuid,integer), public.mio_visual_fail(text,uuid), public.mio_visual_reuse(text) to service_role;
notify pgrst,'reload schema';
commit;
