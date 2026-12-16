begin;
-- Intent is separate from OTP proof. Never use this table to unlock an itinerary.
create table if not exists public.mio_intent_enquiries (
 itinerary_id uuid primary key references public.mio_itinerary_vault(id) on delete cascade,
 session_id uuid not null references public.mio_sessions(id) on delete cascade,
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'),
 customer_name text not null check(length(customer_name) between 1 and 120),
 email text not null default '' check(length(email)<=254),
 customer_location text not null default '' check(length(customer_location)<=120),
 marketing_consent boolean not null default false,
 created_at timestamptz not null default now(),
 crm_status text not null default 'pending' check(crm_status in ('pending','syncing','failed','review','synced')),
 crm_deal_id bigint check(crm_deal_id>0),
 crm_updated_at timestamptz not null default now(),
 crm_claim uuid
);
alter table public.mio_intent_enquiries enable row level security;
revoke all on public.mio_intent_enquiries from public,anon,authenticated,service_role;
grant select,insert,update,delete on public.mio_intent_enquiries to service_role;
create unique index if not exists mio_intent_crm_phone_busy on public.mio_intent_enquiries(phone) where crm_status in ('syncing','review');
create index if not exists mio_intent_session_idx on public.mio_intent_enquiries(session_id,created_at);
-- serialize capture and protect against repeated or excessive submissions.
create or replace function public.mio_capture_intent(p_plan uuid,p_session uuid,p_phone text,p_name text,p_email text,p_location text,p_marketing boolean)
returns text language plpgsql set search_path=pg_catalog,public as $$
declare prior public.mio_intent_enquiries%rowtype;
begin
 perform pg_advisory_xact_lock(8111,2);
 if not exists(select 1 from public.mio_itinerary_vault where id=p_plan and session_id=p_session and expires_at>now()) then return 'missing'; end if;
 select * into prior from public.mio_intent_enquiries where itinerary_id=p_plan;
 if found then
  if prior.session_id<>p_session or prior.phone<>p_phone or prior.customer_name<>p_name or prior.email<>p_email or prior.customer_location<>p_location or prior.marketing_consent<>p_marketing then return 'conflict'; end if;
  return 'captured';
 end if;
 if (select count(*) from public.mio_intent_enquiries where (session_id=p_session or phone=p_phone) and created_at>now()-interval '1 hour')>=5
 or (select count(*) from public.mio_intent_enquiries where created_at>now()-interval '1 minute')>=30 then return 'limited'; end if;
 insert into public.mio_intent_enquiries(itinerary_id,session_id,phone,customer_name,email,customer_location,marketing_consent)
 values(p_plan,p_session,p_phone,p_name,p_email,p_location,p_marketing);
 return 'captured';
end;
$$;
revoke all on function public.mio_capture_intent(uuid,uuid,text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.mio_capture_intent(uuid,uuid,text,text,text,text,boolean) to service_role;
notify pgrst,'reload schema';
commit;
