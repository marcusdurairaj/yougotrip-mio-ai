begin;
create table if not exists public.mio_issue_cases (
 id uuid primary key default gen_random_uuid(),
 title text not null check(char_length(title) between 3 and 120),
 category text not null check(category in ('context','language','destination','budget','travellers','group_private','package_accuracy','itinerary','visuals','pdf','other')),
 severity text not null check(severity in ('low','medium','high','critical')),
 source_type text not null check(source_type in ('synthetic','anonymised','reviewed_correction')),
 source_note text not null check(char_length(source_note) between 3 and 200),
 prompt text not null check(char_length(prompt) between 5 and 2000),
 observed text not null check(char_length(observed) between 3 and 3000),
 expected text not null check(char_length(expected) between 5 and 2000),
 required jsonb not null check(jsonb_typeof(required)='array' and jsonb_array_length(required)<=8),
 forbidden jsonb not null check(jsonb_typeof(forbidden)='array' and jsonb_array_length(forbidden)<=8),
 lesson_code text check(lesson_code in ('clarify_location','preserve_details','group_private','budget_basis','traveller_composition','language_mirroring','approved_facts','comparison','transfer_pacing','missing_diet','no_booking_promise','empathy')),
 status text not null default 'draft' check(status in ('draft','approved','resolved','retired')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.mio_issue_runs (
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references public.mio_issue_cases(id) on delete restrict,
 response text not null check(char_length(response) between 1 and 6000),
 review_note text not null check(char_length(review_note) between 5 and 1200),
 build_label text not null check(char_length(build_label) between 2 and 80),
 verdict text not null check(verdict in ('pass','fail','inconclusive')),
 literal_status text not null check(literal_status in ('pass','fail','not_configured')),
 checks jsonb not null check(jsonb_typeof(checks)='array' and jsonb_array_length(checks)<=16),
 created_at timestamptz not null default now()
);
create index if not exists mio_issue_cases_created_idx on public.mio_issue_cases(created_at desc,id desc);
create index if not exists mio_issue_runs_case_idx on public.mio_issue_runs(case_id,created_at desc,id desc);
alter table public.mio_issue_cases enable row level security;
alter table public.mio_issue_runs enable row level security;
revoke all on public.mio_issue_cases,public.mio_issue_runs from public,anon,authenticated,service_role;
grant select,insert on public.mio_issue_cases,public.mio_issue_runs to service_role;
grant update(status,updated_at) on public.mio_issue_cases to service_role;
notify pgrst,'reload schema';
commit;
