-- SQL Editor, AFTER registering your real A and B accounts in Auth.
-- Replace the two UUID placeholders with their actual Auth user IDs.
-- SQL Editor is used ONLY for preparing migration fixtures, not proving RLS.
begin;
do $$
declare
  author_id uuid := 'REPLACE_WITH_REAL_A_UUID';
  member_id uuid := 'REPLACE_WITH_REAL_B_UUID';
  event_id uuid;
begin
  for i in 1..4 loop
    insert into public.events(creator_id,title,description,category,starts_at,location,cover_style)
    values (author_id,'Тест миграции ' || i,'Описание тестового события для проверки сохранения данных.',
      'Учёба',now() + interval '30 days' + i * interval '1 hour','Кампус, аудитория ' || i,'mint')
    returning id into event_id;
    if i = 1 then insert into public.event_members(event_id,user_id) values (event_id,member_id); end if;
  end loop;
end $$;
commit;
