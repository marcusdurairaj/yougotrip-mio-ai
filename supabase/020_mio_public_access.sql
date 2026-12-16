begin;
-- Migration 019 must already be applied. Existing quotas are retained.
create or replace function public.mio_take_pilot_quota(p_scope text)
returns boolean language plpgsql set search_path=pg_catalog,public as $$
declare
 t double precision:=extract(epoch from clock_timestamp());
 m bigint:=floor(t/60);
 d bigint:=floor(t/86400);
 minute_cap integer;
 day_cap integer;
 allowed boolean;
begin
 -- Fixed conservative shared pilot ceilings, not user-supplied.
 case p_scope
 when 'admission' then minute_cap:=12; day_cap:=200;
 when 'chat' then minute_cap:=30; day_cap:=300;
 when 'reset' then minute_cap:=12; day_cap:=100;
 when 'catalogue' then minute_cap:=30; day_cap:=300;
 when 'intent' then minute_cap:=20; day_cap:=200;
 when 'otp' then minute_cap:=15; day_cap:=150;
 when 'image' then minute_cap:=6; day_cap:=60;
 when 'image-cache' then minute_cap:=30; day_cap:=300;
 when 'sightseeing' then minute_cap:=8; day_cap:=80;
 when 'admin' then minute_cap:=15; day_cap:=200;
 else return false;
 end case;
 insert into public.mio_pilot_quota as q(scope,minute_bucket,minute_count,day_bucket,day_count)
 values(p_scope,m,1,d,1)
 on conflict(scope) do update set
 minute_bucket=excluded.minute_bucket,
 minute_count=case when q.minute_bucket=excluded.minute_bucket then q.minute_count+1 else 1 end,
 day_bucket=excluded.day_bucket,
 day_count=case when q.day_bucket=excluded.day_bucket then q.day_count+1 else 1 end
 where q.minute_bucket<=excluded.minute_bucket and q.day_bucket<=excluded.day_bucket
 and (q.minute_bucket<excluded.minute_bucket or q.minute_count<minute_cap)
 and (q.day_bucket<excluded.day_bucket or q.day_count<day_cap)
 returning true into allowed;
 return coalesce(allowed,false);
end;
$$;
revoke all on function public.mio_take_pilot_quota(text) from public,anon,authenticated,service_role;
grant execute on function public.mio_take_pilot_quota(text) to service_role;

create table if not exists public.mio_public_visitors (
 id text primary key check(id ~ '^[a-f0-9]{64}$'),
 challenge_hash text unique not null check(challenge_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null,
 counters jsonb not null default '{}'::jsonb
);
alter table public.mio_public_visitors enable row level security;
revoke all on public.mio_public_visitors from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.mio_public_visitors to service_role;
create or replace function public.mio_claim_public_entry(p_id text,p_challenge text,p_exp bigint)
returns boolean language plpgsql set search_path=pg_catalog,public as $$
declare inserted text;
begin
 if p_id is null or p_challenge is null or p_exp is null or
 p_id !~ '^[a-f0-9]{64}$' or p_challenge !~ '^[a-f0-9]{64}$' or
 to_timestamp(p_exp)<=clock_timestamp() or to_timestamp(p_exp)>clock_timestamp()+interval '8 hours 1 minute' then return false; end if;
 delete from public.mio_public_visitors where expires_at<clock_timestamp()-interval '1 day';
 insert into public.mio_public_visitors(id,challenge_hash,expires_at)
 values(p_id,p_challenge,to_timestamp(p_exp)) on conflict do nothing returning id into inserted;
 return inserted is not null;
end; $$;
create or replace function public.mio_take_public_quota(p_id text,p_scope text)
returns boolean language plpgsql set search_path=pg_catalog,public as $$
declare
 t bigint:=floor(extract(epoch from clock_timestamp())/60);
 mcap int; lifetimecap int; old jsonb; c jsonb; mc int; lc int;
begin
 case p_scope
 when 'chat' then mcap:=6; lifetimecap:=60;
 when 'reset' then mcap:=2; lifetimecap:=8;
 when 'catalogue' then mcap:=8; lifetimecap:=50;
 when 'intent' then mcap:=5; lifetimecap:=30;
 when 'otp' then mcap:=4; lifetimecap:=20;
 when 'image' then mcap:=2; lifetimecap:=12;
 when 'image-cache' then mcap:=8; lifetimecap:=80;
 when 'sightseeing' then mcap:=3; lifetimecap:=20;
 else return false;
 end case;
 select counters into old from public.mio_public_visitors where id=p_id and expires_at>clock_timestamp() for update;
 if not found then return false; end if;
 c:=coalesce(old->p_scope,'{}'::jsonb);
 mc:=case when (c->>'m')::bigint=t then coalesce((c->>'mc')::int,0) else 0 end;
 lc:=coalesce((c->>'lc')::int,0);
 if mc>=mcap or lc>=lifetimecap then return false; end if;
 update public.mio_public_visitors set counters=jsonb_set(old,array[p_scope],jsonb_build_object('m',t,'mc',mc+1,'lc',lc+1),true) where id=p_id;
 return true;
end; $$;
revoke all on function public.mio_claim_public_entry(text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.mio_claim_public_entry(text,text,bigint) to service_role;
revoke all on function public.mio_take_public_quota(text,text) from public,anon,authenticated,service_role;
grant execute on function public.mio_take_public_quota(text,text) to service_role;
notify pgrst,'reload schema';
commit;
