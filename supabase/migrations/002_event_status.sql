-- Apply AFTER schema.sql + 3–5 events + >=1 membership + BEFORE snapshot.
begin;
alter table public.events add column status text not null default 'published'
  constraint events_status_check check (status in ('draft','published','cancelled'));
grant insert (status), update (status) on public.events to authenticated;
drop policy events_read on public.events;
create policy events_read on public.events for select to anon,authenticated
  using (status = 'published' or creator_id = (select auth.uid()));
create index events_published_date_idx on public.events(starts_at) where status = 'published';
create or replace function public.validate_event_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then
    if TG_OP = 'INSERT' then
      if new.starts_at <= clock_timestamp() then raise exception 'Дата публикации должна быть в будущем.' using errcode='23514'; end if;
    elsif old.status <> 'published' or new.starts_at is distinct from old.starts_at then
      if new.starts_at <= clock_timestamp() then raise exception 'Нельзя публиковать прошедшее событие.' using errcode='23514'; end if;
    end if;
  end if;
  -- Editing the description of an already-started published event is allowed.
  return new;
end $$;
create or replace function public.validate_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare event_row public.events%rowtype;
begin
  -- Same row lock as UPDATE events: concurrent cancellation and join serialize.
  select * into event_row from public.events e where e.id = new.event_id for update;
  if not found then raise exception 'Событие не найдено.' using errcode='23503'; end if;
  if event_row.status <> 'published' or event_row.starts_at <= clock_timestamp() then
    raise exception 'Запись закрыта: событие не опубликовано или уже началось.' using errcode='23514';
  end if;
  return new;
end $$;
create or replace function public.event_member_count(target_event_id uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.events e where e.id = target_event_id
    and (e.status = 'published' or e.creator_id = (select auth.uid()))) then
    raise exception 'Событие недоступно.' using errcode='42501';
  end if;
  return (select count(*) from public.event_members m where m.event_id = target_event_id);
end $$;
revoke all on function public.validate_event_date(), public.validate_membership(), public.event_member_count(uuid) from public, anon, authenticated;
grant execute on function public.event_member_count(uuid) to anon, authenticated;
commit;
