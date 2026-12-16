-- Additive admin metadata. Does not change itinerary serving or existing cache keys.
begin;
create table if not exists public.mio_visual_admin_notes (
 cache_key text primary key references public.mio_visual_images(cache_key) on delete cascade,
 location text not null default '' check(char_length(location)<=160),
 subject text not null default '' check(char_length(subject)<=200),
 notes text not null default '' check(char_length(notes)<=600),
 review_status text not null default 'unreviewed' check(review_status in ('unreviewed','reviewed','needs_review')),
 updated_at timestamptz not null default now()
);
create table if not exists public.mio_visual_originals (
 id uuid primary key,
 object_path text not null unique check(object_path='originals/'||id::text||'.webp'),
 byte_size integer not null check(byte_size between 20 and 4194304),
 location text not null check(char_length(location) between 1 and 160),
 subject text not null check(char_length(subject) between 1 and 200),
 source_note text not null check(char_length(source_note) between 1 and 600),
 created_at timestamptz not null default now()
);
alter table public.mio_visual_admin_notes enable row level security;
alter table public.mio_visual_originals enable row level security;
revoke all on public.mio_visual_admin_notes,public.mio_visual_originals from public,anon,authenticated,service_role;
grant select,insert,update on public.mio_visual_admin_notes to service_role;
grant select,insert on public.mio_visual_originals to service_role;
create or replace function public.mio_visual_admin_list(p_offset integer,p_limit integer,p_search text,p_status text,p_kind text,p_review text)
returns jsonb language sql stable security invoker set search_path='' as $$
 with filtered as (
 select i.cache_key,i.model,i.quality,i.kind,i.month,i.status,i.byte_size,i.reuse_count,i.created_at,i.updated_at,
 coalesce(n.location,'') as location,coalesce(n.subject,'') as subject,coalesce(n.notes,'') as notes,coalesce(n.review_status,'unreviewed') as review_status
 from public.mio_visual_images i left join public.mio_visual_admin_notes n using(cache_key)
 where (p_status='all' or i.status=p_status) and (p_kind='all' or i.kind=p_kind)
 and (p_review='all' or coalesce(n.review_status,'unreviewed')=p_review)
 and (p_search='' or strpos(lower(concat_ws(' ',i.cache_key,i.model,n.location,n.subject,n.notes)),lower(p_search))>0)
 ), page as (
 select f.*,(select count(*) from public.mio_visual_aliases a where a.target_key=f.cache_key) as alias_count
 from filtered f order by created_at desc,cache_key limit least(greatest(p_limit,1),50) offset greatest(p_offset,0)
 ) select jsonb_build_object('total',(select count(*) from filtered),'records',coalesce((select jsonb_agg(to_jsonb(page) order by created_at desc,cache_key) from page),'[]'::jsonb));
$$;
create or replace function public.mio_visual_admin_stats()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'ready',(select count(*) from public.mio_visual_images where status='ready'),
 'failed',(select count(*) from public.mio_visual_images where status='failed'),
 'generating',(select count(*) from public.mio_visual_images where status='generating'),
 'bytes',(select coalesce(sum(byte_size),0) from public.mio_visual_images where status='ready'),
 'reuses',(select coalesce(sum(reuse_count),0) from public.mio_visual_images),
 'aliases',(select count(*) from public.mio_visual_aliases),
 'originals',(select count(*) from public.mio_visual_originals),
 'original_bytes',(select coalesce(sum(byte_size),0) from public.mio_visual_originals),
 'usage',coalesce((select jsonb_agg(to_jsonb(d) order by usage_date desc) from (select usage_date,attempts from public.mio_visual_daily_usage order by usage_date desc limit 30) d),'[]'::jsonb),
 'today_utc',(now() at time zone 'UTC')::date);
$$;
revoke all on function public.mio_visual_admin_list(integer,integer,text,text,text,text), public.mio_visual_admin_stats() from public,anon,authenticated,service_role;
grant execute on function public.mio_visual_admin_list(integer,integer,text,text,text,text),public.mio_visual_admin_stats() to service_role;
notify pgrst,'reload schema';
commit;
