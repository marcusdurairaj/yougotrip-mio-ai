begin;
-- Feedback is optional, independent of OTP proof, CRM sync and marketing consent.
alter table public.mio_intent_enquiries
 add column if not exists feedback_rating smallint check (feedback_rating between 1 and 5),
 add column if not exists feedback_topic text check (feedback_topic in ('itinerary','experiences','budget','ease','other')),
 add column if not exists feedback_note text check (length(feedback_note)<=600),
 add column if not exists feedback_submitted_at timestamptz;
notify pgrst,'reload schema';
commit;
