begin;
-- Sanitised sync stage and error code only; no customer data or raw API responses.
alter table public.mio_intent_enquiries
  add column if not exists crm_error text;
notify pgrst,'reload schema';
commit;
