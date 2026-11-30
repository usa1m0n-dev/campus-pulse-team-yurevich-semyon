import { CATEGORIES, COVERS, STATUSES } from './config.js';
export function localInput(iso) {
  const d = new Date(iso);
  const pad = value => String(value).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function validateEvent(raw, original = null, now = Date.now()) {
  const values = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v).trim()]));
  const length = value => Array.from(value || '').length;
  if (length(values.title) < 5 || length(values.title) > 80) throw new Error('Название: от 5 до 80 символов.');
  if (length(values.description) < 15 || length(values.description) > 600) throw new Error('Описание: от 15 до 600 символов.');
  if (!CATEGORIES.includes(values.category)) throw new Error('Выберите категорию.');
  if (!values.location) throw new Error('Укажите место проведения.');
  if (!Object.hasOwn(COVERS, values.cover_style)) throw new Error('Выберите оформление.');
  if (!Object.hasOwn(STATUSES, values.status)) throw new Error('Выберите статус.');
  const date = new Date(values.starts_at);
  if (!values.starts_at || !Number.isFinite(date.getTime())) throw new Error('Укажите корректные дату и время.');
  // Unchanged past published events remain editable (e.g. description fixes).
  const newlyPublished = !original || original.status !== 'published';
  const dateChanged = !original || localInput(original.starts_at) !== values.starts_at;
  if (values.status === 'published' && (newlyPublished || dateChanged) && date.getTime() <= now) throw new Error('Дата публикации должна быть в будущем.');
  values.starts_at = original && !dateChanged ? original.starts_at : date.toISOString();
  return values;
}
export function filterEvents(events, { search = '', category = '', future = false, sort = 'asc' }, now = Date.now()) {
  const term = search.trim().toLocaleLowerCase('ru');
  return events.filter(e => e.title.toLocaleLowerCase('ru').includes(term) && (!category || e.category === category) && (!future || new Date(e.starts_at).getTime() > now))
    .sort((a, b) => (new Date(a.starts_at) - new Date(b.starts_at)) * (sort === 'desc' ? -1 : 1) || a.id.localeCompare(b.id));
}
