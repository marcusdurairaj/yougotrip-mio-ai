begin;
alter table public.mio_intent_enquiries
 add column if not exists callback_status text check(callback_status in ('pending','syncing','failed','review','synced')),
 add column if not exists callback_requested_at timestamptz,
 add column if not exists callback_activity_id bigint check(callback_activity_id>0),
 add column if not exists callback_error text,
 add column if not exists callback_claim uuid,
 add column if not exists callback_updated_at timestamptz;
notify pgrst,'reload schema';
commit;
