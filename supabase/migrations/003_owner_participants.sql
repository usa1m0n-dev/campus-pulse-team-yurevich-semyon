-- Owner-only participant directory. Apply AFTER 002; existing data is untouched.
-- Deliberate extension of the original count-only requirement.
begin;
create function public.event_participants(
  target_event_id uuid,
  page_size integer default 51,
  page_offset integer default 0
) returns table (email text, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not exists (
    select 1 from public.events e
    where e.id = target_event_id and e.creator_id = (select auth.uid())
  ) then
    raise exception 'Список участников доступен только автору события.' using errcode='42501';
  end if;
  if page_size is null or page_size not between 1 and 100
    or page_offset is null or page_offset < 0 then
    raise exception 'Некорректные параметры страницы.' using errcode='22023';
  end if;
  return query
    select coalesce(nullif(u.email, ''), 'Участник без email')::text, m.joined_at
    from public.event_members m
    join auth.users u on u.id = m.user_id
    where m.event_id = target_event_id
    order by m.joined_at, m.user_id
    limit page_size offset page_offset;
end $$;
revoke all on function public.event_participants(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.event_participants(uuid, integer, integer) to authenticated;
commit;
