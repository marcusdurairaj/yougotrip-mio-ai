begin;
create table if not exists public.mio_conversation_examples (
 id uuid primary key default gen_random_uuid(),
 lesson_code text not null check(lesson_code in ('clarify_location','preserve_details','group_private','budget_basis','traveller_composition','language_mirroring','approved_facts','comparison','transfer_pacing','missing_diet','no_booking_promise','empathy')),
 source_type text not null check(source_type in ('synthetic','anonymised_consultant','reviewed_correction')),
 title text not null check(char_length(title) between 3 and 120),
 source_note text not null check(char_length(source_note) between 3 and 200),
 scenario text not null check(char_length(scenario) between 10 and 1500),
 expected_reply text not null check(char_length(expected_reply) between 10 and 1500),
 rationale text not null check(char_length(rationale) between 5 and 800),
 status text not null default 'approved' check(status in ('approved','retired')),
 created_at timestamptz not null default now(),
 retired_at timestamptz,
 check ((status='approved' and retired_at is null) or (status='retired' and retired_at is not null))
);
create index if not exists mio_conversation_active_idx on public.mio_conversation_examples(lesson_code) where status='approved';
alter table public.mio_conversation_examples enable row level security;
revoke all on public.mio_conversation_examples from public,anon,authenticated,service_role;
grant select,insert on public.mio_conversation_examples to service_role;
grant update(status,retired_at) on public.mio_conversation_examples to service_role;
create or replace function public.mio_active_coaching_lessons()
returns table(lesson_code text) language sql stable security invoker set search_path='' as $$
 select distinct e.lesson_code from public.mio_conversation_examples e where e.status='approved';
$$;
revoke all on function public.mio_active_coaching_lessons() from public,anon,authenticated,service_role;
grant execute on function public.mio_active_coaching_lessons() to service_role;
notify pgrst,'reload schema';
commit;
