begin;
alter table public.mio_verified_enquiries add column if not exists followup_status text not null default 'new' check(followup_status in ('new','contacted','quoted','booked','closed'));
alter table public.mio_verified_enquiries add column if not exists followup_updated_at timestamptz not null default now();
grant update(followup_status,followup_updated_at) on public.mio_verified_enquiries to service_role;
create index if not exists mio_enquiry_verified_idx on public.mio_verified_enquiries(verified_at desc,itinerary_id desc);
-- Admin-only filtered projection; never include unverified contacts or OTP challenges.
create or replace function public.mio_enquiry_list(p_destination text,p_status text,p_start text,p_end text,p_offset integer,p_limit integer)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 with filtered as (
 select e.itinerary_id,e.phone,e.verified_at,e.followup_status,e.followup_updated_at,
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
create or replace function public.mio_enquiry_metrics()
returns jsonb language sql stable security invoker set search_path=pg_catalog,public as $$
 select jsonb_build_object('stored_plans',count(*),'verified_plans',count(e.itinerary_id),'new_enquiries',count(e.itinerary_id) filter(where e.followup_status='new'),'booked_enquiries',count(e.itinerary_id) filter(where e.followup_status='booked'))
 from public.mio_itinerary_vault v left join public.mio_verified_enquiries e on e.itinerary_id=v.id and e.session_id=v.session_id where v.created_at>=now()-interval '30 days';
$$;
revoke all on function public.mio_enquiry_list(text,text,text,text,integer,integer),public.mio_enquiry_metrics() from public,anon,authenticated,service_role;
grant execute on function public.mio_enquiry_list(text,text,text,text,integer,integer),public.mio_enquiry_metrics() to service_role;
notify pgrst,'reload schema';
commit;
