import { requireDb } from './supabase.js';
function unwrap({ data, error }) { if (error) throw error; return data; }
export async function listEvents(owner) {
  let query = requireDb().from('events').select('*').order('starts_at');
  // Explicit filter: authors can read their hidden rows through RLS.
  query = owner ? query.eq('creator_id', owner) : query.eq('status', 'published');
  return unwrap(await query);
}
export async function getEvent(id) {
  return unwrap(await requireDb().from('events').select('*').eq('id', id).single());
}
export async function saveEvent(values, id, userId) {
  const query = id
    ? requireDb().from('events').update(values).eq('id', id).eq('creator_id', userId)
    : requireDb().from('events').insert({ ...values, creator_id: userId });
  return unwrap(await query.select().single());
}
export async function deleteEvent(id, userId) {
  const data = unwrap(await requireDb().from('events').delete().eq('id', id).eq('creator_id', userId).select('id'));
  if (data.length !== 1) throw new Error('Событие не удалено: нет доступа или запись уже удалена.');
}
export async function membership(id, userId) {
  return Boolean(unwrap(await requireDb().from('event_members').select('event_id').eq('event_id', id).eq('user_id', userId).maybeSingle()));
}
export async function countMembers(id) {
  return unwrap(await requireDb().rpc('event_member_count', { target_event_id: id }));
}
export async function listParticipants(id, offset = 0) {
  // One extra row determines whether another page exists without exposing IDs.
  const rows = unwrap(await requireDb().rpc('event_participants', {
    target_event_id: id, page_size: 51, page_offset: offset,
  }));
  return { rows: rows.slice(0, 50), hasMore: rows.length > 50 };
}
export async function joinEvent(id, userId) {
  const { error } = await requireDb().from('event_members').insert({ event_id: id, user_id: userId });
  // The composite PK makes repeat requests idempotent without granting UPDATE.
  if (error && error.code !== '23505') throw error;
}
export async function leaveEvent(id, userId) {
  unwrap(await requireDb().from('event_members').delete().eq('event_id', id).eq('user_id', userId));
}
