// Uses public-key clients only. Passwords are supplied through environment,
// never saved in the project, report or console. Run only against a test project.
import { createClient } from '@supabase/supabase-js';
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, TEST_A_EMAIL: aEmail, TEST_A_PASSWORD: aPassword, TEST_B_EMAIL: bEmail, TEST_B_PASSWORD: bPassword } = process.env;
if (![url,key,aEmail,aPassword,bEmail,bPassword].every(Boolean)) {
  console.error('Нужны SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, TEST_A_EMAIL, TEST_A_PASSWORD, TEST_B_EMAIL, TEST_B_PASSWORD (через окружение).'); process.exit(1);
}
const client = () => createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const guest=client(), a=client(), b=client();
const created=[];
let failed=0;
function ok(condition, message) { if (!condition) throw new Error(message); }
function data(result) { if(result.error) throw result.error; return result.data; }
async function check(name, run) { try { await run(); console.log(`PASS ${name}`); } catch(error) { failed++; console.error(`FAIL ${name}: ${error.message}`); } }
try {
  const ua=data(await a.auth.signInWithPassword({email:aEmail,password:aPassword})).user;
  const ub=data(await b.auth.signInWithPassword({email:bEmail,password:bPassword})).user;
  ok(ua.id!==ub.id,'A и B должны быть разными аккаунтами');
  async function make(status, past=false) {
    const row=data(await a.from('events').insert({creator_id:ua.id,title:`Проверка доступа ${Date.now()}`,description:'Временная запись автоматической проверки прав доступа.',category:'Учёба',starts_at:new Date(Date.now()+(past?-86400000:86400000)).toISOString(),location:'Тестовый кампус',cover_style:'mint',status}).select().single()); created.push(row.id); return row;
  }
  const published=await make('published'), draft=await make('draft'), cancelled=await make('cancelled'), past=await make('draft',true);
  const count=async()=>data(await guest.rpc('event_member_count',{target_event_id:published.id}));
  const read=async(c,id)=>data(await c.from('events').select('*').eq('id',id));
  await check('01 guest visibility and insert denied',async()=>{
    const rows=data(await guest.from('events').select('status')); ok(rows.every(e=>e.status==='published'),'Гостю раскрыт скрытый статус');
    ok((await guest.from('event_members').insert({event_id:published.id,user_id:ub.id})).error,'Гость создал запись');
  });
  await check('02 A creates published (registration/session restore: manual)',async()=>ok((await read(a,published.id)).length===1,'A не читает своё событие'));
  await check('03 B joins and real counter = 1',async()=>{ok((await read(b,published.id)).length===1,'B не видит published');data(await b.from('event_members').insert({event_id:published.id,user_id:ub.id}));ok(await count()===1,'Неверный счётчик');});
  await check('13 participant list is restricted to event owner',async()=>{
    const args={target_event_id:published.id,page_size:51,page_offset:0};
    const rows=data(await a.rpc('event_participants',args));
    ok(rows.length===1 && rows[0].email===ub.email,'Автор не получил участника');
    ok(Object.keys(rows[0]).sort().join(',')==='email,joined_at','RPC раскрыл лишние поля');
    ok((await b.rpc('event_participants',args)).error,'Участник B прочитал чужой список');
    ok((await guest.rpc('event_participants',args)).error,'Гость прочитал список');
  });
  await check('04 repeat join remains one row',async()=>{const r=await b.from('event_members').insert({event_id:published.id,user_id:ub.id});ok(r.error?.code==='23505','Ожидался составной PK');ok(await count()===1,'Появился дубликат');});
  await check('05 leave decreases counter',async()=>{data(await b.from('event_members').delete().eq('event_id',published.id).eq('user_id',ub.id));ok(await count()===0,'Счётчик не уменьшился');});
  await check('06 foreign event/member cannot be changed',async()=>{
    data(await a.from('event_members').insert({event_id:published.id,user_id:ua.id}));
    await b.from('events').update({title:'Попытка подмены названия'}).eq('id',published.id);
    await b.from('events').delete().eq('id',published.id);
    await b.from('event_members').delete().eq('event_id',published.id).eq('user_id',ua.id);
    const actual=(await read(a,published.id))[0];ok(actual?.title===published.title,'Исходное событие изменено/удалено');
    ok(data(await a.from('event_members').select('event_id').eq('event_id',published.id)).length===1,'Чужая запись удалена');
    ok(data(await b.from('event_members').select('*').eq('event_id',published.id)).length===0,'B читает запись A');
    const result=await a.from('events').update({creator_id:ub.id}).eq('id',published.id);ok(result.error,'Владелец подменён');
    ok((await read(a,published.id))[0].creator_id===ua.id,'Владелец изменился');
  });
  await check('07 hidden events and hidden counter visibility',async()=>{
    for(const row of [draft,cancelled]) {ok((await read(guest,row.id)).length===0,'Гость видит скрытое');ok((await read(b,row.id)).length===0,'B видит скрытое');ok((await read(a,row.id)).length===1,'A не видит своё');ok((await b.rpc('event_member_count',{target_event_id:row.id})).error,'Раскрыт скрытый счётчик');}
  });
  await check('08 draft/cancelled/past reject direct join; cancellation permits leave',async()=>{
    for(const row of [draft,cancelled,past]) ok((await b.from('event_members').insert({event_id:row.id,user_id:ub.id})).error,'Запись на недоступное событие');
    data(await a.from('events').update({status:'cancelled'}).eq('id',published.id));
    ok((await b.from('event_members').insert({event_id:published.id,user_id:ub.id})).error,'Запись после отмены');
    data(await a.from('event_members').delete().eq('event_id',published.id).eq('user_id',ua.id));
    ok(data(await a.rpc('event_member_count',{target_event_id:published.id}))===0,'Отмена записи не сработала');
  });
  await check('09 invalid creation and expired draft publication denied',async()=>{
    for(const changes of [{title:''},{starts_at:new Date(Date.now()-86400000).toISOString()}]) {
      const {id,created_at,...values}=published;
      const result=await a.from('events').insert({...values,...changes,status:'published'}).select('id');
      if(result.data) created.push(...result.data.map(e=>e.id));ok(result.error,'Недопустимое событие создано');
    }
    ok((await a.from('events').update({status:'published'}).eq('id',past.id)).error,'Прошедший черновик опубликован');
    ok((await read(a,past.id))[0].status==='draft','Прошедший черновик изменился');
  });
} catch(error) {failed++;console.error(`FAIL setup: ${error.message}`);}
finally {
  if(created.length) {
    const result=await a.from('events').delete().in('id',created).select('id');
    if(result.error || result.data?.length!==created.length) {failed++;console.error('FAIL cleanup: проверьте тестовые события A вручную');}
    else console.log('PASS cleanup: тестовые события удалены');
  }
  await Promise.all([a.auth.signOut(),b.auth.signOut()]);
}
console.log('Сценарии 10–12, регистрация, восстановление сессии и гонки транзакций: проверить вручную по TEST_REPORT.md.');
process.exitCode=failed?1:0;
