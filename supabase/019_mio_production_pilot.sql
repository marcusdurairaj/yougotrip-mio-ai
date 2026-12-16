begin;
-- Fixed-size, database-backed global counters; independent of browser/session resets.
create table if not exists public.mio_pilot_quota (
 scope text primary key,
 minute_bucket bigint not null,
 minute_count integer not null check(minute_count>=0),
 day_bucket bigint not null,
 day_count integer not null check(day_count>=0)
);
alter table public.mio_pilot_quota enable row level security;
revoke all on public.mio_pilot_quota from public,anon,authenticated,service_role;
grant select,insert,update on public.mio_pilot_quota to service_role;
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
notify pgrst,'reload schema';
commit;
