-- Run ONCE on a new Supabase project BEFORE 002. No DROP or data reset.
begin;
create table public.events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 5 and 80),
  description text not null check (char_length(btrim(description)) between 15 and 600),
  category text not null check (category in ('Учёба','Спорт','Культура','Технологии','Карьера','Досуг')),
  starts_at timestamptz not null,
  location text not null check (char_length(btrim(location)) > 0),
  cover_style text not null default 'mint' check (cover_style in ('mint','peach','lavender','blue')),
  created_at timestamptz not null default now()
);
create table public.event_members (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (event_id,user_id)
);
create index events_starts_at_idx on public.events(starts_at);
create index events_creator_idx on public.events(creator_id);
create index event_members_user_idx on public.event_members(user_id);
alter table public.events enable row level security;
alter table public.event_members enable row level security;
revoke all on public.events, public.event_members from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert (creator_id,title,description,category,starts_at,location,cover_style) on public.events to authenticated;
grant update (title,description,category,starts_at,location,cover_style) on public.events to authenticated;
grant delete on public.events to authenticated;
grant select,delete on public.event_members to authenticated;
grant insert (event_id,user_id) on public.event_members to authenticated;
create policy events_read on public.events for select to anon,authenticated using (true);
create policy events_insert on public.events for insert to authenticated with check ((select auth.uid()) = creator_id);
create policy events_update on public.events for update to authenticated using ((select auth.uid()) = creator_id) with check ((select auth.uid()) = creator_id);
create policy events_delete on public.events for delete to authenticated using ((select auth.uid()) = creator_id);
create policy members_read on public.event_members for select to authenticated using ((select auth.uid()) = user_id);
create policy members_insert on public.event_members for insert to authenticated with check ((select auth.uid()) = user_id);
create policy members_delete on public.event_members for delete to authenticated using ((select auth.uid()) = user_id);
-- No UPDATE grant or policy on memberships. Service columns are not writable.
create function public.validate_event_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    if new.starts_at <= clock_timestamp() then raise exception 'Дата публикации должна быть в будущем.' using errcode='23514'; end if;
  elsif new.starts_at is distinct from old.starts_at and new.starts_at <= clock_timestamp() then
    raise exception 'Новая дата публикации должна быть в будущем.' using errcode='23514';
  end if;
  return new;
end $$;
create trigger validate_event_date before insert or update on public.events for each row execute function public.validate_event_date();
-- Definer is necessary to lock the event even when the caller is not its owner.
create function public.validate_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare event_time timestamptz;
begin
  select e.starts_at into event_time from public.events e where e.id = new.event_id for update;
  if not found then raise exception 'Событие не найдено.' using errcode='23503'; end if;
  if event_time <= clock_timestamp() then raise exception 'Событие уже началось.' using errcode='23514'; end if;
  return new;
end $$;
create trigger validate_membership before insert on public.event_members for each row execute function public.validate_membership();
create function public.event_member_count(target_event_id uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.events e where e.id = target_event_id) then
    raise exception 'Событие недоступно.' using errcode='42501';
  end if;
  return (select count(*) from public.event_members m where m.event_id = target_event_id);
end $$;
revoke all on function public.validate_event_date(), public.validate_membership(), public.event_member_count(uuid) from public, anon, authenticated;
grant execute on function public.event_member_count(uuid) to anon, authenticated;
commit;
