-- Run immediately AFTER 002, before editing fixtures. Save result as evidence.
select
  (select count(*) between 3 and 5 from migration_audit.events_before) as enough_events,
  (select count(*) >= 1 from migration_audit.members_before) as has_membership,
  not exists (
    select 1 from migration_audit.events_before b full join public.events e using(id)
    where b.id is null or e.id is null or to_jsonb(b) is distinct from (to_jsonb(e) - 'status')
  ) as all_old_event_fields_equal,
  not exists (
    select 1 from migration_audit.members_before b full join public.event_members m using(event_id,user_id)
    where b.event_id is null or m.event_id is null or to_jsonb(b) is distinct from to_jsonb(m)
  ) as all_memberships_equal,
  not exists (select 1 from public.events where status <> 'published') as old_status_published;
-- Expected: all five values true. No DROP, TRUNCATE or table recreation.
