begin;
create table if not exists public.mio_otp_challenges (
 id uuid primary key,
 itinerary_id uuid not null references public.mio_itinerary_vault(id) on delete cascade,
 session_id uuid not null references public.mio_sessions(id) on delete cascade,
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 code_mac text not null check(code_mac ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '5 minutes',
 status text not null default 'pending' check(status in ('pending','sent','failed','superseded','used','exhausted')),
 attempts integer not null default 0 check(attempts between 0 and 5)
);
create index if not exists mio_otp_phone_time on public.mio_otp_challenges(phone,created_at);
create index if not exists mio_otp_session_time on public.mio_otp_challenges(session_id,created_at);
create index if not exists mio_otp_time on public.mio_otp_challenges(created_at);
create table if not exists public.mio_verified_enquiries (
 itinerary_id uuid primary key references public.mio_itinerary_vault(id) on delete cascade,
 session_id uuid not null references public.mio_sessions(id) on delete cascade,
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 verified_at timestamptz not null default now(),
 purpose text not null default 'itinerary_access',
 marketing_consent boolean not null default false check(marketing_consent=false)
);
alter table public.mio_otp_challenges enable row level security;
alter table public.mio_verified_enquiries enable row level security;
revoke all on public.mio_otp_challenges,public.mio_verified_enquiries from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.mio_otp_challenges to service_role;
grant select,insert,delete on public.mio_verified_enquiries to service_role;
-- Serialize reservations across instances; count even failed sends to limit provider spend.
create or replace function public.mio_reserve_otp(p_id uuid,p_plan uuid,p_session uuid,p_phone text,p_mac text)
returns text language plpgsql set search_path=pg_catalog,public as $$
begin
 perform pg_advisory_xact_lock(8111,1);
 if not exists(select 1 from public.mio_itinerary_vault where id=p_plan and session_id=p_session and expires_at>now()+interval '5 minutes') then return 'missing'; end if;
 if exists(select 1 from public.mio_verified_enquiries where itinerary_id=p_plan and session_id=p_session) then return 'verified'; end if;
 if exists(select 1 from public.mio_otp_challenges where (phone=p_phone or session_id=p_session) and created_at>now()-interval '60 seconds')
 or (select count(*) from public.mio_otp_challenges where phone=p_phone and created_at>now()-interval '1 hour')>=3
 or (select count(*) from public.mio_otp_challenges where session_id=p_session and created_at>now()-interval '1 hour')>=5
 or (select count(*) from public.mio_otp_challenges where created_at>now()-interval '1 minute')>=20
 or (select count(*) from public.mio_otp_challenges where created_at>now()-interval '24 hours')>=100 then return 'limited'; end if;
 update public.mio_otp_challenges set status='superseded' where itinerary_id=p_plan and session_id=p_session and status in ('pending','sent');
 insert into public.mio_otp_challenges(id,itinerary_id,session_id,phone,code_mac) values(p_id,p_plan,p_session,p_phone,p_mac);
 return 'reserved';
end; $$;
create or replace function public.mio_verify_otp(p_id uuid,p_plan uuid,p_session uuid,p_mac text)
returns jsonb language plpgsql set search_path=pg_catalog,public as $$
declare c public.mio_otp_challenges%rowtype; v public.mio_itinerary_vault%rowtype;
begin
 perform pg_advisory_xact_lock(8111,1);
 select * into c from public.mio_otp_challenges where id=p_id and itinerary_id=p_plan and session_id=p_session for update;
 if not found or c.status<>'sent' or c.expires_at<=now() or c.attempts>=5 then return jsonb_build_object('status','invalid'); end if;
 select * into v from public.mio_itinerary_vault where id=p_plan and session_id=p_session and expires_at>now();
 if not found then return jsonb_build_object('status','invalid'); end if;
 if c.code_mac<>p_mac then
  update public.mio_otp_challenges set attempts=attempts+1,status=case when attempts+1>=5 then 'exhausted' else status end where id=c.id;
  return jsonb_build_object('status','invalid');
 end if;
 insert into public.mio_verified_enquiries(itinerary_id,session_id,phone) values(p_plan,p_session,c.phone) on conflict(itinerary_id) do nothing;
 update public.mio_otp_challenges set status='used',code_mac=repeat('0',64) where id=c.id;
 update public.mio_otp_challenges set status='superseded' where itinerary_id=p_plan and session_id=p_session and id<>c.id and status in ('pending','sent');
 return jsonb_build_object('status','verified','itinerary',v.payload->'itinerary');
end; $$;
revoke all on function public.mio_reserve_otp(uuid,uuid,uuid,text,text),public.mio_verify_otp(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.mio_reserve_otp(uuid,uuid,uuid,text,text),public.mio_verify_otp(uuid,uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
