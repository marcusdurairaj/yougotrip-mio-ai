-- Run in a NEW development project, not the live database.
create schema if not exists extensions;
create extension if not exists vector with schema extensions;
create table if not exists public.mio_knowledge (
  id uuid primary key default gen_random_uuid(),
  source_key text not null unique, title text not null, content text not null,
  approved boolean not null default false,
  valid_until timestamptz, embedding extensions.vector(1536) not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.mio_sessions (
  id uuid primary key default gen_random_uuid(), token_hash text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.mio_messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.mio_sessions(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null, metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists mio_messages_session_idx on public.mio_messages(session_id,id);
alter table public.mio_knowledge enable row level security;
alter table public.mio_sessions enable row level security;
alter table public.mio_messages enable row level security;
revoke all on public.mio_knowledge, public.mio_sessions, public.mio_messages from anon, authenticated;
create or replace function public.mio_match_knowledge(query_embedding extensions.vector(1536), min_similarity double precision default 0.45, max_matches integer default 5)
returns table(id uuid, title text, content text, similarity double precision)
language sql stable security invoker set search_path = public, extensions as $$
  select k.id,k.title,k.content,1-(k.embedding <=> query_embedding) as similarity
  from public.mio_knowledge k
  where k.approved and (k.valid_until is null or k.valid_until > now())
    and 1-(k.embedding <=> query_embedding) >= min_similarity
  order by k.embedding <=> query_embedding
  limit least(greatest(max_matches,1),10);
$$;
revoke execute on function public.mio_match_knowledge(extensions.vector,double precision,integer) from public, anon, authenticated;
grant execute on function public.mio_match_knowledge(extensions.vector,double precision,integer) to service_role;
grant select,insert,update,delete on public.mio_knowledge,public.mio_sessions,public.mio_messages to service_role;
grant usage,select on sequence public.mio_messages_id_seq to service_role;
