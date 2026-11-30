import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('PostgreSQL: migration preserves data; RLS, grants, counter and trigger constraints', async () => {
  const db = new PGlite();
  const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002';
  const schema = await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8');
  const migration = await readFile(new URL('../supabase/migrations/002_event_status.sql',import.meta.url),'utf8');
  try {
    // Local auth fixture only. Production auth schema is supplied by Supabase.
    await db.exec(`create role anon nologin; create role authenticated nologin; create schema auth;
      create table auth.users(id uuid primary key);
      insert into auth.users values ('${A}'),('${B}');
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;`);
    await db.exec(schema);
    const query = (sql,params=[])=>db.query(sql,params);
    async function as(role,user,run) {
      await db.exec(`set role ${role}`);
      await query("select set_config('request.jwt.claim.sub',$1,false)",[user || '']);
      try { return await run(); } finally { await db.exec('reset role'); }
    }
    async function create(status='published',date='2099-01-01T12:00:00Z') {
      const r=await query("insert into public.events(creator_id,title,description,category,starts_at,location,cover_style,status) values($1,'Встреча студентов','Обсудим новые идеи кампуса.','Учёба',$2,'Аудитория 1','mint',$3) returning *",[A,date,status]); return r.rows[0];
    }
    // Before migration fixtures contain all original columns and a related row.
    await as('authenticated',A,()=>query("insert into public.events(creator_id,title,description,category,starts_at,location) select $1,'Тест миграции '||n,'Описание для проверки миграции.','Учёба','2099-01-01'::timestamptz + n * interval '1 hour','Кампус' from generate_series(1,4)n",[A]));
    const before=(await query('select * from public.events order by id')).rows;
    await as('authenticated',B,()=>query('insert into public.event_members(event_id,user_id) values($1,$2)',[before[0].id,B]));
    const members=(await query('select * from public.event_members')).rows;
    await db.exec(await readFile(new URL('../supabase/snapshot_before_002.sql',import.meta.url),'utf8'));
    await db.exec(migration);
    const verified = await db.query(await readFile(new URL('../supabase/verify_after_002.sql',import.meta.url),'utf8'));
    assert.ok(Object.values(verified.rows[0]).every(v => v === true));
    const after=(await query('select * from public.events order by id')).rows;
    assert.deepEqual(after.map(({status,...rest})=>rest),before);
    assert.ok(after.every(e=>e.status==='published'));
    assert.deepEqual((await query('select * from public.event_members')).rows,members);
    const published=await as('authenticated',A,()=>create());
    const draft=await as('authenticated',A,()=>create('draft'));
    const cancelled=await as('authenticated',A,()=>create('cancelled'));
    const past=await as('authenticated',A,()=>create('draft','2020-01-01T00:00:00Z'));
    await as('anon',null,async()=>{
      assert.ok((await query('select * from public.events')).rows.every(e=>e.status==='published'));
      await assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,B]));
      await assert.rejects(query('select public.event_member_count($1)',[draft.id]));
    });
    await as('authenticated',B,async()=>{
      assert.equal((await query('select * from public.events where id=$1',[draft.id])).rows.length,0);
      await query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,B]);
      await assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,B]),{code:'23505'});
      assert.equal(Number((await query('select public.event_member_count($1) as count',[published.id])).rows[0].count),1);
      assert.equal((await query("update public.events set title='Чужое изменение' where id=$1 returning id",[published.id])).rows.length,0);
      assert.equal((await query('delete from public.events where id=$1 returning id',[published.id])).rows.length,0);
      for(const row of [draft,cancelled,past]) await assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[row.id,B]),{code:'23514'});
      await assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,A]),{code:'42501'});
      await assert.rejects(query('update public.event_members set user_id=$1 where event_id=$2',[A,published.id]),{code:'42501'});
    });
    await as('authenticated',A,async()=>{
      assert.equal((await query('select * from public.events where id=$1',[published.id])).rows[0].title,published.title);
      assert.equal((await query('select * from public.event_members where event_id=$1',[published.id])).rows.length,0);
      await query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,A]);
      for(const changes of ["creator_id='"+B+"'","id='00000000-0000-4000-8000-000000000099'","created_at=now()"]) await assert.rejects(query(`update public.events set ${changes} where id=$1`,[published.id]),{code:'42501'});
      await assert.rejects(query("update public.events set status='published' where id=$1",[past.id]),{code:'23514'});
      await assert.rejects(create('published','2020-01-01T00:00:00Z'),{code:'23514'});
      await assert.rejects(query("update public.events set title=' ' where id=$1",[published.id]),{code:'23514'});
      await query("update public.events set status='cancelled' where id=$1",[published.id]);
    });
    await as('authenticated',B,async()=>{
      assert.equal((await query('delete from public.event_members where event_id=$1 and user_id=$2 returning *',[published.id,A])).rows.length,0);
      await assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[published.id,B]),{code:'23514'});
      await query('delete from public.event_members where event_id=$1 and user_id=$2',[published.id,B]);
    });
    await as('authenticated',A,async()=>{
      assert.equal(Number((await query('select public.event_member_count($1) as count',[published.id])).rows[0].count),1);
      await query('delete from public.event_members where event_id=$1 and user_id=$2',[published.id,A]);
      assert.equal(Number((await query('select public.event_member_count($1) as count',[published.id])).rows[0].count),0);
    });
    // Fixture adjustment as administrator models time passing; access proof below uses A.
    // Date remains past, but editing only the description is allowed by baseline.
    await db.exec('alter table public.events disable trigger validate_event_date');
    await query("update public.events set status='published' where id=$1",[past.id]);
    await db.exec('alter table public.events enable trigger validate_event_date');
    await as('authenticated',A,()=>query("update public.events set description='Исправленное описание прошедшего события.' where id=$1",[past.id]));
    await as('authenticated',B,()=>assert.rejects(query('insert into public.event_members(event_id,user_id) values($1,$2)',[past.id,B]),{code:'23514'}));
  } finally { await db.close(); }
});
