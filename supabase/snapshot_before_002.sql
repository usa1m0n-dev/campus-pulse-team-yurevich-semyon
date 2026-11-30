-- Run BEFORE 002. Restricted audit schema: no access for browser roles.
create schema migration_audit;
revoke all on schema migration_audit from public,anon,authenticated;
create table migration_audit.events_before as select * from public.events;
create table migration_audit.members_before as select * from public.event_members;
alter table migration_audit.events_before enable row level security;
alter table migration_audit.members_before enable row level security;
revoke all on all tables in schema migration_audit from public,anon,authenticated;
select (select count(*) from migration_audit.events_before) as events,
       (select count(*) from migration_audit.members_before) as memberships;
