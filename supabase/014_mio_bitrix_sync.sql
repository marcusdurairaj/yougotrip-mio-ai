begin;
alter table public.mio_verified_enquiries add column if not exists crm_status text not null default 'pending' check(crm_status in ('pending','syncing','failed','review','synced'));
alter table public.mio_verified_enquiries add column if not exists crm_deal_id bigint check(crm_deal_id>0);
alter table public.mio_verified_enquiries add column if not exists crm_updated_at timestamptz not null default now();
alter table public.mio_verified_enquiries add column if not exists crm_claim uuid;
-- Only one Mio write in flight for a verified phone. Ambiguous writes require review.
create unique index if not exists mio_crm_phone_busy on public.mio_verified_enquiries(phone) where crm_status in ('syncing','review');
grant update(crm_status,crm_deal_id,crm_updated_at,crm_claim) on public.mio_verified_enquiries to service_role;
create or replace function public.mio_enquiry_list(p_destination text,p_status text,p_start text,p_end text,p_offset integer,p_limit integer)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 with filtered as (
 select e.itinerary_id,e.phone,e.verified_at,e.followup_status,e.followup_updated_at,e.crm_status,e.crm_deal_id,
 v.payload->'profile'->>'destination' as destination,
 v.payload->'profile'->>'departure_city' as departure_city,
 coalesce(nullif(v.payload->'group'->>'departure',''),v.payload->'profile'->>'start') as travel_start,
 case when v.payload ? 'group' then null else v.payload->'profile'->>'end' end as travel_end,
 case when v.payload ? 'group' then 'Group tour' else 'Private / FIT' end as trip_type,
 v.payload->'profile'->'adults' as adults,v.payload->'profile'->'children' as children,
 v.payload->'profile'->'budget_per_person' as budget_per_person,
 v.payload->'profile'->'budget_flexible' as budget_flexible,
 v.payload->'profile'->'currency' as currency,
 case when v.payload ? 'group' then 'false'::jsonb else v.payload->'profile'->'date_tentative' end as date_tentative,
 v.payload->'profile'->'budget_pending_amount' as budget_pending_amount
 from public.mio_verified_enquiries e join public.mio_itinerary_vault v on v.id=e.itinerary_id and v.session_id=e.session_id
 where (p_destination='' or strpos(lower(coalesce(v.payload->'profile'->>'destination','')),lower(p_destination))>0)
 and (p_status='' or e.followup_status=p_status)
 and (p_start='' or coalesce(nullif(v.payload->'group'->>'departure',''),v.payload->'profile'->>'start')>=p_start)
 and (p_end='' or coalesce(nullif(v.payload->'group'->>'departure',''),v.payload->'profile'->>'start')<=p_end)
 ), page as (select * from filtered order by verified_at desc,itinerary_id desc offset greatest(p_offset,0) limit least(greatest(p_limit,1),500))
 select jsonb_build_object('total',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(to_jsonb(page) order by verified_at desc,itinerary_id desc) from page),'[]'::jsonb));
$$;
revoke all on function public.mio_enquiry_list(text,text,text,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.mio_enquiry_list(text,text,text,text,integer,integer) to service_role;
notify pgrst,'reload schema';
commit;
