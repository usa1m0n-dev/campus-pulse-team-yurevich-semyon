import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('Owner participant directory: SQL authorization, privacy and pagination', async t => {
  const db = new PGlite();
  const A = '00000000-0000-4000-8000-000000000001';
  const B = '00000000-0000-4000-8000-000000000002';
  const C = '00000000-0000-4000-8000-000000000003';
  const query = (sql, params = []) => db.query(sql, params);
  async function as(role, uid, run) {
    await db.exec(`set role ${role}`);
    await query("select set_config('request.jwt.claim.sub', $1, false)", [uid || '']);
    try { return await run(); } finally { await db.exec('reset role'); }
  }
  const roster = (id, size = 51, offset = 0) => query(
    'select * from public.event_participants($1, $2, $3)', [id, size, offset]);
  try {
    // Match auth.users.email's varchar type; never grant direct access to it.
    await db.exec(`create role anon nologin; create role authenticated nologin;
      create schema auth; create table auth.users(id uuid primary key, email varchar(255), encrypted_password text);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;`);
    await query('insert into auth.users(id, email) values ($1,$2),($3,$4),($5,$6)',
      [A, 'author@example.test', B, 'member@example.test', C, 'other-author@example.test']);
    for (const name of ['schema.sql', 'migrations/002_event_status.sql']) {
      await db.exec(await readFile(new URL(`../supabase/${name}`, import.meta.url), 'utf8'));
    }
    const event = (await as('authenticated', A, () => query(
      `insert into public.events(creator_id,title,description,category,starts_at,location)
       values($1,'Встреча студентов','Обсудим новые идеи кампуса.','Учёба','2099-01-01','Кампус') returning id`, [A]))).rows[0].id;
    const empty = (await as('authenticated', C, () => query(
      `insert into public.events(creator_id,title,description,category,starts_at,location,status)
       values($1,'Личный черновик','Описание личного черновика автора.','Учёба','2020-01-01','Кампус','draft') returning id`, [C]))).rows[0].id;
    await as('authenticated', B, () => query('insert into public.event_members(event_id,user_id) values($1,$2)', [event, B]));
    const before = (await query('select * from public.event_members')).rows;
    await db.exec(await readFile(new URL('../supabase/migrations/003_owner_participants.sql', import.meta.url), 'utf8'));
    assert.deepEqual((await query('select * from public.event_members')).rows, before);

    await t.test('guest and non-owner denied, even when enrolled or owning another event', async () => {
      await as('anon', null, () => assert.rejects(roster(event), { code: '42501' }));
      for (const uid of [B, C, null]) {
        await as('authenticated', uid, () => assert.rejects(roster(event), { code: '42501' }));
      }
      await as('authenticated', A, () => assert.rejects(roster('00000000-0000-4000-8000-999999999999'), { code: '42501' }));
    });
    await t.test('owner sees email and join time only; raw tables remain protected', async () => {
      await as('authenticated', A, async () => {
        const rows = (await roster(event)).rows;
        assert.equal(rows.length, 1);
        assert.deepEqual(Object.keys(rows[0]).sort(), ['email', 'joined_at']);
        assert.equal(rows[0].email, 'member@example.test');
        assert.ok(rows[0].joined_at);
        assert.equal((await query('select * from public.event_members where event_id=$1', [event])).rows.length, 0);
        await assert.rejects(query('select email from auth.users'), { code: '42501' });
        assert.equal((await query('delete from public.event_members where event_id=$1 and user_id=$2 returning *', [event, B])).rows.length, 0);
      });
      await as('authenticated', C, async () => assert.deepEqual((await roster(empty)).rows, []));
    });
    await t.test('owner enrollment and cancelled/past events are supported', async () => {
      await as('authenticated', A, async () => {
        await query('insert into public.event_members(event_id,user_id) values($1,$2)', [event, A]);
        await query("update public.events set status='cancelled', starts_at='2020-01-01' where id=$1", [event]);
        assert.deepEqual((await roster(event)).rows.map(r => r.email).sort(), ['author@example.test', 'member@example.test']);
      });
      await as('authenticated', B, () => assert.rejects(roster(event), { code: '42501' }));
    });
    await t.test('invalid paging rejected', async () => {
      await as('authenticated', A, async () => {
        for (const [size, offset] of [[0, 0], [101, 0], [null, 0], [1, -1], [1, null]]) {
          await assert.rejects(roster(event, size, offset), { code: '22023' });
        }
      });
    });
    await t.test('stable pages cover all members without duplicates', async () => {
      // Administrative fixtures model 55 enrollments; permission proofs use A/B above.
      await query("update public.events set status='published', starts_at='2099-01-01' where id=$1", [event]);
      await query(`with users as (
        insert into auth.users(id,email)
        select gen_random_uuid(), 'participant-' || n || '@example.test' from generate_series(1,55) n returning id
      ) insert into public.event_members(event_id,user_id) select $1,id from users`, [event]);
      await as('authenticated', A, async () => {
        const first = (await roster(event, 51, 0)).rows;
        const second = (await roster(event, 51, 50)).rows;
        assert.equal(first.length, 51);
        assert.equal(second.length, 7);
        const all = [...first.slice(0, 50), ...second];
        assert.equal(new Set(all.map(row => row.email)).size, 57);
        assert.deepEqual((await roster(event, 51, 57)).rows, []);
      });
    });
  } finally { await db.close(); }
});
